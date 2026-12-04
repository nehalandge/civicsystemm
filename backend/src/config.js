import 'dotenv/config';
import path from 'node:path';

const production = process.env.NODE_ENV === 'production';
if (production && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
  throw new Error('JWT_SECRET must be at least 32 characters in production');
}

export const config = Object.freeze({
  env: process.env.NODE_ENV || 'development',
  production,
  port: Number(process.env.PORT || 4000),
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/nagpur_civic',
  jwtSecret: process.env.JWT_SECRET || 'development-only-secret-change-before-deploying',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  corsOrigin: (process.env.CORS_ORIGIN || 'http://localhost:3000').split(',').map((x) => x.trim()),
  uploadDir: path.resolve(process.env.UPLOAD_DIR || './uploads'),
  maxUploadBytes: Number(process.env.MAX_UPLOAD_MB || 5) * 1024 * 1024,
  authRateLimitMax: Number(process.env.AUTH_RATE_LIMIT_MAX || 20),
  allowDemoSwitch: process.env.ALLOW_DEMO_SWITCH === 'true',
});
