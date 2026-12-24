const { test } = require("node:test");
const assert = require("node:assert/strict");

require("dotenv").config();

test("Supabase pool is bounded and supports concurrent readiness queries", async () => {
  if (String(process.env.DATABASE_PROVIDER || "mongodb").toLowerCase() !== "supabase") {
    return;
  }

  const {
    getPrismaClient,
    getPgPool,
    disconnectPrisma,
    withDatabaseRetry,
  } = require("../src/database/prismaClient");

  const prisma = getPrismaClient();
  assert.ok(prisma);

  const pool = getPgPool();
  assert.equal(pool.options.max, 5);
  assert.equal(pool.options.connectionTimeoutMillis, 15000);
  assert.equal(pool.options.idleTimeoutMillis, 30000);
  assert.equal(pool.options.keepAlive, true);

  const results = await Promise.all(
    Array.from({ length: 25 }, () =>
      withDatabaseRetry(() => prisma.$queryRawUnsafe("SELECT 1 AS ok"), { attempts: 5 })
    )
  );

  assert.equal(results.length, 25);
  assert.equal(pool.waitingCount, 0);
  await disconnectPrisma();
});

test("transient database failures use exponential retries", async () => {
  const { withDatabaseRetry } = require("../src/database/prismaClient");
  let attempts = 0;
  const result = await withDatabaseRetry(
    async () => {
      attempts += 1;
      if (attempts < 3) {
        const error = new Error("Can't reach database server");
        error.code = "P1001";
        throw error;
      }
      return "ready";
    },
    { attempts: 5, initialDelayMs: 1 }
  );
  assert.equal(result, "ready");
  assert.equal(attempts, 3);
});
