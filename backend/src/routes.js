import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import { sendEmail } from './integrations/emailClient.js';
import jwt from 'jsonwebtoken';
import { config } from './config.js';
import { categories, categoryDepartment, departments, priorities, roles, statuses, transitions, wards } from './constants.js';
import { AppError, badRequest, conflict, forbidden, notFound, unauthorized } from './errors.js';
import { allowRoles, asyncRoute, audit, authenticate, validateBody } from './middleware.js';
import { Attachment, AuditEvent, ComplaintCase, IdempotencyRecord, NotificationEvent, PasswordResetToken, RevokedToken, ServiceConfig, User } from './models.js';

export const apiRouter = Router();
const ok = (res, data, status = 200, meta) => res.status(status).json({ success: true, data, ...(meta ? { meta } : {}) });
const publicUser = (u) => ({ id: String(u._id), name: u.name, initials: u.initials, email: u.email, role: u.role, verified: u.verified, departmentScope: u.departmentScope, wardPreference: u.wardPreference, emailNotificationsEnabled: u.emailNotificationsEnabled });
const mint = (u) => jwt.sign({ sub: String(u._id), jti: crypto.randomUUID() }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
const setCookie = (res, token) => res.cookie('civic_token', token, { httpOnly: true, secure: config.production, sameSite: 'lax', maxAge: 8 * 60 * 60 * 1000, path: '/' });
const cleanCase = (record, role) => {
  const item = record.toObject ? record.toObject() : { ...record };
  delete item.__v; delete item.citizenId; delete item.idempotencyKey;
  if (['citizen', 'field_worker'].includes(role)) { delete item.internalNotes; delete item.citizenName; }
  if (role === 'field_worker') { delete item.citizenPublicId; delete item.citizenFeedbackComment; }
  item.id = String(item._id); delete item._id;
  return item;
};
const requireString = (value, key, min = 1, max = 1000) => {
  if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max) throw badRequest(`${key} must be between ${min} and ${max} characters.`, [{ field: key, message: 'Invalid length' }]);
  return value.trim();
};
const requireEnum = (value, values, key) => { if (!values.includes(value)) throw badRequest(`${key} is invalid.`, [{ field: key, message: 'Invalid value' }]); return value; };
const findCase = async (refId) => { const c = await ComplaintCase.findOne({ refId }); if (!c) throw notFound(); return c; };
const scopedCase = async (req, refId) => {
  const c = await findCase(refId); const u = req.user;
  if (u.role === 'citizen' && String(c.citizenId) !== String(u._id)) throw notFound();
  if (u.role === 'department_officer' && c.department !== u.departmentScope) throw notFound();
  if (u.role === 'field_worker' && String(c.assignedWorkerId) !== String(u._id)) throw notFound();
  return c;
};
const changeStatus = (c, status, explanation, req) => {
  if (!transitions[c.status]?.includes(status)) throw conflict(`Cannot move a case from ${c.status} to ${status}.`);
  c.status = status; c.statusHistory.unshift({ statusLabel: status.replaceAll('_', ' '), statusCode: status, timestamp: new Date(), explanation, actorRole: req.user.role });
};
async function deliverNotification(event) {
  try {
    const result = await sendEmail({ to: event.recipientEmail, subject: `Update on civic report ${event.caseRef}`, text: `Your civic report ${event.caseRef} has an update: ${event.templateType.replaceAll('_', ' ')}. Sign in to view its status.` });
    if (result.sent) event.outcome = 'delivered';
  } catch (error) { event.outcome = 'failed'; event.lastError = String(error.message || 'Email delivery failed').slice(0, 300); }
  await event.save().catch(() => {});
}
const notify = async (c, type, email) => {
  const idempotencyKey = `${c.refId}:${type}`;
  const existing = await NotificationEvent.findOne({ idempotencyKey }); if (existing) return;
  const event = await NotificationEvent.create({ notifId: `not-${crypto.randomUUID()}`, caseRef: c.refId, recipientEmail: email, templateType: type, outcome: 'queued', idempotencyKey, timestamp: new Date() });
  setImmediate(() => void deliverNotification(event));
};
const upload = multer({ dest: config.uploadDir, limits: { fileSize: config.maxUploadBytes, files: 1 }, fileFilter: (_req, file, cb) => cb(null, ['image/jpeg', 'image/png'].includes(file.mimetype)) });
const withUpload = (req, res, next) => upload.single('file')(req, res, (err) => err ? next(new AppError(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400, err.code === 'LIMIT_FILE_SIZE' ? 'FILE_TOO_LARGE' : 'VALIDATION_ERROR', err.code === 'LIMIT_FILE_SIZE' ? 'Image must be 5 MB or smaller.' : 'Upload must be a single JPG or PNG image.')) : next());

