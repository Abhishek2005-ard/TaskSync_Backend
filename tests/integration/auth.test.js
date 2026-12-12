const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const request = require('supertest');

const mockUsers = [];

jest.mock('../../src/config/database', () => {
  const applySelect = (record, select) => {
    if (!record) return null;
    if (!select) return { ...record };

    const selected = {};
    for (const [key, include] of Object.entries(select)) {
      if (include && key in record) {
        selected[key] = record[key];
      }
    }
    return selected;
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
    },
    connectDatabase: jest.fn(async () => {}),
    disconnectDatabase: jest.fn(async () => {}),
  };
});

const app = require('../../src/app');
const env = require('../../src/config/env');

describe('Auth API Integration Tests', () => {
  beforeEach(() => {
    mockUsers.length = 0;
  });

  describe('POST /api/v1/auth/register', () => {
    it('registers a new user with hashed password, returns JWT, and omits passwordHash', async () => {
      const payload = {
        name: 'Alice Johnson',
        email: 'Alice@Example.com',
        password: 'StrongPassword123',
      };

      const res = await request(app).post('/api/v1/auth/register').send(payload);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toBe('User registered successfully');
      expect(res.body.data).toBeDefined();
      expect(res.body.data.accessToken).toEqual(expect.any(String));

      const { user, accessToken } = res.body.data;
      expect(user).toEqual(
        expect.objectContaining({
          id: expect.any(String),
          name: 'Alice Johnson',
          email: 'alice@example.com',
          isActive: true,
        })
      );
      expect(user.passwordHash).toBeUndefined();
      expect(user.password).toBeUndefined();

      expect(mockUsers).toHaveLength(1);
      expect(mockUsers[0].passwordHash).not.toBe(payload.password);
      const isMatch = await bcrypt.compare(payload.password, mockUsers[0].passwordHash);
      expect(isMatch).toBe(true);

      const decoded = jwt.verify(accessToken, env.jwt.accessSecret);
      expect(decoded.sub).toBe(user.id);
      expect(decoded.email).toBe('alice@example.com');
    });

    it('rejects duplicate emails case-insensitively with 409', async () => {
      await request(app).post('/api/v1/auth/register').send({
        name: 'Bob Smith',
        email: 'bob@example.com',
        password: 'Password123',
      });

      const res = await request(app).post('/api/v1/auth/register').send({
        name: 'Bob Duplicate',
        email: 'BOB@Example.COM',
        password: 'AnotherPassword123',
      });

      expect(res.status).toBe(409);
      expect(res.body).toEqual({
        success: false,
        error: {
          message: 'Email is already registered',
          code: 'EMAIL_ALREADY_EXISTS',
        },
      });
      expect(mockUsers).toHaveLength(1);
    });

    it('returns 400 when email is invalid or password is under 8 characters', async () => {
      const res = await request(app).post('/api/v1/auth/register').send({
        name: 'Charlie',
        email: 'not-an-email',
        password: 'short7',
      });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ field: 'email' }),
          expect.objectContaining({ field: 'password' }),
        ])
      );
      expect(mockUsers).toHaveLength(0);
    });
  });

  describe('POST /api/v1/auth/login', () => {
    beforeEach(async () => {
      await request(app).post('/api/v1/auth/register').send({
        name: 'Alice Johnson',
        email: 'alice@example.com',
        password: 'StrongPassword123',
      });
    });

    it('authenticates valid credentials case-insensitively and returns JWT without passwordHash', async () => {
      const res = await request(app).post('/api/v1/auth/login').send({
        email: '  ALICE@Example.com ',
        password: 'StrongPassword123',
      });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toBe('Login successful');
      expect(res.body.data.accessToken).toEqual(expect.any(String));
      expect(res.body.data.user).toEqual(
        expect.objectContaining({
          name: 'Alice Johnson',
          email: 'alice@example.com',
          isActive: true,
        })
      );
      expect(res.body.data.user.passwordHash).toBeUndefined();
      expect(res.body.data.user.password).toBeUndefined();

      const decoded = jwt.verify(res.body.data.accessToken, env.jwt.accessSecret);
      expect(decoded.sub).toBe(res.body.data.user.id);
    });

    it('returns 401 for wrong password', async () => {
      const res = await request(app).post('/api/v1/auth/login').send({
        email: 'alice@example.com',
        password: 'WrongPassword123',
      });

      expect(res.status).toBe(401);
      expect(res.body).toEqual({
        success: false,
        error: {
          message: 'Invalid email or password',
          code: 'INVALID_CREDENTIALS',
        },
      });
    });

    it('returns 401 for unknown email', async () => {
      const res = await request(app).post('/api/v1/auth/login').send({
        email: 'unknown@example.com',
        password: 'StrongPassword123',
      });

      expect(res.status).toBe(401);
      expect(res.body).toEqual({
        success: false,
        error: {
          message: 'Invalid email or password',
          code: 'INVALID_CREDENTIALS',
        },
      });
    });
  });

  describe('Protected route middleware (GET /api/v1/auth/me)', () => {
    it('allows access with a valid Bearer token and never returns passwordHash', async () => {
      const registerRes = await request(app).post('/api/v1/auth/register').send({
        name: 'Alice Johnson',
        email: 'alice@example.com',
        password: 'StrongPassword123',
      });

      const token = registerRes.body.data.accessToken;

      const meRes = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${token}`);

      expect(meRes.status).toBe(200);
      expect(meRes.body.success).toBe(true);
      expect(meRes.body.data.user).toEqual(
        expect.objectContaining({
          email: 'alice@example.com',
          name: 'Alice Johnson',
        })
      );
      expect(meRes.body.data.user.passwordHash).toBeUndefined();
    });

    it('rejects requests without an Authorization header with 401', async () => {
      const res = await request(app).get('/api/v1/auth/me');

      expect(res.status).toBe(401);
      expect(res.body).toEqual({
        success: false,
        error: {
          message: 'Authentication token is required',
          code: 'UNAUTHORIZED',
        },
      });
    });

    it('rejects requests with an invalid or expired token with 401', async () => {
      const invalidRes = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', 'Bearer invalid.jwt.token');

      expect(invalidRes.status).toBe(401);
      expect(invalidRes.body.success).toBe(false);
      expect(invalidRes.body.error.code).toBe('INVALID_TOKEN');

      const expiredToken = jwt.sign(
        { sub: mockUsers[0]?.id || require('crypto').randomUUID(), email: 'alice@example.com' },
        env.jwt.accessSecret,
        { expiresIn: -10 }
      );

      const expiredRes = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${expiredToken}`);

      expect(expiredRes.status).toBe(401);
      expect(expiredRes.body).toEqual({
        success: false,
        error: {
          message: 'Authentication token has expired',
          code: 'INVALID_TOKEN',
        },
      });
    });
  });
});
