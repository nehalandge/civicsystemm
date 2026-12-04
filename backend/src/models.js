import mongoose from 'mongoose';
import { categories, departments, priorities, roles, statuses, wards } from './constants.js';

const { Schema } = mongoose;
const userSchema = new Schema({
  publicId: { type: String, unique: true, required: true }, name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
  initials: String, email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  passwordHash: { type: String, required: true, select: false }, role: { type: String, enum: roles, default: 'citizen' },
  verified: { type: Boolean, default: true }, active: { type: Boolean, default: true }, departmentScope: { type: String, enum: departments },
  wardPreference: { type: String, enum: wards }, emailNotificationsEnabled: { type: Boolean, default: true },
  failedLoginAttempts: { type: Number, default: 0 }, lockUntil: Date,
}, { timestamps: true });
userSchema.index({ role: 1, departmentScope: 1, active: 1 });

const eventSchema = new Schema({ statusLabel: String, statusCode: { type: String, enum: statuses }, timestamp: { type: Date, default: Date.now }, explanation: String, actorRole: String }, { _id: true });
const noteSchema = new Schema({ authorId: String, authorName: String, authorRole: String, timestamp: { type: Date, default: Date.now }, note: String }, { _id: true });
const attachmentMeta = new Schema({ attachmentId: String, filename: String, sizeBytes: Number, mimeType: String, caption: String, uploadedAt: { type: Date, default: Date.now }, kind: String }, { _id: false });
const caseSchema = new Schema({
  refId: { type: String, unique: true, required: true }, citizenId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  citizenPublicId: String, citizenName: String, category: { type: String, enum: categories, required: true }, ward: { type: String, enum: wards, required: true },
  title: { type: String, required: true, maxlength: 140 }, description: { type: String, required: true, maxlength: 1000 }, address: { type: String, required: true, maxlength: 300 },
  coordinates: { type: String, maxlength: 80 }, locationPrecision: { type: String, enum: ['GPS pin (verified)', 'User-provided landmark'] }, status: { type: String, enum: statuses, default: 'submitted', index: true },
  priority: { type: String, enum: priorities, default: 'Normal — standard queue' }, department: { type: String, enum: departments }, assignedWorkerId: { type: Schema.Types.ObjectId, ref: 'User' }, assignedWorker: String,
  submissionAttachment: attachmentMeta, resolutionAttachment: attachmentMeta, fieldWorkerNote: String,
  duplicateSuggestion: { canonicalRef: String, canonicalSummary: String, canonicalDepartment: String, matchPercent: Number, distanceMeters: Number, decision: { type: String, enum: ['pending', 'linked', 'unrelated'], default: 'pending' }, decidedBy: String, decidedAt: Date },
  statusHistory: [eventSchema], internalNotes: [noteSchema], assignments: [new Schema({ department: String, workerId: String, workerName: String, assignedBy: String, assignedAt: Date }, { _id: false })],
  citizenFeedbackRating: { type: String, enum: ['helpful', 'needs_followup'] }, citizenFeedbackComment: String, idempotencyKey: String, withdrawnReason: String, resolvedAt: Date,
}, { timestamps: true });
caseSchema.index({ citizenId: 1, createdAt: -1 }); caseSchema.index({ status: 1, ward: 1, category: 1 }); caseSchema.index({ department: 1, status: 1 }); caseSchema.index({ assignedWorkerId: 1, status: 1 }); caseSchema.index({ idempotencyKey: 1, citizenId: 1 }, { unique: true, sparse: true });

const attachmentSchema = new Schema({ publicId: { type: String, unique: true }, uploaderId: { type: Schema.Types.ObjectId, ref: 'User', required: true }, caseRef: String, kind: { type: String, enum: ['submission', 'resolution'], required: true }, originalFilename: String, storageKey: String, mimeType: String, sizeBytes: Number, caption: String, status: { type: String, default: 'validated' } }, { timestamps: true });
const auditSchema = new Schema({ eventId: { type: String, unique: true }, action: { type: String, required: true }, actorId: String, actorName: String, actorRoleLabel: String, objectRef: String, changeSummary: String, reason: String, correlationId: String, timestamp: { type: Date, default: Date.now } }, { versionKey: false });
auditSchema.pre('save', function immutable(next) { if (!this.isNew) return next(new Error('Audit events are append-only')); next(); });
auditSchema.pre('findOneAndUpdate', function immutable(next) { next(new Error('Audit events are append-only')); });
const notificationSchema = new Schema({ notifId: String, caseRef: String, recipientEmail: String, templateType: String, outcome: { type: String, enum: ['queued', 'delivered', 'failed'] }, retryCount: { type: Number, default: 0 }, lastError: String, idempotencyKey: { type: String, unique: true }, timestamp: { type: Date, default: Date.now } });
const configSchema = new Schema({ key: { type: String, unique: true, default: 'default' }, triageWindowHours: { type: Number, default: 4 }, resolutionTargetHours: { type: Number, default: 48 }, requireEvidenceByCategory: { type: Schema.Types.Mixed, default: { 'Roads & Potholes': true, 'Stormwater & Drainage': true, Streetlights: false, 'Solid Waste': false } }, allowCitizenWithdrawal: { type: Boolean, default: true }, updatedBy: String }, { timestamps: true });
const idempotencySchema = new Schema({ key: String, userId: String, refId: String, createdAt: { type: Date, default: Date.now, expires: 86400 } });
idempotencySchema.index({ key: 1, userId: 1 }, { unique: true });
const revokedSchema = new Schema({ jti: { type: String, unique: true }, expiresAt: { type: Date, expires: 0 } });
const resetSchema = new Schema({ userId: String, tokenHash: { type: String, unique: true }, expiresAt: { type: Date, expires: 0 }, usedAt: Date });

export const User = mongoose.model('User', userSchema);
export const ComplaintCase = mongoose.model('ComplaintCase', caseSchema);
export const Attachment = mongoose.model('Attachment', attachmentSchema);
export const AuditEvent = mongoose.model('AuditEvent', auditSchema);
export const NotificationEvent = mongoose.model('NotificationEvent', notificationSchema);
export const ServiceConfig = mongoose.model('ServiceConfig', configSchema);
export const IdempotencyRecord = mongoose.model('IdempotencyRecord', idempotencySchema);
export const RevokedToken = mongoose.model('RevokedToken', revokedSchema);
export const PasswordResetToken = mongoose.model('PasswordResetToken', resetSchema);