apiRouter.get('/health', asyncRoute(async (_req, res) => ok(res, { status: 'ok', db: (await import('mongoose')).default.connection.readyState === 1 ? 'connected' : 'disconnected', timestamp: new Date().toISOString() })));

apiRouter.post('/auth/register', validateBody(['name', 'email', 'password', 'wardPreference']), asyncRoute(async (req, res) => {
  const name = requireString(req.body.name, 'name', 2, 120); const email = requireString(req.body.email, 'email', 3, 254).toLowerCase(); const password = requireString(req.body.password, 'password', 6, 128);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw badRequest('Enter a valid email address.');
  if (req.body.wardPreference) requireEnum(req.body.wardPreference, wards, 'wardPreference');
  if (await User.exists({ email })) throw conflict('An account with this email is already registered.');
  const initials = name.split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase();
  const user = await User.create({ publicId: `usr-${crypto.randomUUID()}`, name, initials, email, passwordHash: await bcrypt.hash(password, 12), role: 'citizen', verified: true, wardPreference: req.body.wardPreference, emailNotificationsEnabled: true });
  const token = mint(user); setCookie(res, token); await audit(req, 'AUTH_REGISTERED', user.publicId, 'Citizen account registered');
  ok(res, { token, user: publicUser(user) }, 201);
}));
apiRouter.post('/auth/login', validateBody(['email', 'password']), asyncRoute(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase(); const user = await User.findOne({ email }).select('+passwordHash');
  const locked = user?.lockUntil && user.lockUntil > new Date();
  const valid = !locked && user?.active && await bcrypt.compare(String(req.body.password || ''), user?.passwordHash || '$2a$12$invalidhashinvalidhashinvalidhashinvalidhashinvalidhashinvalid');
  if (!valid) {
    if (user && !locked) { user.failedLoginAttempts += 1; if (user.failedLoginAttempts >= 5) user.lockUntil = new Date(Date.now() + 30_000); await user.save(); }
    await audit(req, 'AUTH_FAILED', 'AUTH-SESSION', 'Sign-in attempt rejected'); throw unauthorized();
  }
  user.failedLoginAttempts = 0; user.lockUntil = undefined; await user.save(); const token = mint(user); setCookie(res, token); await audit(req, 'AUTH_LOGIN', user.publicId, 'Authenticated session established');
  ok(res, { token, user: publicUser(user) });
}));
apiRouter.post('/auth/logout', authenticate, asyncRoute(async (req, res) => {
  const token = req.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1] || req.cookies?.civic_token; const claims = jwt.decode(token);
  await RevokedToken.updateOne({ jti: claims.jti }, { $setOnInsert: { jti: claims.jti, expiresAt: new Date(claims.exp * 1000) } }, { upsert: true }); res.clearCookie('civic_token', { path: '/' }); ok(res, { message: 'Signed out.' });
}));
apiRouter.get('/auth/me', authenticate, asyncRoute(async (req, res) => ok(res, { user: publicUser(req.user) })));
apiRouter.post('/auth/forgot-password', validateBody(['email']), asyncRoute(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase(); const user = await User.findOne({ email, active: true }).select('_id email');
  if (user) {
    const rawToken = crypto.randomBytes(32).toString('base64url'); const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    await PasswordResetToken.deleteMany({ userId: user._id, usedAt: null }); await PasswordResetToken.create({ userId: user._id, tokenHash, expiresAt: new Date(Date.now() + 30 * 60 * 1000) });
    const resetUrl = `${config.corsOrigin[0]}/reset-password?token=${encodeURIComponent(rawToken)}`;
    const delivery = await sendEmail({ to: email, subject: 'Reset your Nagpur Civic account password', text: `Use this link within 30 minutes to reset your password: ${resetUrl}` }).catch((err) => { console.error(JSON.stringify({ level: 'error', event: 'password_reset_email_failed', correlationId: req.correlationId, name: err.name })); return { sent: false }; });
    if (!delivery.sent) console.warn(JSON.stringify({ level: 'warn', event: 'password_reset_email_not_sent', correlationId: req.correlationId }));
  }
  ok(res, { message: 'If an account matches that address, password reset instructions will be sent.' });
}));
apiRouter.post('/auth/reset-password', validateBody(['token', 'newPassword']), asyncRoute(async (req, res) => {
  const tokenHash = crypto.createHash('sha256').update(String(req.body.token)).digest('hex'); const reset = await PasswordResetToken.findOne({ tokenHash, usedAt: null, expiresAt: { $gt: new Date() } });
  if (!reset) throw badRequest('This password reset link is invalid or expired.'); const user = await User.findById(reset.userId).select('+passwordHash');
  user.passwordHash = await bcrypt.hash(requireString(req.body.newPassword, 'newPassword', 8, 128), 12); await user.save(); reset.usedAt = new Date(); await reset.save(); ok(res, { message: 'Password updated.' });
}));
apiRouter.post('/auth/demo-switch', validateBody(['role']), asyncRoute(async (req, res) => {
  if (config.production || config.env !== 'development' || !config.allowDemoSwitch) throw notFound();
  const role = requireEnum(req.body.role, roles, 'role'); const user = await User.findOne({ role, active: true }); if (!user) throw notFound();
  const token = mint(user); setCookie(res, token); await audit(req, 'AUTH_LOGIN', user.publicId, `Development demo persona switched to ${role}`); ok(res, { token, user: publicUser(user) });
}));
apiRouter.post('/auth/staff', authenticate, allowRoles('admin'), validateBody(['name', 'email', 'password', 'role', 'departmentScope']), asyncRoute(async (req, res) => {
  const role = requireEnum(req.body.role, roles.filter((x) => x !== 'citizen'), 'role'); const email = requireString(req.body.email, 'email', 3, 254).toLowerCase();
  if (await User.exists({ email })) throw conflict('An account with this email is already registered.');
  if (['department_officer', 'field_worker'].includes(role)) requireEnum(req.body.departmentScope, departments, 'departmentScope');
  const name = requireString(req.body.name, 'name', 2, 120); const user = await User.create({ publicId: `usr-${crypto.randomUUID()}`, name, initials: name.split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase(), email, passwordHash: await bcrypt.hash(requireString(req.body.password, 'password', 8, 128), 12), role, departmentScope: req.body.departmentScope, verified: true });
  await audit(req, 'STAFF_PROVISIONED', user.publicId, `Provisioned ${role}`); ok(res, { user: publicUser(user) }, 201);
}));
apiRouter.patch('/auth/users/:id/role', authenticate, allowRoles('admin'), validateBody(['role', 'departmentScope', 'active']), asyncRoute(async (req, res) => {
  const user = await User.findById(req.params.id); if (!user) throw notFound(); if (req.body.role) user.role = requireEnum(req.body.role, roles, 'role');
  if (req.body.departmentScope !== undefined) user.departmentScope = req.body.departmentScope ? requireEnum(req.body.departmentScope, departments, 'departmentScope') : undefined;
  if (req.body.active !== undefined) user.active = Boolean(req.body.active); await user.save(); await audit(req, 'ROLE_CHANGED', user.publicId, `Updated user role/scope/active state`); ok(res, { user: publicUser(user) });
}));

