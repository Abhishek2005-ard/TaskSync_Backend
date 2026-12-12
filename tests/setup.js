process.env.NODE_ENV = 'test';
process.env.PORT = '5000';
process.env.API_PREFIX = '/api/v1';
process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'test-jwt-access-secret-key';
process.env.JWT_ACCESS_EXPIRES_IN = '15m';
process.env.BCRYPT_SALT_ROUNDS = '4';
process.env.DATABASE_URL =
  process.env.DATABASE_URL || 'postgresql://postgres:password@localhost:5432/teamflow_test?schema=public';

