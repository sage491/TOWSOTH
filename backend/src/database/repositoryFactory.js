"use strict";

const institutionRepository = require("./supabase/repositories/institutionRepository");

const getDatabaseProvider = () => String(process.env.DATABASE_PROVIDER || "mongodb").trim().toLowerCase();

const getRepository = (domain) => {
  if (getDatabaseProvider() !== "supabase") {
    throw new Error(`Supabase repositories are not active while DATABASE_PROVIDER=${getDatabaseProvider()}.`);
  }

  if (domain === "institutions") return institutionRepository;
  throw new Error(`No repository implementation registered for ${domain}.`);
};

module.exports = { getDatabaseProvider, getRepository };
