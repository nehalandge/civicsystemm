import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from './config.js';
import { AuditEvent, RevokedToken, User } from './models.js';
import { AppError, forbidden, unauthorized } from './errors.js';

export function correlation(req, res, next) {
  req.correlationId = (req.get('x-correlation-id') || `corr-${crypto.randomUUID()}`).slice(0, 100);
  res.set('X-Correlation-Id', req.correlationId); next();
}
export function authenticate(req, _res, next) {
  (async () => {
    const token = req.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1] || req.cookies?.civic_token;
    if (!token) throw unauthorized();
    let claims;
    try { claims = jwt.verify(token, config.jwtSecret); } catch { throw unauthorized(); }
    if (!claims.jti || await RevokedToken.exists({ jti: claims.jti })) throw unauthorized();
    const user = await User.findById(claims.sub).lean();
    if (!user || !user.active) throw unauthorized();
    req.user = user; next();
  })().catch(next);
}
export const allowRoles = (...allowed) => (req, _res, next) => allowed.includes(req.user?.role) ? next() : next(forbidden());
export function validateBody(fields) {
  return (req, _res, next) => {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) return next(new AppError(400, 'VALIDATION_ERROR', 'Request body must be a JSON object.'));
    const unknown = Object.keys(req.body).filter((key) => !fields.includes(key));
    if (unknown.length) return next(new AppError(400, 'VALIDATION_ERROR', 'Request contains unsupported fields.', unknown.map((field) => ({ field, message: 'Unknown field' }))));
    next();
  };
}
export async function audit(req, action, objectRef, changeSummary, reason = '') {
  await AuditEvent.create({ eventId: `aud-${crypto.randomUUID()}`, action, actorId: String(req.user?._id || 'anonymous'), actorName: req.user?.name || 'Unauthenticated Client', actorRoleLabel: req.user?.role || 'Guest', objectRef, changeSummary, reason, correlationId: req.correlationId });
}
export const asyncRoute = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