apiRouter.patch('/users/me', authenticate, allowRoles('citizen'), validateBody(['name', 'wardPreference', 'emailNotificationsEnabled']), asyncRoute(async (req, res) => {
  const u = await User.findById(req.user._id); if (req.body.name !== undefined) u.name = requireString(req.body.name, 'name', 2, 120); if (req.body.wardPreference !== undefined) u.wardPreference = requireEnum(req.body.wardPreference, wards, 'wardPreference'); if (req.body.emailNotificationsEnabled !== undefined) { if (typeof req.body.emailNotificationsEnabled !== 'boolean') throw badRequest('emailNotificationsEnabled must be a boolean.'); u.emailNotificationsEnabled = req.body.emailNotificationsEnabled; } await u.save(); await audit(req, 'PROFILE_UPDATED', u.publicId, 'Profile preferences updated'); ok(res, { user: publicUser(u) });
}));
apiRouter.get('/users/field-workers', authenticate, allowRoles('admin', 'department_officer', 'operations_lead'), asyncRoute(async (req, res) => {
  const filter = { role: 'field_worker', active: true }; if (req.user.role === 'department_officer') filter.departmentScope = req.user.departmentScope;
  ok(res, await User.find(filter).select('publicId name departmentScope').lean());
}));

apiRouter.post('/attachments', authenticate, withUpload, asyncRoute(async (req, res) => {
  if (!req.file) throw badRequest('A JPG or PNG image is required.');
  const kind = requireEnum(req.body.kind, ['submission', 'resolution'], 'kind');
  if ((kind === 'submission' && req.user.role !== 'citizen') || (kind === 'resolution' && req.user.role !== 'field_worker')) { await fs.unlink(req.file.path).catch(() => {}); throw forbidden(); }
  const handle = await fs.open(req.file.path, 'r'); const magic = Buffer.alloc(8); await handle.read(magic, 0, 8, 0); await handle.close();
  const valid = (req.file.mimetype === 'image/jpeg' && magic[0] === 0xff && magic[1] === 0xd8 && magic[2] === 0xff) || (req.file.mimetype === 'image/png' && magic.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])));
  if (!valid) { await fs.unlink(req.file.path).catch(() => {}); throw badRequest('The uploaded file contents do not match a supported image type.'); }
  const a = await Attachment.create({ publicId: `att-${crypto.randomUUID()}`, uploaderId: req.user._id, kind, originalFilename: path.basename(req.file.originalname).slice(0, 180), storageKey: path.basename(req.file.path), mimeType: req.file.mimetype, sizeBytes: req.file.size, caption: String(req.body.caption || '').slice(0, 300), status: 'validated' });
  ok(res, { id: a.publicId, filename: a.originalFilename, sizeBytes: a.sizeBytes, kind: a.kind, caption: a.caption }, 201);
}));
apiRouter.get('/attachments/:id/file', authenticate, asyncRoute(async (req, res) => {
  const a = await Attachment.findOne({ publicId: req.params.id, status: 'validated' }); if (!a) throw notFound();
  const c = await ComplaintCase.findOne({ $or: [{ 'submissionAttachment.attachmentId': a.publicId }, { 'resolutionAttachment.attachmentId': a.publicId }] }); if (!c) throw notFound();
  const u = req.user; const authorized = (u.role === 'citizen' && String(c.citizenId) === String(u._id)) || (u.role === 'field_worker' && String(c.assignedWorkerId) === String(u._id)) || (u.role === 'department_officer' && c.department === u.departmentScope) || ['admin', 'operations_lead', 'auditor'].includes(u.role);
  if (!authorized) throw notFound();
  res.set({ 'Content-Type': a.mimeType, 'Content-Disposition': 'inline', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store' }); res.sendFile(a.storageKey, { root: config.uploadDir });
}));

apiRouter.post('/cases', authenticate, validateBody(['category', 'ward', 'title', 'description', 'address', 'coordinates', 'locationPrecision', 'attachmentId', 'idempotencyKey']), asyncRoute(async (req, res) => {
  const key = String(req.get('idempotency-key') || req.body.idempotencyKey || '').trim(); if (key.length < 4 || key.length > 128) throw badRequest('An Idempotency-Key of 4–128 characters is required.');
  const prior = await IdempotencyRecord.findOne({ key, userId: String(req.user._id) }); if (prior) { const c = await findCase(prior.refId); return ok(res, cleanCase(c, req.user.role)); }
  const category = requireEnum(req.body.category, categories, 'category'); const ward = requireEnum(req.body.ward, wards, 'ward');
  const title = requireString(req.body.title, 'title', 3, 140); const description = requireString(req.body.description, 'description', 5, 1000); const address = requireString(req.body.address, 'address', 3, 300);
  if (req.body.locationPrecision) requireEnum(req.body.locationPrecision, ['GPS pin (verified)', 'User-provided landmark'], 'locationPrecision');
  const refId = `NGP-${crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 4)}-${crypto.randomInt(1000, 10000)}`;
  const candidate = await ComplaintCase.findOne({ category, ward, status: { $nin: ['resolved', 'rejected', 'withdrawn'] } }).sort({ createdAt: -1 });
  let submissionAttachment;
  if (req.body.attachmentId) { const a = await Attachment.findOne({ publicId: req.body.attachmentId, uploaderId: req.user._id, kind: 'submission', status: 'validated' }); if (!a) throw badRequest('The submission attachment is not available to this account.'); submissionAttachment = { attachmentId: a.publicId, filename: a.originalFilename, sizeBytes: a.sizeBytes, mimeType: a.mimeType, caption: a.caption, kind: a.kind, uploadedAt: a.createdAt }; }
  const c = await ComplaintCase.create({ refId, citizenId: req.user._id, citizenPublicId: req.user.publicId, citizenName: req.user.name, category, ward, title, description, address, coordinates: req.body.coordinates, locationPrecision: req.body.locationPrecision, status: 'submitted', idempotencyKey: key, submissionAttachment, duplicateSuggestion: candidate ? { canonicalRef: candidate.refId, canonicalSummary: candidate.title, canonicalDepartment: candidate.department || categoryDepartment[candidate.category], matchPercent: 0, distanceMeters: null, decision: 'pending' } : undefined, statusHistory: [{ statusLabel: 'Submitted', statusCode: 'submitted', explanation: 'Report received and queued for municipal triage.', actorRole: 'System' }] });
  await IdempotencyRecord.create({ key, userId: String(req.user._id), refId }); await audit(req, 'CASE_CREATED', refId, 'Complaint submitted'); await notify(c, 'submission_confirmation', req.user.email); ok(res, cleanCase(c, req.user.role), 201);
}));
apiRouter.get('/cases', authenticate, asyncRoute(async (req, res) => {
  const filter = {};
  if (req.user.role === 'citizen') filter.citizenId = req.user._id;
  else if (req.user.role === 'department_officer') filter.department = req.user.departmentScope;
  else if (req.user.role === 'field_worker') filter.assignedWorkerId = req.user._id;
  else if (!['admin', 'operations_lead', 'auditor'].includes(req.user.role)) throw forbidden();
  if (req.query.status) filter.status = requireEnum(req.query.status, statuses, 'status'); if (req.query.category) filter.category = requireEnum(req.query.category, categories, 'category'); if (req.query.ward) filter.ward = requireEnum(req.query.ward, wards, 'ward');
  if (req.query.q) { const q = String(req.query.q).slice(0, 100); filter.$or = [{ refId: new RegExp(escapeRegex(q), 'i') }, { title: new RegExp(escapeRegex(q), 'i') }, { address: new RegExp(escapeRegex(q), 'i') }]; }
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1); const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20)); const [items, total] = await Promise.all([ComplaintCase.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit), ComplaintCase.countDocuments(filter)]);
  ok(res, items.map((c) => cleanCase(c, req.user.role)), 200, { page, limit, total, pages: Math.ceil(total / limit) });
}));
apiRouter.get('/cases/:refId', authenticate, asyncRoute(async (req, res) => ok(res, cleanCase(await scopedCase(req, req.params.refId), req.user.role))));

