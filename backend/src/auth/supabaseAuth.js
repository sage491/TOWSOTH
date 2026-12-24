"use strict";

const { createClient } = require("@supabase/supabase-js");
const { getPrismaClient } = require("../database/prismaClient");

const getSupabaseServerClient = () => {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return null;
  return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
};

const verifySupabaseAccessToken = async (accessToken) => {
  const supabase = getSupabaseServerClient();
  if (!supabase) throw new Error("Supabase server authentication is not configured.");
  const { data, error } = await supabase.auth.getUser(accessToken);
  if (error || !data?.user) {
    const authError = new Error("Invalid or expired Supabase access token.");
    authError.statusCode = 401;
    throw authError;
  }
  return data.user;
};

const findMappedUser = async (supabaseAuthId) => {
  const prisma = getPrismaClient();
  if (!prisma) return null;
  return prisma.user.findUnique({
    where: { supabaseAuthId: String(supabaseAuthId) },
    include: {
      institution: true,
      roles: { include: { role: true } },
    },
  });
};

module.exports = { getSupabaseServerClient, verifySupabaseAccessToken, findMappedUser };
