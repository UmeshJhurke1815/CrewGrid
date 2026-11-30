import { ApiError } from "../utils/ApiError.js";

const id = /^[0-9a-fA-F]{24}$/;
const fail = (message, code = "INVALID_REQUEST_BODY", details = null) => {
  throw new ApiError(400, message, { code, details });
};
const bodyValidator = (fields, validate) => (req, res, next) => {
  try {
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) fail("Request body must be a JSON object.");
    const extra = Object.keys(req.body).filter((key) => !fields.includes(key));
    if (extra.length) fail("Request contains unsupported fields.", "UNSUPPORTED_FIELDS", extra);
    validate(req.body);
    next();
  } catch (error) { next(error); }
};
const objectId = (body, field, required = false, nullable = false) => {
  const value = body[field];
  if (value === undefined) { if (required) fail(`${field} is required.`, "MISSING_REQUIRED_FIELD"); return; }
  if (value === null && nullable) return;
  if (typeof value !== "string" || !id.test(value)) fail(`${field} must be a valid MongoDB ObjectId.`, "INVALID_RESOURCE_ID");
};
const string = (body, field, required = false) => {
  const value = body[field];
  if (value === undefined) { if (required) fail(`${field} is required.`, "MISSING_REQUIRED_FIELD"); return; }
  if (typeof value !== "string" || !value.trim()) fail(`${field} must be a non-empty string.`, "INVALID_FIELD_TYPE");
};
const date = (body, field, required = false) => {
  if (body[field] === undefined) { if (required) fail(`${field} is required.`, "MISSING_REQUIRED_FIELD"); return; }
  if (typeof body[field] !== "string" || Number.isNaN(new Date(body[field]).getTime())) fail(`${field} must be a valid date string.`, "INVALID_DATE");
};
const time = (body, field, required = false) => {
  if (body[field] === undefined) { if (required) fail(`${field} is required.`, "MISSING_REQUIRED_FIELD"); return; }
  if (typeof body[field] !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(body[field])) fail(`${field} must be a valid HH:mm time.`, "INVALID_FIELD_TYPE");
};

export const validateRosterCreate = bodyValidator(["rosterName", "month", "year"], (body) => {
  string(body, "rosterName", true);
  ["month", "year"].forEach((field) => {
    if (typeof body[field] !== "number" || !Number.isInteger(body[field])) fail(`${field} must be an integer.`, "INVALID_FIELD_TYPE");
  });
  if (body.month < 1 || body.month > 12 || body.year < 2000) fail("Roster month or year is invalid.", "INVALID_ROSTER_PERIOD");
});
export const validateRosterUpdate = bodyValidator(["rosterName"], (body) => {
  if (!Object.keys(body).length) fail("Request body cannot be empty.");
  string(body, "rosterName", true);
});

const entryFields = ["rosterId", "employeeId", "brandId", "processId", "assignmentId", "workDate", "shiftName", "startTime", "endTime", "allocationType", "notes"];
const validateEntryValues = (body, creating) => {
  ["rosterId", "employeeId", "brandId", "processId"].forEach((field) => objectId(body, field, creating));
  objectId(body, "assignmentId", false, true);
  date(body, "workDate", creating); string(body, "shiftName", creating);
  time(body, "startTime", creating); time(body, "endTime", creating);
  if (body.allocationType !== undefined && !["primary", "replacement", "temporary"].includes(body.allocationType)) fail("allocationType is invalid.", "INVALID_FIELD_TYPE");
  if (body.notes !== undefined && typeof body.notes !== "string") fail("notes must be a string.", "INVALID_FIELD_TYPE");
};
export const validateRosterEntryCreate = bodyValidator(entryFields, (body) => validateEntryValues(body, true));
export const validateRosterEntryUpdate = bodyValidator(entryFields.filter((field) => field !== "rosterId"), (body) => {
  if (!Object.keys(body).length) fail("Request body cannot be empty.");
  validateEntryValues(body, false);
});