apiRouter.post('/cases/:refId/clarification', authenticate, allowRoles('citizen'), validateBody(['clarificationText']), asyncRoute(async (req, res) => {
  const c = await scopedCase(req, req.params.refId); if (c.status !== 'info_requested') throw conflict('Clarification is only accepted when information was requested.'); const text = requireString(req.body.clarificationText, 'clarificationText', 3, 1000); c.internalNotes.push({ authorId: String(req.user._id), authorName: req.user.name, authorRole: 'citizen clarification', note: text }); changeStatus(c, 'under_triage', 'Thank you for providing more information. Your report is back in the review queue.', req); await c.save(); await audit(req, 'INFO_PROVIDED', c.refId, 'Citizen clarification received'); ok(res, cleanCase(c, req.user.role));
}));
apiRouter.post('/cases/:refId/withdraw', authenticate, allowRoles('citizen'), validateBody(['reason']), asyncRoute(async (req, res) => {
  const c = await scopedCase(req, req.params.refId); const policy = await ServiceConfig.findOne({ key: 'default' }); if (policy?.allowCitizenWithdrawal === false) throw new AppError(422, 'UNPROCESSABLE_ENTITY', 'Report withdrawal is currently disabled.'); c.withdrawnReason = requireString(req.body.reason, 'reason', 3, 500); changeStatus(c, 'withdrawn', c.withdrawnReason, req); await c.save(); await audit(req, 'CASE_WITHDRAWN', c.refId, 'Citizen withdrew report', c.withdrawnReason); ok(res, cleanCase(c, req.user.role));
}));
apiRouter.post('/cases/:refId/feedback', authenticate, allowRoles('citizen'), validateBody(['rating', 'comment']), asyncRoute(async (req, res) => {
  const c = await scopedCase(req, req.params.refId); if (c.status !== 'resolved') throw conflict('Feedback is available after resolution.'); c.citizenFeedbackRating = requireEnum(req.body.rating, ['helpful', 'needs_followup'], 'rating'); if (req.body.comment !== undefined) c.citizenFeedbackComment = requireString(req.body.comment, 'comment', 0, 1000); await c.save(); ok(res, cleanCase(c, req.user.role));
}));

