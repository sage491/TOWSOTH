"use strict";

const { PrismaClient } = require("@prisma/client");
const { PrismaPg } = require("@prisma/adapter-pg");
const { Pool } = require("pg");

let prisma;
let pool;

const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

const validateSessionPoolerUrl = (connectionString) => {
  const url = new URL(connectionString);
  if (!url.hostname.includes(".pooler.supabase.com")) {
    throw new Error("DATABASE_URL must use a Supabase Session Pooler hostname.");
  }
  if (url.port !== "5432") {
    throw new Error("DATABASE_URL must use Supabase Session Pooler port 5432.");
  }
  return url;
};

const getPgPool = () => {
  if (pool) return pool;
  if (!process.env.DATABASE_URL) return null;

  validateSessionPoolerUrl(process.env.DATABASE_URL);
  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: Number(process.env.DB_POOL_MAX || 5),
    connectionTimeoutMillis: Number(process.env.DB_CONNECT_TIMEOUT_MS || 15000),
    idleTimeoutMillis: Number(process.env.DB_IDLE_TIMEOUT_MS || 30000),
    keepAlive: true,
    keepAliveInitialDelayMillis: Number(process.env.DB_KEEPALIVE_INITIAL_MS || 10000),
    ssl: { rejectUnauthorized: false },
  });
  pool.on("error", (error) => {
    console.error(`PostgreSQL pool error: ${error.message}`);
  });
  return pool;
};

const getPrismaClient = () => {
  if (!process.env.DATABASE_URL) return null;
  if (!prisma) {
    const pgPool = getPgPool();
    const adapter = new PrismaPg(pgPool, {
      disposeExternalPool: false,
      onPoolError: (error) => console.error(`Prisma PostgreSQL pool error: ${error.message}`),
      onConnectionError: (error) => console.error(`Prisma PostgreSQL connection error: ${error.message}`),
    });
    prisma = new PrismaClient({ adapter });
  }
  return prisma;
};

const isTransientDatabaseError = (error) => {
  const text = `${error?.message || ""} ${error?.code || ""}`.toLowerCase();
  return (
    /can't reach database|p1001|econn|etimedout|enotfound|connection|terminated|timeout|pool/.test(text)
  );
};

const withDatabaseRetry = async (operation, options = {}) => {
  const attempts = Number(options.attempts || 5);
  const initialDelayMs = Number(options.initialDelayMs || 500);
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (!isTransientDatabaseError(error) || attempt === attempts) throw error;
      const jitterMs = Math.floor(Math.random() * 100);
      await sleep(initialDelayMs * (2 ** (attempt - 1)) + jitterMs);
    }
  }
  throw lastError;
};

const checkDatabaseReadiness = async (timeoutMs = 15000) => {
  const prismaClient = getPrismaClient();
  if (!prismaClient) return { ready: false, message: "DATABASE_URL is not configured." };
  try {
    await Promise.race([
      withDatabaseRetry(() => prismaClient.$queryRawUnsafe("SELECT 1")),
      new Promise((_, reject) => setTimeout(() => reject(new Error("Database readiness timeout")), timeoutMs)),
    ]);
    return { ready: true, message: "Supabase PostgreSQL is ready." };
  } catch (error) {
    return { ready: false, message: error.message };
  }
};

const disconnectPrisma = async () => {
  if (prisma) {
    await prisma.$disconnect().catch(() => {});
    prisma = null;
  }
  if (pool) {
    await pool.end().catch(() => {});
    pool = null;
  }
};

module.exports = {
  getPgPool,
  getPrismaClient,
  disconnectPrisma,
  checkDatabaseReadiness,
  isTransientDatabaseError,
  withDatabaseRetry,
};
