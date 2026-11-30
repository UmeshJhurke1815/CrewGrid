import { ApiError } from "../utils/ApiError.js";

// Handles requests that do not match any registered route.
export const notFoundHandler = (req, res, next) => {
  next(
    new ApiError(
      404,
      `Route not found: ${req.method} ${req.originalUrl}`,
      { code: "ROUTE_NOT_FOUND" }
    )
  );
};

// Centralized Express error handler. Keep this after all routes.
export const errorHandler = (error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  let statusCode = Number(error.statusCode || error.status) || 500;
  let message = error.message || "Internal server error.";
  let code = error.code || null;
  let details = error.details || null;

  // Mongoose invalid ObjectId / cast errors.
  if (error.name === "CastError") {
    statusCode = 400;
    message = "Invalid value supplied for a resource identifier.";
    code = "INVALID_RESOURCE_ID";
  }

  // Mongoose document validation errors.
  if (error.name === "ValidationError") {
    statusCode = 400;
    message = "Request validation failed.";
    code = "VALIDATION_ERROR";

    details = Object.values(error.errors || {}).map((item) => ({
      field: item.path,
      message: item.message
    }));
  }

  // MongoDB duplicate-key errors.
  if (error.code === 11000) {
    statusCode = 409;
    message = "A record with the supplied unique value already exists.";
    code = "DUPLICATE_RESOURCE";
  }

  // Invalid JSON sent to express.json().
  if (
    error.type === "entity.parse.failed" ||
    (error instanceof SyntaxError && error.status === 400 && "body" in error)
  ) {
    statusCode = 400;
    message = "Request body contains invalid JSON.";
    code = "INVALID_JSON";
  }

  if (statusCode < 400 || statusCode > 599) {
    statusCode = 500;
  }

  // Do not expose internal error messages or stack traces in production.
  if (statusCode >= 500 && process.env.NODE_ENV === "production") {
    message = "Internal server error.";
    details = null;
  }

  if (statusCode >= 500) {
    console.error("API Error:", error);
  }

  const response = {
    success: false,
    message
  };

  if (code) {
    response.code = code;
  }

  if (details) {
    response.details = details;
  }

  return res.status(statusCode).json(response);
};
