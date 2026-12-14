const express = require('express');
const projectController = require('../controllers/project.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const validate = require('../middlewares/validate.middleware');
const {
  projectIdParamSchema,
  createProjectSchema,
  addProjectMemberSchema,
} = require('../validators/project.validator');

const router = express.Router();

router.use(authenticate);

router.post('/', validate(createProjectSchema), projectController.createProject);
router.get('/', projectController.listProjects);
router.get('/:projectId', validate(projectIdParamSchema, 'params'), projectController.getProjectById);
router.post(
  '/:projectId/members',
  validate(projectIdParamSchema, 'params'),
  validate(addProjectMemberSchema),
  projectController.addProjectMember
);
router.delete(
  '/:projectId',
  validate(projectIdParamSchema, 'params'),
  projectController.deleteProject
);

module.exports = router;
