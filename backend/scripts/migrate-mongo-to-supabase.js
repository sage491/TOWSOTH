"use strict";

require("dotenv").config();
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const mongoose = require("mongoose");
const { getPrismaClient, disconnectPrisma } = require("../src/database/prismaClient");
const { getSupabaseServerClient } = require("../src/auth/supabaseAuth");

const toPlain = (value) => {
  if (value == null) return value;
  if (typeof value.toObject === "function") return value.toObject();
  return JSON.parse(JSON.stringify(value));
};

const normalizeInstitutionStatus = (status) => {
  const value = String(status || "active").toUpperCase();
  return ["ACTIVE", "SUSPENDED", "ARCHIVED"].includes(value) ? value : "ACTIVE";
};

const normalizeUserStatus = (status, platformSuspended) =>
  platformSuspended ? "SUSPENDED" : status === false ? "INACTIVE" : "ACTIVE";

const run = async () => {
  const dryRun = process.argv.includes("--dry-run");
  const apply = process.argv.includes("--apply");
  if (!dryRun && !apply) {
    throw new Error("Explicit migration mode required. Use --dry-run or --apply.");
  }

  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is required.");
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required.");

  await mongoose.connect(process.env.MONGO_URI);
  const prisma = getPrismaClient();
  const supabase = getSupabaseServerClient();

  const modelsDirectory = path.join(__dirname, "..", "models");
  for (const fileName of fs.readdirSync(modelsDirectory).filter((name) => name.endsWith(".js")).sort()) {
    require(path.join(modelsDirectory, fileName));
  }

  if (dryRun) {
    const institutions = await mongoose.model("Institution").countDocuments();
    let accounts = 0;
    for (const modelName of ["SuperAdmin", "Admin", "Faculty", "Student"]) {
      accounts += await mongoose.model(modelName).countDocuments();
    }
    let documents = 0;
    for (const modelName of mongoose.modelNames()) {
      documents += await mongoose.model(modelName).countDocuments();
    }
    console.log(JSON.stringify({ mode: "dry-run", institutions, accounts, documents }, null, 2));
    await disconnectPrisma();
    await mongoose.disconnect();
    return;
  }

  const roleNames = ["SUPER_ADMIN", "ADMIN", "FACULTY", "STUDENT"];
  for (const name of roleNames) {
    await prisma.role.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  const institutions = await mongoose.model("Institution").find({}).lean();
  const institutionMap = new Map();
  for (const institution of institutions) {
    const plain = toPlain(institution);
    const record = await prisma.institution.upsert({
      where: { mongoId: String(plain._id) },
      update: {
        name: plain.name,
        slug: plain.slug || null,
        institutionType: plain.type || "Other",
        status: normalizeInstitutionStatus(plain.status),
        planCode: plain.plan || "starter",
        timezone: plain.timezone || "UTC",
        academicSession: plain.academicSession || "",
        branding: plain.branding || null,
        academicPolicy: plain.academicPolicy || null,
        features: plain.featuresEnabled ? { enabled: plain.featuresEnabled } : null,
      },
      create: {
        name: plain.name,
        slug: plain.slug || null,
        institutionType: plain.type || "Other",
        status: normalizeInstitutionStatus(plain.status),
        planCode: plain.plan || "starter",
        timezone: plain.timezone || "UTC",
        academicSession: plain.academicSession || "",
        branding: plain.branding || null,
        academicPolicy: plain.academicPolicy || null,
        features: plain.featuresEnabled ? { enabled: plain.featuresEnabled } : null,
        mongoId: String(plain._id),
      },
    });
    institutionMap.set(String(plain._id), record.id);
  }

  const accountDefinitions = [
    ["SuperAdmin", "SUPER_ADMIN"],
    ["Admin", "ADMIN"],
    ["Faculty", "FACULTY"],
    ["Student", "STUDENT"],
  ];
  const userMap = new Map();

  for (const [modelName, roleName] of accountDefinitions) {
    const accounts = await mongoose.model(modelName).find({}).select("+password").lean();
    for (const account of accounts) {
      const plain = toPlain(account);
      const institutionId = plain.institutionId ? institutionMap.get(String(plain.institutionId)) || null : null;
      let supabaseAuthId = null;
      if (supabase && plain.email) {
        const existing = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
        const found = existing.data?.users?.find((user) => user.email?.toLowerCase() === String(plain.email).toLowerCase());
        supabaseAuthId = found?.id || null;
        if (!found) {
          const tempPassword = crypto.randomBytes(32).toString("hex");
          const created = await supabase.auth.admin.createUser({
            email: String(plain.email).toLowerCase(),
            password: tempPassword,
            email_confirm: false,
            user_metadata: { role: roleName.toLowerCase(), mongoId: String(plain._id) },
            app_metadata: { role: roleName.toLowerCase(), institutionId },
          });
          supabaseAuthId = created.data?.user?.id || null;
        }
      }

      const role = await prisma.role.findUnique({ where: { name: roleName } });
      const record = await prisma.user.upsert({
        where: { mongoId: String(plain._id) },
        update: {
          supabaseAuthId,
          institutionId,
          name: plain.name,
          email: String(plain.email).toLowerCase(),
          status: normalizeUserStatus(plain.isActive, plain.platformSuspended),
          platformSuspended: Boolean(plain.platformSuspended),
          mustChangePassword: true,
          sessionsInvalidatedAt: plain.sessionsInvalidatedAt || null,
          preferences: plain.preferences || null,
        },
        create: {
          supabaseAuthId,
          institutionId,
          name: plain.name,
          email: String(plain.email).toLowerCase(),
          status: normalizeUserStatus(plain.isActive, plain.platformSuspended),
          platformSuspended: Boolean(plain.platformSuspended),
          mustChangePassword: true,
          sessionsInvalidatedAt: plain.sessionsInvalidatedAt || null,
          preferences: plain.preferences || null,
          mongoId: String(plain._id),
        },
      });
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: record.id, roleId: role.id } },
        update: {},
        create: { userId: record.id, roleId: role.id },
      });
      if (institutionId) {
        await prisma.membership.upsert({
          where: { institutionId_userId: { institutionId, userId: record.id } },
          update: {},
          create: { institutionId, userId: record.id },
        });
      }
      userMap.set(String(plain._id), record.id);
    }
  }

  for (const modelName of mongoose.modelNames().sort()) {
    const model = mongoose.model(modelName);
    const collectionName = model.collection.collectionName;
    const accountModelNames = new Set(["SuperAdmin", "Admin", "Faculty", "Student"]);
    const query = accountModelNames.has(modelName)
      ? model.find({}).select("+password").lean()
      : model.find({}).lean();
    const cursor = query.cursor();
    let migrated = 0;
    for await (const document of cursor) {
      const plain = toPlain(document);
      const institutionId = plain.institutionId
        ? institutionMap.get(String(plain.institutionId)) || null
        : null;
      await prisma.legacyDocument.upsert({
        where: { modelName_mongoId: { modelName, mongoId: String(plain._id) } },
        update: {
          collectionName,
          institutionId,
          document: plain,
        },
        create: {
          modelName,
          collectionName,
          mongoId: String(plain._id),
          institutionId,
          document: plain,
        },
      });
      migrated += 1;
    }
    console.log(`Migrated ${migrated} ${collectionName} document(s).`);
  }

  await disconnectPrisma();
  await mongoose.disconnect();
  console.log("✅ MongoDB documents migrated to Supabase legacy compatibility storage.");
};

run().catch(async (error) => {
  console.error("MongoDB migration failed:", error.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
