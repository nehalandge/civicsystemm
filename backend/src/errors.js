export class AppError extends Error {
  constructor(status, code, message, errors = []) { super(message); this.status = status; this.code = code; this.errors = errors; }
}
export const badRequest = (message, errors) => new AppError(400, 'VALIDATION_ERROR', message, errors);
export const unauthorized = () => new AppError(401, 'UNAUTHENTICATED', 'Authentication is required.');
export const forbidden = () => new AppError(403, 'FORBIDDEN', 'You do not have permission to perform this action.');
export const notFound = () => new AppError(404, 'NOT_FOUND', 'The requested resource was not found.');
export const conflict = (message) => new AppError(409, 'CONFLICT', message);
