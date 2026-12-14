const request = require('supertest');

const mockUsers = [];
const mockProjects = [];
const mockMembers = [];

jest.mock('../../src/config/database', () => {
  const applySelect = (record, select) => {
    if (!record) return null;
    if (!select) return { ...record };

    const selected = {};
    for (const [key, include] of Object.entries(select)) {
      if (!include) continue;
      if (key in record) {
        selected[key] = record[key];
      }
    }
    return selected;
  };

  const buildProjectResult = (project, select) => {
    if (!project) return null;
    const owner = mockUsers.find((u) => u.id === project.ownerId) || null;
    const projectMembers = mockMembers
      .filter((m) => m.projectId === project.id)
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((m) => {
        const memberUser = mockUsers.find((u) => u.id === m.userId) || null;
        return {
          ...m,
          user: memberUser ? { id: memberUser.id, name: memberUser.name, email: memberUser.email } : null,
        };
      });

    const hydrated = {
      ...project,
      owner: owner ? { id: owner.id, name: owner.name, email: owner.email } : null,
      members: projectMembers.map((m) =>
        select?.members?.select ? applySelect(m, select.members.select) : m
      ),
      _count: {
        members: projectMembers.length,
        tasks: 0,
      },
    };

    if (!select) return hydrated;

    const result = {};
    for (const [key, config] of Object.entries(select)) {
      if (!config) continue;
      if (key === 'owner' && config.select) {
        result.owner = applySelect(owner, config.select);
      } else if (key === 'members') {
        result.members = hydrated.members;
      } else if (key === '_count') {
        result._count = hydrated._count;
      } else if (key in hydrated) {
        result[key] = hydrated[key];
      }
    }
    return result;
  };

  return {
    prisma: {
      user: {
        findFirst: jest.fn(async ({ where, select } = {}) => {
          const emailFilter = where?.email;
          const target =
            typeof emailFilter === 'string'
              ? emailFilter.toLowerCase()
              : emailFilter?.equals?.toLowerCase();

          const found = mockUsers.find((u) => {
            if (target) {
              return emailFilter?.mode === 'insensitive'
                ? u.email.toLowerCase() === target
                : u.email === target;
            }
            return false;
          });

          return applySelect(found, select);
        }),
        findUnique: jest.fn(async ({ where, select } = {}) => {
          let found = null;
          if (where?.id) {
            found = mockUsers.find((u) => u.id === where.id) || null;
          } else if (where?.email) {
            found = mockUsers.find((u) => u.email === where.email) || null;
          }
          return applySelect(found, select);
        }),
        create: jest.fn(async ({ data, select } = {}) => {
          const duplicate = mockUsers.find(
            (u) => u.email.toLowerCase() === data.email.toLowerCase()
          );
          if (duplicate) {
            const err = new Error('Unique constraint failed on the fields: (`email`)');
            err.code = 'P2002';
            throw err;
          }

          const nodeCrypto = require('crypto');
          const now = new Date();
          const newUser = {
            id: nodeCrypto.randomUUID(),
            name: data.name,
            email: data.email,
            passwordHash: data.passwordHash,
            isActive: data.isActive ?? true,
            createdAt: now,
            updatedAt: now,
          };
          mockUsers.push(newUser);
          return applySelect(newUser, select);
        }),
      },
      project: {
        create: jest.fn(async ({ data, select } = {}) => {
          const nodeCrypto = require('crypto');
          const now = new Date();
          const newProject = {
            id: nodeCrypto.randomUUID(),
            name: data.name,
            description: data.description ?? null,
            ownerId: data.ownerId,
            createdAt: now,
            updatedAt: now,
          };
          mockProjects.push(newProject);

          if (data.members?.create) {
            const memberInputs = Array.isArray(data.members.create)
              ? data.members.create
              : [data.members.create];
            for (const m of memberInputs) {
              mockMembers.push({
                id: nodeCrypto.randomUUID(),
                projectId: newProject.id,
                userId: m.userId,
                role: m.role || 'MEMBER',
                createdAt: now,
                updatedAt: now,
              });
            }
          }

          return buildProjectResult(newProject, select);
        }),
        findMany: jest.fn(async ({ where, select } = {}) => {
          let filtered = [...mockProjects];
          if (where?.OR) {
            filtered = filtered.filter((p) =>
              where.OR.some((cond) => {
                if (cond.ownerId) return p.ownerId === cond.ownerId;
                if (cond.members?.some?.userId) {
                  return mockMembers.some(
                    (m) => m.projectId === p.id && m.userId === cond.members.some.userId
                  );
                }
                return false;
              })
            );
          }
          filtered.sort((a, b) => b.createdAt - a.createdAt);
          return filtered.map((p) => buildProjectResult(p, select));
        }),
        findUnique: jest.fn(async ({ where, select } = {}) => {
          const project = mockProjects.find((p) => p.id === where?.id) || null;
          return buildProjectResult(project, select);
        }),
        delete: jest.fn(async ({ where, select } = {}) => {
          const idx = mockProjects.findIndex((p) => p.id === where?.id);
          if (idx === -1) {
            const err = new Error('Record to delete does not exist.');
            err.code = 'P2025';
            throw err;
          }
          const [deleted] = mockProjects.splice(idx, 1);
          for (let i = mockMembers.length - 1; i >= 0; i -= 1) {
            if (mockMembers[i].projectId === deleted.id) {
              mockMembers.splice(i, 1);
            }
          }
          return applySelect(deleted, select);
        }),
      },
      projectMember: {
        findUnique: jest.fn(async ({ where, select } = {}) => {
          const composite = where?.projectId_userId;
          let found = null;
          if (composite) {
            found =
              mockMembers.find(
                (m) => m.projectId === composite.projectId && m.userId === composite.userId
              ) || null;
          } else if (where?.id) {
            found = mockMembers.find((m) => m.id === where.id) || null;
          }
          return applySelect(found, select);
        }),
        create: jest.fn(async ({ data, select } = {}) => {
          const duplicate = mockMembers.find(
            (m) => m.projectId === data.projectId && m.userId === data.userId
          );
          if (duplicate) {
            const err = new Error('Unique constraint failed on the fields: (`projectId`, `userId`)');
            err.code = 'P2002';
            throw err;
          }

          const nodeCrypto = require('crypto');
          const now = new Date();
          const member = {
            id: nodeCrypto.randomUUID(),
            projectId: data.projectId,
            userId: data.userId,
            role: data.role || 'MEMBER',
            createdAt: now,
            updatedAt: now,
          };
          mockMembers.push(member);

          const user = mockUsers.find((u) => u.id === member.userId) || null;
          if (!select) return member;
          const result = applySelect(member, select);
          if (select.user?.select) {
            result.user = applySelect(user, select.user.select);
          }
          return result;
        }),
      },
    },
    connectDatabase: jest.fn(async () => {}),
    disconnectDatabase: jest.fn(async () => {}),
  };
});

