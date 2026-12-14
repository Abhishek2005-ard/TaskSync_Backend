const { prisma } = require('../config/database');

const MEMBER_USER_SELECT = {
  id: true,
  name: true,
  email: true,
};

const PROJECT_SELECT = {
  id: true,
  name: true,
  description: true,
  ownerId: true,
  createdAt: true,
  updatedAt: true,
  owner: {
    select: MEMBER_USER_SELECT,
  },
  members: {
    select: {
      id: true,
      role: true,
      createdAt: true,
      user: {
        select: MEMBER_USER_SELECT,
      },
    },
    orderBy: { createdAt: 'asc' },
  },
  _count: {
    select: {
      members: true,
      tasks: true,
    },
  },
};

async function createWithOwner({ name, description, ownerId }) {
  return prisma.project.create({
    data: {
      name: name.trim(),
      description: description ? description.trim() : null,
      ownerId,
      members: {
        create: {
          userId: ownerId,
          role: 'OWNER',
        },
      },
    },
    select: PROJECT_SELECT,
  });
}

async function findAllByUserId(userId) {
  return prisma.project.findMany({
    where: {
      OR: [{ ownerId: userId }, { members: { some: { userId } } }],
    },
    select: PROJECT_SELECT,
    orderBy: { createdAt: 'desc' },
  });
}

async function findById(projectId) {
  return prisma.project.findUnique({
    where: { id: projectId },
    select: PROJECT_SELECT,
  });
}

async function findMembership(projectId, userId) {
  return prisma.projectMember.findUnique({
    where: {
      projectId_userId: {
        projectId,
        userId,
      },
    },
    select: {
      id: true,
      projectId: true,
      userId: true,
      role: true,
      createdAt: true,
    },
  });
}

async function addMember({ projectId, userId, role = 'MEMBER' }) {
  return prisma.projectMember.create({
    data: {
      projectId,
      userId,
      role,
    },
    select: {
      id: true,
      projectId: true,
      userId: true,
      role: true,
      createdAt: true,
      updatedAt: true,
      user: {
        select: MEMBER_USER_SELECT,
      },
    },
  });
}

async function deleteById(projectId) {
  return prisma.project.delete({
    where: { id: projectId },
    select: {
      id: true,
      name: true,
    },
  });
}

module.exports = {
  MEMBER_USER_SELECT,
  PROJECT_SELECT,
  createWithOwner,
  findAllByUserId,
  findById,
  findMembership,
  addMember,
  deleteById,
};
