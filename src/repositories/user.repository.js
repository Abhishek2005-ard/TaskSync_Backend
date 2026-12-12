const { prisma } = require('../config/database');

const PUBLIC_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
};

async function findByEmail(email) {
  return prisma.user.findFirst({
    where: {
      email: {
        equals: email.trim().toLowerCase(),
        mode: 'insensitive',
      },
    },
    select: PUBLIC_USER_SELECT,
  });
}

async function findByEmailForAuth(email) {
  return prisma.user.findFirst({
    where: {
      email: {
        equals: email.trim().toLowerCase(),
        mode: 'insensitive',
      },
    },
    select: {
      ...PUBLIC_USER_SELECT,
      passwordHash: true,
    },
  });
}

async function findPublicById(id) {
  return prisma.user.findUnique({
    where: { id },
    select: PUBLIC_USER_SELECT,
  });
}

async function create({ name, email, passwordHash }) {
  return prisma.user.create({
    data: {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      passwordHash,
    },
    select: PUBLIC_USER_SELECT,
  });
}

module.exports = {
  PUBLIC_USER_SELECT,
  findByEmail,
  findByEmailForAuth,
  findPublicById,
  create,
};