apiRouter.post('/cases/:refId/assign-department', authenticate, allowRoles('admin', 'operations_lead'), validateBody(['department', 'priority', 'internalNote', 'citizenUpdate']), asyncRoute(async (req, res) => {
  const c = await findCase(req.params.refId); const department = requireEnum(req.body.department, departments, 'department'); const priority = requireEnum(req.body.priority, priorities, 'priority'); c.department = department; c.priority = priority; if (req.body.internalNote) c.internalNotes.push({ authorId: String(req.user._id), authorName: req.user.name, authorRole: req.user.role, note: requireString(req.body.internalNote, 'internalNote', 1, 1000) });
  const explanation = String(req.body.citizenUpdate || `Assigned to ${department}.`).trim(); changeStatus(c, 'assigned', explanation, req); c.assignments.push({ department, assignedBy: String(req.user._id), assignedAt: new Date() }); await c.save(); await audit(req, 'CASE_ASSIGNED', c.refId, `Assigned to ${department}`); await notify(c, 'case_assigned_department', (await User.findById(c.citizenId).select('email')).email); ok(res, cleanCase(c, req.user.role));
}));
for (const [action, status, auditAction] of [['request-info', 'info_requested', 'INFO_REQUESTED'], ['reject', 'rejected', 'CASE_REJECTED']]) {
  apiRouter.post(`/cases/:refId/${action}`, authenticate, allowRoles('admin', 'operations_lead'), validateBody(['citizenUpdate', 'internalNote']), asyncRoute(async (req, res) => {
    const c = await findCase(req.params.refId); const msg = requireString(req.body.citizenUpdate, 'citizenUpdate', 3, 1000); if (req.body.internalNote) c.internalNotes.push({ authorId: String(req.user._id), authorName: req.user.name, authorRole: req.user.role, note: requireString(req.body.internalNote, 'internalNote', 1, 1000) }); changeStatus(c, status, msg, req); await c.save(); await audit(req, auditAction, c.refId, msg); const owner = await User.findById(c.citizenId).select('email'); await notify(c, action.replace('-', '_'), owner.email); ok(res, cleanCase(c, req.user.role));
  }));
}
apiRouter.post('/cases/:refId/notes', authenticate, allowRoles('admin', 'department_officer', 'operations_lead'), validateBody(['note']), asyncRoute(async (req, res) => { const c = await scopedCase(req, req.params.refId); c.internalNotes.push({ authorId: String(req.user._id), authorName: req.user.name, authorRole: req.user.role, note: requireString(req.body.note, 'note', 1, 2000) }); await c.save(); ok(res, { internalNotes: c.internalNotes }); }));
apiRouter.post('/cases/:refId/duplicate-decision', authenticate, allowRoles('admin', 'operations_lead'), validateBody(['outcome']), asyncRoute(async (req, res) => { const c = await findCase(req.params.refId); if (!c.duplicateSuggestion) throw conflict('This case has no duplicate suggestion.'); const outcome = requireEnum(req.body.outcome, ['linked', 'unrelated'], 'outcome'); c.duplicateSuggestion.decision = outcome; c.duplicateSuggestion.decidedBy = String(req.user._id); c.duplicateSuggestion.decidedAt = new Date(); if (outcome === 'linked') c.statusHistory.unshift({ statusLabel: 'Linked report', statusCode: c.status, timestamp: new Date(), explanation: `Reviewed as a related report to ${c.duplicateSuggestion.canonicalRef}.`, actorRole: req.user.role }); await c.save(); await audit(req, outcome === 'linked' ? 'DUPLICATE_LINKED' : 'DUPLICATE_DISMISSED', c.refId, `Duplicate marked ${outcome}`); ok(res, cleanCase(c, req.user.role)); }));
apiRouter.post('/cases/:refId/reopen', authenticate, allowRoles('admin', 'operations_lead'), validateBody(['reason']), asyncRoute(async (req, res) => { const c = await findCase(req.params.refId); const reason = requireString(req.body.reason, 'reason', 3, 500); changeStatus(c, 'under_triage', reason, req); await c.save(); await audit(req, 'CASE_REOPENED', c.refId, 'Resolved case reopened', reason); ok(res, cleanCase(c, req.user.role)); }));
apiRouter.post('/cases/:refId/assign-worker', authenticate, allowRoles('admin', 'department_officer'), validateBody(['workerId']), asyncRoute(async (req, res) => { const c = await scopedCase(req, req.params.refId); const worker = await User.findById(req.body.workerId); if (!worker || worker.role !== 'field_worker' || !worker.active || worker.departmentScope !== c.department || (req.user.role === 'department_officer' && c.department !== req.user.departmentScope)) throw forbidden(); c.assignedWorkerId = worker._id; c.assignedWorker = worker.name; c.assignments.push({ department: c.department, workerId: String(worker._id), workerName: worker.name, assignedBy: String(req.user._id), assignedAt: new Date() }); await c.save(); await audit(req, 'WORKER_ASSIGNED', c.refId, `Assigned field worker ${worker.publicId}`); ok(res, cleanCase(c, req.user.role)); }));
apiRouter.post('/cases/:refId/start-work', authenticate, allowRoles('field_worker'), asyncRoute(async (req, res) => { const c = await scopedCase(req, req.params.refId); changeStatus(c, 'in_progress', 'Field work has started.', req); await c.save(); await audit(req, 'CASE_STATUS_CHANGED', c.refId, 'Field work started'); ok(res, cleanCase(c, req.user.role)); }));
apiRouter.post('/cases/:refId/field-evidence', authenticate, allowRoles('field_worker'), validateBody(['workerNote', 'attachmentId']), asyncRoute(async (req, res) => { const c = await scopedCase(req, req.params.refId); const note = requireString(req.body.workerNote, 'workerNote', 3, 1000); const a = await Attachment.findOne({ publicId: req.body.attachmentId, uploaderId: req.user._id, kind: 'resolution', status: 'validated' }); if (!a) throw badRequest('A valid resolution photo is required.'); c.fieldWorkerNote = note; c.resolutionAttachment = { attachmentId: a.publicId, filename: a.originalFilename, sizeBytes: a.sizeBytes, mimeType: a.mimeType, caption: a.caption, kind: a.kind, uploadedAt: a.createdAt }; changeStatus(c, 'pending_verification', note, req); await c.save(); await audit(req, 'EVIDENCE_UPLOADED', c.refId, 'Resolution evidence submitted'); ok(res, cleanCase(c, req.user.role)); }));
apiRouter.post('/cases/:refId/verify', authenticate, allowRoles('admin', 'department_officer'), validateBody(['outcome', 'closureNote']), asyncRoute(async (req, res) => { const c = await scopedCase(req, req.params.refId); const outcome = requireEnum(req.body.outcome, ['resolved', 'returned'], 'outcome'); const note = requireString(req.body.closureNote, 'closureNote', 3, 1000); const cfg = await ServiceConfig.findOne({ key: 'default' }); if (outcome === 'resolved' && cfg?.requireEvidenceByCategory?.[c.category] && !c.resolutionAttachment) throw new AppError(422, 'UNPROCESSABLE_ENTITY', 'A resolution photograph is required for this category.'); if (req.user.role === 'department_officer' && req.user.departmentScope !== c.department) throw forbidden(); changeStatus(c, outcome === 'resolved' ? 'resolved' : 'in_progress', note, req); if (outcome === 'resolved') c.resolvedAt = new Date(); await c.save(); await audit(req, outcome === 'resolved' ? 'CASE_RESOLVED' : 'CASE_VERIFICATION_RETURNED', c.refId, note); if (outcome === 'resolved') await notify(c, 'case_resolved', (await User.findById(c.citizenId).select('email')).email); ok(res, cleanCase(c, req.user.role)); }));

