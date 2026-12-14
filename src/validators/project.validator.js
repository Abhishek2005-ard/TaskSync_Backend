const { z } = require('zod');

const projectIdParamSchema = z.object({
  projectId: z.string().uuid('Invalid project ID format'),
});

const createProjectSchema = z.object({
  name: z
    .string({ required_error: 'Project name is required' })
    .trim()
    .min(2, 'Project name must be at least 2 characters')
    .max(150, 'Project name must not exceed 150 characters'),
  description: z
    .string()
    .trim()
    .max(2000, 'Description must not exceed 2000 characters')
    .optional()
    .nullable(),
});

const addProjectMemberSchema = z.object({
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .email('Invalid email format')
    .max(255, 'Email must not exceed 255 characters')
    .transform((value) => value.toLowerCase()),
  role: z.enum(['ADMIN', 'MEMBER']).optional(),
});

module.exports = {
  projectIdParamSchema,
  createProjectSchema,
  addProjectMemberSchema,
};
