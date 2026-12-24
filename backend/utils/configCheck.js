// Startup configuration guard. In production the server refuses to boot
// with secrets that would let anyone forge tokens or log in with the
// documented default accounts. In development it only warns.

const PLACEHOLDER = /change_this|changeme|secret|example|placeholder/i;
const DOCUMENTED_DEFAULT_PASSWORDS = new Set(["SuperAdmin@123", "Admin@123"]);

const validateConfig = (env = process.env) => {
  const isProd = env.NODE_ENV === "production";
  const problems = [];

  for (const key of ["JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET"]) {
    const v = env[key] || "";
    if (isProd && !v) problems.push(`${key} is required in production.`);
    if (v && (v.length < 32 || PLACEHOLDER.test(v))) problems.push(`${key} is a placeholder or shorter than 32 characters.`);
  }
  if (env.JWT_ACCESS_SECRET && env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET) {
    problems.push("JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different.");
  }
  const databaseProvider = String(env.DATABASE_PROVIDER || "mongodb").trim().toLowerCase();
  if (!["mongodb", "supabase"].includes(databaseProvider)) {
    problems.push("DATABASE_PROVIDER must be either mongodb or supabase.");
  }
  if (databaseProvider === "supabase") {
    for (const key of ["DATABASE_URL", "DIRECT_DATABASE_URL", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"]) {
      if (!env[key]) problems.push(`${key} is required when DATABASE_PROVIDER=supabase.`);
    }
    if (env.DATABASE_URL) {
      try {
        const url = new URL(env.DATABASE_URL);
        if (!url.hostname.includes(".pooler.supabase.com")) {
          problems.push("DATABASE_URL must use a Supabase Session Pooler hostname.");
        }
        if (url.port !== "5432") {
          problems.push("DATABASE_URL must use Session Pooler port 5432.");
        }
      } catch (_error) {
        problems.push("DATABASE_URL is not a valid PostgreSQL URL.");
      }
    }
  } else if (isProd) {
    if (!env.MONGO_URI) problems.push("MONGO_URI is required in production when DATABASE_PROVIDER=mongodb.");
  }
  for (const key of ["SUPER_ADMIN_PASSWORD", "MASTER_ADMIN_PASSWORD"]) {
    if (DOCUMENTED_DEFAULT_PASSWORDS.has(env[key])) problems.push(`${key} is the publicly documented default password.`);
  }
  if (isProd) {
    for (const key of ["SMTP_HOST", "SMTP_USER", "SMTP_PASS", "APP_URL", "CLIENT_ORIGIN"]) {
      if (!env[key]) problems.push(`${key} is required in production for institution invitations, password recovery, CORS and database authentication.`);
    }
    if (env.APP_URL && !/^https:\/\//i.test(env.APP_URL)) {
      problems.push("APP_URL must use HTTPS in production.");
    }
    if (env.CLIENT_ORIGIN) {
      const origins = env.CLIENT_ORIGIN.split(",").map((origin) => origin.trim()).filter(Boolean);
      if (origins.some((origin) => !/^https:\/\//i.test(origin))) {
        problems.push("Every CLIENT_ORIGIN must use HTTPS in production.");
      }
    }
  }

  return problems;
};

const checkConfig = () => {
  const isProd = process.env.NODE_ENV === "production";
  const problems = validateConfig();
  if (!problems.length) return;
  const text = problems.map((p) => `   - ${p}`).join("\n");
  if (isProd) {
    console.error(`❌  Refusing to start in production with insecure configuration:\n${text}`);
    process.exit(1);
  }
  console.warn(`⚠️  Insecure configuration (allowed only because NODE_ENV is not production):\n${text}`);
};

module.exports = { checkConfig, validateConfig };