const app = require('../../src/app');

async function registerUser(name, email, password = 'Password123') {
  const res = await request(app).post('/api/v1/auth/register').send({
    name,
    email,
    password,
  });
  return {
    user: res.body.data.user,
    token: res.body.data.accessToken,
  };
}

describe('Project Management API Integration Tests', () => {
  let owner;
  let memberUser;
  let outsider;

  beforeEach(async () => {
    mockUsers.length = 0;
    mockProjects.length = 0;
    mockMembers.length = 0;

    owner = await registerUser('Owner User', 'owner@example.com');
    memberUser = await registerUser('Member User', 'member@example.com');
    outsider = await registerUser('Outsider User', 'outsider@example.com');
  });

  describe('Authentication enforcement', () => {
    it('requires JWT authentication on all project endpoints', async () => {
      const fakeId = '11111111-1111-4111-8111-111111111111';

      const responses = await Promise.all([
        request(app).post('/api/v1/projects').send({ name: 'Test Project' }),
        request(app).get('/api/v1/projects'),
        request(app).get(`/api/v1/projects/${fakeId}`),
        request(app)
          .post(`/api/v1/projects/${fakeId}/members`)
          .send({ email: 'member@example.com' }),
        request(app).delete(`/api/v1/projects/${fakeId}`),
      ]);

      for (const res of responses) {
        expect(res.status).toBe(401);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('UNAUTHORIZED');
      }
    });
  });

  describe('POST /api/v1/projects', () => {
    it('creates a project and sets creator as both owner and OWNER member', async () => {
      const res = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${owner.token}`)
        .send({
          name: 'TeamFlow Core',
          description: 'Core platform roadmap',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toBe('Project created successfully');

      const { project } = res.body.data;
      expect(project.name).toBe('TeamFlow Core');
      expect(project.description).toBe('Core platform roadmap');
      expect(project.ownerId).toBe(owner.user.id);
      expect(project.owner).toEqual({
        id: owner.user.id,
        name: owner.user.name,
        email: owner.user.email,
      });
      expect(project.members).toHaveLength(1);
      expect(project.members[0]).toEqual(
        expect.objectContaining({
          role: 'OWNER',
          user: {
            id: owner.user.id,
            name: owner.user.name,
            email: owner.user.email,
          },
        })
      );
    });

    it('returns 400 when project name is missing or too short', async () => {
      const res = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ name: 'A' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/v1/projects & GET /api/v1/projects/:projectId', () => {
    it('lists only projects belonging to the logged-in user', async () => {
      const createRes = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ name: 'Owner Project' });

      const projectId = createRes.body.data.project.id;

      await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${outsider.token}`)
        .send({ name: 'Outsider Project' });

      const ownerListRes = await request(app)
        .get('/api/v1/projects')
        .set('Authorization', `Bearer ${owner.token}`);

      expect(ownerListRes.status).toBe(200);
      expect(ownerListRes.body.data.projects).toHaveLength(1);
      expect(ownerListRes.body.data.projects[0].id).toBe(projectId);

      // Member initially has 0 projects
      const initialMemberList = await request(app)
        .get('/api/v1/projects')
        .set('Authorization', `Bearer ${memberUser.token}`);
      expect(initialMemberList.status).toBe(200);
      expect(initialMemberList.body.data.projects).toHaveLength(0);

      // Add memberUser to owner's project
      await request(app)
        .post(`/api/v1/projects/${projectId}/members`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ email: memberUser.user.email });

      const updatedMemberList = await request(app)
        .get('/api/v1/projects')
        .set('Authorization', `Bearer ${memberUser.token}`);
      expect(updatedMemberList.status).toBe(200);
      expect(updatedMemberList.body.data.projects).toHaveLength(1);
      expect(updatedMemberList.body.data.projects[0].id).toBe(projectId);
    });

    it('allows project members to view details and blocks non-members with 403', async () => {
      const createRes = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ name: 'Private Project' });

      const projectId = createRes.body.data.project.id;

      // Add memberUser
      await request(app)
        .post(`/api/v1/projects/${projectId}/members`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ email: memberUser.user.email });

      const ownerView = await request(app)
        .get(`/api/v1/projects/${projectId}`)
        .set('Authorization', `Bearer ${owner.token}`);
      expect(ownerView.status).toBe(200);
      expect(ownerView.body.data.project.id).toBe(projectId);

      const memberView = await request(app)
        .get(`/api/v1/projects/${projectId}`)
        .set('Authorization', `Bearer ${memberUser.token}`);
      expect(memberView.status).toBe(200);
      expect(memberView.body.data.project.id).toBe(projectId);

      const outsiderView = await request(app)
        .get(`/api/v1/projects/${projectId}`)
        .set('Authorization', `Bearer ${outsider.token}`);
      expect(outsiderView.status).toBe(403);
      expect(outsiderView.body.error.code).toBe('FORBIDDEN');
    });

    it('validates projectId UUID format and returns 404 for unknown project', async () => {
      const invalidIdRes = await request(app)
        .get('/api/v1/projects/not-a-uuid')
        .set('Authorization', `Bearer ${owner.token}`);
      expect(invalidIdRes.status).toBe(400);
      expect(invalidIdRes.body.error.code).toBe('VALIDATION_ERROR');

      const missingIdRes = await request(app)
        .get('/api/v1/projects/11111111-1111-4111-8111-111111111111')
        .set('Authorization', `Bearer ${owner.token}`);
      expect(missingIdRes.status).toBe(404);
      expect(missingIdRes.body.error.code).toBe('PROJECT_NOT_FOUND');
    });
  });

  describe('POST /api/v1/projects/:projectId/members', () => {
    let projectId;

    beforeEach(async () => {
      const createRes = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ name: 'Membership Project' });
      projectId = createRes.body.data.project.id;
    });

    it('allows owner to add a registered user by email (case-insensitive)', async () => {
      const res = await request(app)
        .post(`/api/v1/projects/${projectId}/members`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ email: 'MEMBER@Example.COM' });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.member).toEqual(
        expect.objectContaining({
          projectId,
          userId: memberUser.user.id,
          role: 'MEMBER',
          user: {
            id: memberUser.user.id,
            name: memberUser.user.name,
            email: memberUser.user.email,
          },
        })
      );
    });

    it('forbids non-owners from adding members', async () => {
      // First owner adds memberUser
      await request(app)
        .post(`/api/v1/projects/${projectId}/members`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ email: memberUser.user.email });

      // Added member tries to invite outsider
      const memberAttempt = await request(app)
        .post(`/api/v1/projects/${projectId}/members`)
        .set('Authorization', `Bearer ${memberUser.token}`)
        .send({ email: outsider.user.email });

      expect(memberAttempt.status).toBe(403);
      expect(memberAttempt.body.error.code).toBe('FORBIDDEN');

      // Outsider tries to invite themselves
      const outsiderAttempt = await request(app)
        .post(`/api/v1/projects/${projectId}/members`)
        .set('Authorization', `Bearer ${outsider.token}`)
        .send({ email: outsider.user.email });

      expect(outsiderAttempt.status).toBe(403);
      expect(outsiderAttempt.body.error.code).toBe('FORBIDDEN');
    });

    it('prevents duplicate project memberships (including owner) with 409', async () => {
      await request(app)
        .post(`/api/v1/projects/${projectId}/members`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ email: memberUser.user.email });

      const duplicateMemberRes = await request(app)
        .post(`/api/v1/projects/${projectId}/members`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ email: 'MEMBER@example.com' });

      expect(duplicateMemberRes.status).toBe(409);
      expect(duplicateMemberRes.body.error.code).toBe('DUPLICATE_MEMBERSHIP');

      const duplicateOwnerRes = await request(app)
        .post(`/api/v1/projects/${projectId}/members`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ email: owner.user.email });

      expect(duplicateOwnerRes.status).toBe(409);
      expect(duplicateOwnerRes.body.error.code).toBe('DUPLICATE_MEMBERSHIP');
    });

    it('returns 404 when target user email does not exist and 400 for invalid email', async () => {
      const notFoundRes = await request(app)
        .post(`/api/v1/projects/${projectId}/members`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ email: 'missing@example.com' });

      expect(notFoundRes.status).toBe(404);
      expect(notFoundRes.body.error.code).toBe('USER_NOT_FOUND');

      const invalidEmailRes = await request(app)
        .post(`/api/v1/projects/${projectId}/members`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ email: 'not-an-email' });

      expect(invalidEmailRes.status).toBe(400);
      expect(invalidEmailRes.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('DELETE /api/v1/projects/:projectId', () => {
    let projectId;

    beforeEach(async () => {
      const createRes = await request(app)
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ name: 'Deletable Project' });
      projectId = createRes.body.data.project.id;

      await request(app)
        .post(`/api/v1/projects/${projectId}/members`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ email: memberUser.user.email });
    });

    it('forbids non-owners (including project members) from deleting the project', async () => {
      const memberDeleteRes = await request(app)
        .delete(`/api/v1/projects/${projectId}`)
        .set('Authorization', `Bearer ${memberUser.token}`);

      expect(memberDeleteRes.status).toBe(403);
      expect(memberDeleteRes.body.error.code).toBe('FORBIDDEN');

      const outsiderDeleteRes = await request(app)
        .delete(`/api/v1/projects/${projectId}`)
        .set('Authorization', `Bearer ${outsider.token}`);

      expect(outsiderDeleteRes.status).toBe(403);
      expect(outsiderDeleteRes.body.error.code).toBe('FORBIDDEN');
    });

    it('allows the owner to delete the project and removes access afterward', async () => {
      const deleteRes = await request(app)
        .delete(`/api/v1/projects/${projectId}`)
        .set('Authorization', `Bearer ${owner.token}`);

      expect(deleteRes.status).toBe(200);
      expect(deleteRes.body.success).toBe(true);
      expect(deleteRes.body.data.deletedProjectId).toBe(projectId);

      const getAfterDelete = await request(app)
        .get(`/api/v1/projects/${projectId}`)
        .set('Authorization', `Bearer ${owner.token}`);

      expect(getAfterDelete.status).toBe(404);
      expect(getAfterDelete.body.error.code).toBe('PROJECT_NOT_FOUND');
    });
  });
});
