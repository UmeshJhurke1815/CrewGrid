import { ApiError } from "../utils/ApiError.js";

// Validate that a route parameter contains a valid MongoDB ObjectId.
export const validateObjectIdParam = (parameterName) => {
  return (req, res, next) => {
    const value = req.params?.[parameterName];

    if (
      !value ||
      typeof value !== "string" ||
      !/^[0-9a-fA-F]{24}$/.test(value)
    ) {
      return next(
        new ApiError(400, `Invalid ${parameterName}.`, {
          code: "INVALID_RESOURCE_ID"
        })
      );
    }

    next();
  };
};

// Validate the login request before it reaches the authentication service.
export const validateLoginBody = (req, res, next) => {
  const body = req.body;

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return next(
      new ApiError(400, "Request body must be a JSON object.", {
        code: "INVALID_REQUEST_BODY"
      })
    );
  }

  const unexpectedFields = Object.keys(body).filter(
    (field) => !["email", "password"].includes(field)
  );

  if (unexpectedFields.length > 0) {
    return next(
      new ApiError(400, "Request contains unsupported fields.", {
        code: "UNSUPPORTED_FIELDS",
        details: unexpectedFields
      })
    );
  }

  if (typeof body.email !== "string" || !body.email.trim()) {
    return next(
      new ApiError(400, "A valid email address is required.", {
        code: "INVALID_EMAIL"
      })
    );
  }

  const email = body.email.trim();
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (email.length > 254 || !emailPattern.test(email)) {
    return next(
      new ApiError(400, "A valid email address is required.", {
        code: "INVALID_EMAIL"
      })
    );
  }

  if (typeof body.password !== "string" || body.password.length === 0) {
    return next(
      new ApiError(400, "Password is required.", {
        code: "INVALID_PASSWORD"
      })
    );
  }

  next();
};