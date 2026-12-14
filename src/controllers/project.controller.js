const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const projectService = require('../services/project.service');

const createProject = asyncHandler(async (req, res) => {
  const result = await projectService.createProject(req.user.id, req.body);
  return ApiResponse.send(res, 201, 'Project created successfully', result);
});

const listProjects = asyncHandler(async (req, res) => {
  const result = await projectService.listUserProjects(req.user.id);
  return ApiResponse.send(res, 200, 'Projects retrieved successfully', result);
});

const getProjectById = asyncHandler(async (req, res) => {
  const result = await projectService.getProjectById(req.params.projectId, req.user.id);
  return ApiResponse.send(res, 200, 'Project retrieved successfully', result);
});

const addProjectMember = asyncHandler(async (req, res) => {
  const result = await projectService.addProjectMember(
    req.params.projectId,
    req.user.id,
    req.body
  );
  return ApiResponse.send(res, 201, 'Project member added successfully', result);
});

const deleteProject = asyncHandler(async (req, res) => {
  const result = await projectService.deleteProject(req.params.projectId, req.user.id);
  return ApiResponse.send(res, 200, 'Project deleted successfully', result);
});

module.exports = {
  createProject,
  listProjects,
  getProjectById,
  addProjectMember,
  deleteProject,
};
