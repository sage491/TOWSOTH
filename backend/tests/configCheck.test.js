const { test } = require("node:test");
const assert = require("node:assert/strict");
const { validateConfig } = require("../utils/configCheck");

test("production configuration requires both distinct JWT secrets", () => {
  const problems = validateConfig({
    NODE_ENV: "production",
    MONGO_URI: "mongodb://example.invalid/towsoth",
    APP_URL: "https://app.example.com",
    CLIENT_ORIGIN: "https://app.example.com",
    SMTP_HOST: "smtp.example.com",
    SMTP_USER: "smtp-user",
    SMTP_PASS: "smtp-pass",
  });

  assert.ok(problems.includes("JWT_ACCESS_SECRET is required in production."));
  assert.ok(problems.includes("JWT_REFRESH_SECRET is required in production."));
});

test("production configuration rejects HTTP CORS origins", () => {
  const problems = validateConfig({
    NODE_ENV: "production",
    MONGO_URI: "mongodb://example.invalid/towsoth",
    APP_URL: "https://app.example.com",
    CLIENT_ORIGIN: "https://app.example.com,http://legacy.example.com",
    SMTP_HOST: "smtp.example.com",
    SMTP_USER: "smtp-user",
    SMTP_PASS: "smtp-pass",
    JWT_ACCESS_SECRET: "a".repeat(64),
    JWT_REFRESH_SECRET: "b".repeat(64),
  });

  assert.ok(problems.includes("Every CLIENT_ORIGIN must use HTTPS in production."));
});

test("Supabase provider requires PostgreSQL and Supabase configuration", () => {
  const problems = validateConfig({
    NODE_ENV: "production",
    DATABASE_PROVIDER: "supabase",
    MONGO_URI: "mongodb://example.invalid/towsoth",
    APP_URL: "https://app.example.com",
    CLIENT_ORIGIN: "https://app.example.com",
    SMTP_HOST: "smtp.example.com",
    SMTP_USER: "smtp-user",
    SMTP_PASS: "smtp-pass",
    JWT_ACCESS_SECRET: "a".repeat(64),
    JWT_REFRESH_SECRET: "b".repeat(64),
  });

  assert.ok(problems.includes("DATABASE_URL is required when DATABASE_PROVIDER=supabase."));
  assert.ok(problems.includes("DIRECT_DATABASE_URL is required when DATABASE_PROVIDER=supabase."));
  assert.ok(problems.includes("SUPABASE_URL is required when DATABASE_PROVIDER=supabase."));
  assert.ok(problems.includes("SUPABASE_SERVICE_ROLE_KEY is required when DATABASE_PROVIDER=supabase."));
});

test("Supabase provider requires genuine Session Pooler hostname and port", () => {
  const problems = validateConfig({
    NODE_ENV: "production",
    DATABASE_PROVIDER: "supabase",
    DATABASE_URL: "postgresql://postgres@db.uoxqrmwwjnpqshcxntfi.supabase.co:5432/postgres",
    DIRECT_DATABASE_URL: "postgresql://postgres@db.uoxqrmwwjnpqshcxntfi.supabase.co:5432/postgres",
    SUPABASE_URL: "https://uoxqrmwwjnpqshcxntfi.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "secret",
    APP_URL: "https://app.example.com",
    CLIENT_ORIGIN: "https://app.example.com",
    SMTP_HOST: "smtp.example.com",
    SMTP_USER: "smtp-user",
    SMTP_PASS: "smtp-pass",
    JWT_ACCESS_SECRET: "a".repeat(64),
    JWT_REFRESH_SECRET: "b".repeat(64),
  });

  assert.ok(problems.includes("DATABASE_URL must use a Supabase Session Pooler hostname."));
});

test("complete production configuration passes", () => {
  const problems = validateConfig({
    NODE_ENV: "production",
    MONGO_URI: "mongodb://example.invalid/towsoth",
    APP_URL: "https://app.example.com",
    CLIENT_ORIGIN: "https://app.example.com",
    SMTP_HOST: "smtp.example.com",
    SMTP_USER: "smtp-user",
    SMTP_PASS: "smtp-pass",
    JWT_ACCESS_SECRET: "a".repeat(64),
    JWT_REFRESH_SECRET: "b".repeat(64),
  });

  assert.deepEqual(problems, []);
});
