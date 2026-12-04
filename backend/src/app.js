import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import { config } from './config.js';
import { correlation } from './middleware.js';
import { apiRouter } from './routes.js';
import { AppError } from './errors.js';

export const app = express();
app.disable('x-powered-by'); app.set('trust proxy', config.production ? 1 : false);
app.use(helmet()); app.use(cors({ origin: config.corsOrigin, credentials: true }));
app.use(correlation); app.use(express.json({ limit: '1mb' })); app.use(cookieParser());
app.use((req, res, next) => {
  const startedAt = Date.now();
  res.on('finish', () => console.info(JSON.stringify({ level: 'info', correlationId: req.correlationId, method: req.method, path: req.path, statusCode: res.statusCode, durationMs: Date.now() - startedAt })));
  next();
});
app.use('/api/v1/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: config.authRateLimitMax, standardHeaders: 'draft-7', legacyHeaders: false }));
app.use('/api/v1', apiRouter);
app.use((_req, _res, next) => next(new AppError(404, 'NOT_FOUND', 'The requested endpoint was not found.')));
app.use((err, req, res, _next) => {
  const status = err instanceof AppError ? err.status : err.status === 413 || err.type === 'entity.too.large' ? 413 : err.name === 'ValidationError' || err.name === 'CastError' || err.status === 400 ? 400 : err.code === 11000 ? 409 : 500;
  const code = err instanceof AppError ? err.code : status === 400 ? 'VALIDATION_ERROR' : status === 409 ? 'CONFLICT' : 'INTERNAL_ERROR';
  const message = err instanceof AppError ? err.message : status === 500 ? 'An unexpected error occurred.' : err.message;
  if (status >= 500) console.error(JSON.stringify({ level: 'error', correlationId: req.correlationId, name: err.name, message: err.message }));
  res.status(status).json({ success: false, message, code, errors: err.errors || [], correlationId: req.correlationId });
});
