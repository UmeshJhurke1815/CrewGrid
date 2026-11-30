import { ApiError } from "../utils/ApiError.js";

const objectIdPattern = /^[0-9a-fA-F]{24}$/;

const fail = (message, code = "INVALID_REQUEST_BODY", details = null) => {
  throw new ApiError(400, message, { code, details });
};

const requireObject = (body) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    fail("Request body must be a JSON object.");
  }
};

const validateAllowedFields = (body, allowedFields) => {
  const unsupportedFields = Object.keys(body).filter(
    (field) => !allowedFields.includes(field)
  );

  if (unsupportedFields.length) {
    fail("Request contains unsupported fields.", "UNSUPPORTED_FIELDS", unsupportedFields);
  }
};

const validateString = (body, field, { required = false, allowEmpty = false } = {}) => {
  const value = body[field];

  if (value === undefined) {
    if (required) fail(`${field} is required.`, "MISSING_REQUIRED_FIELD");
    return;
  }

  if (typeof value !== "string" || (!allowEmpty && !value.trim())) {
    fail(`${field} must be a non-empty string.`, "INVALID_FIELD_TYPE");
  }
};

const validateObjectId = (body, field, { required = false, nullable = false } = {}) => {
  const value = body[field];
  if (value === undefined) {
    if (required) fail(`${field} is required.`, "MISSING_REQUIRED_FIELD");
    return;
  }
  if (value === null && nullable) return;
  if (typeof value !== "string" || !objectIdPattern.test(value)) {
    fail(`${field} must be a valid MongoDB ObjectId.`, "INVALID_RESOURCE_ID");
  }
};

const validateBoolean = (body, field) => {
  if (body[field] !== undefined && typeof body[field] !== "boolean") {
    fail(`${field} must be a boolean.`, "INVALID_FIELD_TYPE");
  }
};

const validateNumber = (body, field, { required = false, min, max } = {}) => {
  const value = body[field];
  if (value === undefined) {
    if (required) fail(`${field} is required.`, "MISSING_REQUIRED_FIELD");
    return;
  }
  if (typeof value !== "number" || !Number.isFinite(value) ||
    (min !== undefined && value < min) || (max !== undefined && value > max)) {
    fail(`${field} has an invalid value.`, "INVALID_FIELD_TYPE");
  }
};

const validateDate = (body, field, { required = false, nullable = false } = {}) => {
  const value = body[field];
  if (value === undefined) {
    if (required) fail(`${field} is required.`, "MISSING_REQUIRED_FIELD");
    return;
  }
  if (value === null && nullable) return;
  if (typeof value !== "string" || Number.isNaN(new Date(value).getTime())) {
    fail(`${field} must be a valid date string.`, "INVALID_DATE");
  }
};

const validateBody = (allowedFields, validator) => (req, res, next) => {
  try {
    requireObject(req.body);
    validateAllowedFields(req.body, allowedFields);
    validator(req.body);
    next();
  } catch (error) {
    next(error);
  }
};

const brandFields = ["brandName", "brandCode", "description", "country", "region", "timezone"];
export const validateBrandCreate = validateBody(brandFields, (body) => {
  validateString(body, "brandName", { required: true });
  validateString(body, "brandCode", { required: true });
  validateString(body, "country", { required: true });
  ["description", "timezone"].forEach((field) => validateString(body, field, { allowEmpty: field === "description" }));
  if (body.region !== undefined && body.region !== null) validateString(body, "region");
});
export const validateBrandUpdate = validateBody(brandFields, (body) => {
  if (!Object.keys(body).length) fail("Request body cannot be empty.");
  ["brandName", "brandCode", "description", "country", "timezone"].forEach((field) => validateString(body, field, { allowEmpty: field === "description" }));
  if (body.region !== undefined && body.region !== null) validateString(body, "region");
});

const processFields = ["processName", "processCode", "description"];
export const validateProcessCreate = validateBody(processFields, (body) => {
  validateString(body, "processName", { required: true });
  validateString(body, "processCode", { required: true });
  validateString(body, "description", { allowEmpty: true });
});
export const validateProcessUpdate = validateBody(processFields, (body) => {
  if (!Object.keys(body).length) fail("Request body cannot be empty.");
  ["processName", "processCode", "description"].forEach((field) => validateString(body, field, { allowEmpty: field === "description" }));
});

const podFields = ["podName", "podCode", "podLeadId", "description"];
export const validatePodCreate = validateBody(podFields, (body) => {
  validateString(body, "podName", { required: true });
  validateString(body, "podCode", { required: true });
  validateObjectId(body, "podLeadId", { required: true });
  validateString(body, "description", { allowEmpty: true });
});
export const validatePodUpdate = validateBody(podFields, (body) => {
  if (!Object.keys(body).length) fail("Request body cannot be empty.");
  ["podName", "podCode", "description"].forEach((field) => validateString(body, field, { allowEmpty: field === "description" }));
  validateObjectId(body, "podLeadId");
});

const employeeFields = ["employeeCode", "fullName", "userId", "podId", "processCapabilities", "maxDailyHours", "maxWeeklyHours", "employmentStatus", "timezone", "joiningDate"];
const validateEmployeeFields = (body, { isCreate }) => {
  validateString(body, "employeeCode", { required: isCreate });
  validateString(body, "fullName", { required: isCreate });
  validateObjectId(body, "userId", { nullable: true });
  validateObjectId(body, "podId", { nullable: true });
  validateNumber(body, "maxDailyHours", { min: 0, max: 24 });
  validateNumber(body, "maxWeeklyHours", { min: 0, max: 168 });
  validateString(body, "timezone");
  validateDate(body, "joiningDate");
  if (body.employmentStatus !== undefined && !["active", "inactive"].includes(body.employmentStatus)) fail("employmentStatus is invalid.", "INVALID_FIELD_TYPE");
  if (body.processCapabilities !== undefined) {
    if (!Array.isArray(body.processCapabilities)) fail("processCapabilities must be an array.", "INVALID_FIELD_TYPE");
    body.processCapabilities.forEach((capability) => {
      if (!capability || typeof capability !== "object" || Array.isArray(capability)) fail("Each process capability must be an object.", "INVALID_FIELD_TYPE");
      validateAllowedFields(capability, ["process", "proficiency"]);
      validateObjectId(capability, "process", { required: true });
      if (capability.proficiency !== undefined && !["basic", "intermediate", "advanced"].includes(capability.proficiency)) fail("proficiency is invalid.", "INVALID_FIELD_TYPE");
    });
  }
};
export const validateEmployeeCreate = validateBody(employeeFields, (body) => validateEmployeeFields(body, { isCreate: true }));
export const validateEmployeeUpdate = validateBody(employeeFields, (body) => {
  if (!Object.keys(body).length) fail("Request body cannot be empty.");
  validateEmployeeFields(body, { isCreate: false });
});

const assignmentFields = ["employeeId", "brandId", "processId", "allocationPercentage", "assignmentType", "effectiveFrom", "effectiveUntil"];
export const validateAssignmentCreate = validateBody(assignmentFields, (body) => {
  ["employeeId", "brandId", "processId"].forEach((field) => validateObjectId(body, field, { required: true }));
  validateNumber(body, "allocationPercentage", { required: true, min: 1, max: 100 });
  validateDate(body, "effectiveFrom", { required: true });
  validateDate(body, "effectiveUntil", { nullable: true });
  if (body.assignmentType !== undefined && !["primary", "backup"].includes(body.assignmentType)) fail("assignmentType is invalid.", "INVALID_FIELD_TYPE");
});