apiRouter.get('/config', authenticate, asyncRoute(async (_req, res) => { let cfg = await ServiceConfig.findOne({ key: 'default' }); if (!cfg) cfg = await ServiceConfig.create({ key: 'default' }); ok(res, cfg); }));
apiRouter.patch('/config', authenticate, allowRoles('admin', 'operations_lead'), validateBody(['triageWindowHours', 'resolutionTargetHours', 'requireEvidenceByCategory', 'allowCitizenWithdrawal']), asyncRoute(async (req, res) => {
  const patch = { ...req.body };
  for (const [key, max] of [['triageWindowHours', 168], ['resolutionTargetHours', 8760]]) if (patch[key] !== undefined && (!Number.isInteger(patch[key]) || patch[key] < 1 || patch[key] > max)) throw badRequest(`${key} must be a whole number from 1 to ${max}.`);
  if (patch.allowCitizenWithdrawal !== undefined && typeof patch.allowCitizenWithdrawal !== 'boolean') throw badRequest('allowCitizenWithdrawal must be a boolean.');
  if (patch.requireEvidenceByCategory !== undefined) {
    const evidence = patch.requireEvidenceByCategory;
    if (!evidence || typeof evidence !== 'object' || Array.isArray(evidence) || Object.keys(evidence).some((key) => !categories.includes(key)) || categories.some((key) => typeof evidence[key] !== 'boolean')) throw badRequest('requireEvidenceByCategory must contain a boolean for every issue category.');
  }
  const cfg = await ServiceConfig.findOneAndUpdate({ key: 'default' }, { $set: { ...patch, updatedBy: String(req.user._id) }, $setOnInsert: { key: 'default' } }, { new: true, upsert: true, runValidators: true }); await audit(req, 'CONFIG_UPDATED', 'default', 'Service configuration updated'); ok(res, cfg);
}));
apiRouter.get('/audit-events', authenticate, allowRoles('auditor', 'admin', 'operations_lead', 'department_officer'), asyncRoute(async (req, res) => {
  const filter = {}; if (req.query.action) filter.action = String(req.query.action).slice(0, 80);
  if (req.query.q) { const q = String(req.query.q).slice(0, 100); filter.$or = ['objectRef', 'changeSummary', 'actorName'].map((field) => ({ [field]: new RegExp(escapeRegex(q), 'i') })); }
  if (req.user.role === 'department_officer') { const refs = await ComplaintCase.find({ department: req.user.departmentScope }).distinct('refId'); filter.objectRef = { $in: refs }; }
  const page = Math.max(1, Number(req.query.page) || 1); const limit = Math.min(100, Number(req.query.limit) || 25); const [events, total] = await Promise.all([AuditEvent.find(filter).sort({ timestamp: -1 }).skip((page - 1) * limit).limit(limit).lean(), AuditEvent.countDocuments(filter)]); ok(res, events, 200, { page, limit, total });
}));
apiRouter.get('/notifications', authenticate, allowRoles('admin', 'operations_lead'), asyncRoute(async (_req, res) => ok(res, await NotificationEvent.find().sort({ timestamp: -1 }).limit(100).lean())));
apiRouter.post('/notifications/:id/retry', authenticate, allowRoles('admin', 'operations_lead'), asyncRoute(async (req, res) => {
  const n = await NotificationEvent.findById(req.params.id); if (!n) throw notFound(); n.retryCount += 1; n.outcome = 'queued'; n.lastError = undefined; n.timestamp = new Date(); await n.save();
  await deliverNotification(n); await audit(req, 'NOTIFICATION_RETRIED', n.caseRef, 'Notification delivery retried'); ok(res, n);
}));
apiRouter.get('/operations/metrics', authenticate, allowRoles('operations_lead', 'admin', 'department_officer'), asyncRoute(async (req, res) => { const match = req.user.role === 'department_officer' ? { department: req.user.departmentScope } : {}; const cases = await ComplaintCase.find(match).select('status department category createdAt resolvedAt').lean(); const byStatus = Object.fromEntries(statuses.map(s => [s, cases.filter(c => c.status === s).length])); ok(res, { total: cases.length, byStatus, byDepartment: Object.fromEntries(departments.map(d => [d, cases.filter(c => c.department === d).length])), generatedAt: new Date().toISOString() }); }));
apiRouter.get('/operations/export', authenticate, allowRoles('operations_lead', 'admin'), asyncRoute(async (req, res) => { const cases = await ComplaintCase.find().select('refId status category ward department priority createdAt resolvedAt').lean(); await audit(req, 'REPORT_EXPORTED', 'PILOT', 'PII-free aggregate case report exported'); const quote = x => `"${String(x ?? '').replaceAll('"', '""')}"`; res.type('text/csv').set('Content-Disposition', 'attachment; filename="civic-operations.csv"').send(['refId,status,category,ward,department,priority,createdAt,resolvedAt', ...cases.map(c => [c.refId,c.status,c.category,c.ward,c.department,c.priority,c.createdAt?.toISOString(),c.resolvedAt?.toISOString()].map(quote).join(','))].join('\r\n')); }));

function escapeRegex(value) { return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
