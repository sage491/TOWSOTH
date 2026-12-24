"use strict";

const { getPrismaClient } = require("../../prismaClient");

const institutionRepository = {
  async findById(id) {
    const prisma = getPrismaClient();
    if (!prisma) return null;
    return prisma.institution.findUnique({
      where: { id },
    });
  },

  async findBySlug(slug) {
    const prisma = getPrismaClient();
    if (!prisma) return null;
    return prisma.institution.findUnique({
      where: { slug: String(slug).trim().toLowerCase() },
    });
  },

  async findManyByIds(ids) {
    const prisma = getPrismaClient();
    if (!prisma) return [];
    return prisma.institution.findMany({
      where: { id: { in: ids } },
    });
  },
};

module.exports = institutionRepository;
