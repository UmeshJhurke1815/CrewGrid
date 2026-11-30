// A consistent error format for expected API failures.
export class ApiError extends Error {
  constructor(statusCode, message, options = {}) {
    super(message);

    this.name = "ApiError";
    this.statusCode = statusCode;
    this.code = options.code || null;
    this.details = options.details || null;
    this.isOperational = true;

    Error.captureStackTrace?.(this, this.constructor);
  }
}