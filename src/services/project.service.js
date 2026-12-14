const ApiError = require('../utils/ApiError');
const projectRepository = require('../repositories/project.repository');
const userRepository = require('../repositories/user.repository');

async function createProject(userId, { name, description }) {
  const project = await projectRepository.createWithOwner({
    name,
    description,
    ownerId: userId,
  });

  return { project };
}

async function listUserProjects(userId) {
  const projects = await projectRepository.findAllByUserId(userId);
  return { projects };
}

async function getProjectById(projectId, userId) {
  const project = await projectRepository.findById(projectId);

  if (!project) {
    throw new ApiError(404, 'Project not found', 'PROJECT_NOT_FOUND');
  }

  const isMember =
    project.ownerId === userId || project.members.some((member) => member.user.id === userId);

  if (!isMember) {
    throw new ApiError(403, 'You do not have access to this project', 'FORBIDDEN');
  }

  return { project };
}

async function addProjectMember(projectId, requesterId, { email, role = 'MEMBER' }) {
  const project = await projectRepository.findById(projectId);

  if (!project) {
    throw new ApiError(404, 'Project not found', 'PROJECT_NOT_FOUND');
  }

  if (project.ownerId !== requesterId) {
    throw new ApiError(403, 'Only the project owner can add members', 'FORBIDDEN');
  }

  const userToAdd = await userRepository.findByEmail(email);

  if (!userToAdd) {
    throw new ApiError(404, 'User with this email was not found', 'USER_NOT_FOUND');
  }

  if (!userToAdd.isActive) {
    throw new ApiError(400, 'Cannot add an inactive user to a project', 'USER_INACTIVE');
  }

  const existingMembership = await projectRepository.findMembership(projectId, userToAdd.id);
  if (existingMembership || userToAdd.id === project.ownerId) {
    throw new ApiError(409, 'User is already a member of this project', 'DUPLICATE_MEMBERSHIP');
  }

  let member;
  try {
    member = await projectRepository.addMember({
      projectId,
      userId: userToAdd.id,
      role,
    });
  } catch (err) {
    if (err && err.code === 'P2002') {
      throw new ApiError(409, 'User is already a member of this project', 'DUPLICATE_MEMBERSHIP');
    }
    throw err;
  }

  return { member };
}

async function deleteProject(projectId, requesterId) {
  const project = await projectRepository.findById(projectId);

  if (!project) {
    throw new ApiError(404, 'Project not found', 'PROJECT_NOT_FOUND');
  }

  if (project.ownerId !== requesterId) {
    throw new ApiError(403, 'Only the project owner can delete this project', 'FORBIDDEN');
  }

  await projectRepository.deleteById(projectId);

  return { deletedProjectId: projectId };
}

module.exports = {
  createProject,
  listUserProjects,
  getProjectById,
  addProjectMember,
  deleteProject,
};
