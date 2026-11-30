import * as operatingRules from "../services/operatingRuleService.js";
import * as holidays from "../services/publicHolidayService.js";
import { getAllRosterConflicts, getRosterConflictById, getConflictsByRoster } from "../services/rosterConflictService.js";
import { Employee, Pod } from "../models/index.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";

const idOf = (value) => String(value?._id || value);
const assertBodyFields = (body, fields) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new ApiError(400, "Request body must be a JSON object.");
  const unsupported = Object.keys(body).filter((field) => !fields.includes(field));
  if (unsupported.length) throw new ApiError(400, `Unsupported fields: ${unsupported.join(", ")}.`);
  if (!Object.keys(body).length) throw new ApiError(400, "Request body cannot be empty.");
};
const ruleFields = ["brandId", "processId", "operatingDays", "operatesOnPublicHolidays", "shifts", "staffingRequirements"];
const holidayFields = ["holidayName", "holidayDate", "country", "region"];
const mapError = (error) => {
  if (error instanceof ApiError) throw error;
  const message = error.message || "Request could not be completed.";
  if (/not found|does not exist/i.test(message)) throw new ApiError(404, message);
  if (/already exists|duplicate/i.test(message)) throw new ApiError(409, message);
  if (/invalid|required|cannot|must|before|does not match|unknown/i.test(message)) throw new ApiError(400, message);
  throw error;
};
const respond = (res, data, status = 200, message) => res.status(status).json({ success: true, ...(message ? { message } : {}), data });
const assertConflictAccess = async (user, conflict) => {
  if (user.role === "admin") return;
  if (!conflict.employeeId) throw new ApiError(403, "Pod leads may access only employee conflicts in their own pod.");
  const [lead, employee] = await Promise.all([Employee.findOne({ userId: user._id }), Employee.findById(conflict.employeeId)]);
  if (!lead || !employee) throw new ApiError(403, "No authorized employee profile was found.");
  const pod = await Pod.findOne({ _id: employee.podId, podLeadId: lead._id, isActive: true });
  if (!pod) throw new ApiError(403, "Pod leads may access only their own pod's conflicts.");
};

export const createRuleController = asyncHandler(async (req, res) => { try { assertBodyFields(req.body, ruleFields); respond(res, await operatingRules.createOperatingRule(req.body), 201, "Operating rule created successfully."); } catch (error) { mapError(error); } });
export const listRulesController = asyncHandler(async (req, res) => { const data = await operatingRules.getAllOperatingRules(); res.json({ success: true, count: data.length, data }); });
export const getRuleController = asyncHandler(async (req, res) => { try { respond(res, await operatingRules.getOperatingRuleById(req.params.ruleId)); } catch (error) { mapError(error); } });
export const updateRuleController = asyncHandler(async (req, res) => { try { assertBodyFields(req.body, ruleFields); respond(res, await operatingRules.updateOperatingRule(req.params.ruleId, req.body), 200, "Operating rule updated successfully."); } catch (error) { mapError(error); } });
export const deactivateRuleController = asyncHandler(async (req, res) => { try { respond(res, await operatingRules.deactivateOperatingRule(req.params.ruleId), 200, "Operating rule deactivated successfully."); } catch (error) { mapError(error); } });
export const createHolidayController = asyncHandler(async (req, res) => { try { assertBodyFields(req.body, holidayFields); respond(res, await holidays.createPublicHoliday(req.body), 201, "Public holiday created successfully."); } catch (error) { mapError(error); } });
export const listHolidaysController = asyncHandler(async (req, res) => { try { const data = req.query.startDate ? await holidays.getHolidaysByDateRange(req.query.startDate, req.query.endDate, req.query.country, req.query.region) : req.query.country ? await holidays.getHolidaysByCountry(req.query.country) : await holidays.getAllPublicHolidays(); res.json({ success: true, count: data.length, data }); } catch (error) { mapError(error); } });
export const getHolidayController = asyncHandler(async (req, res) => { try { respond(res, await holidays.getPublicHolidayById(req.params.holidayId)); } catch (error) { mapError(error); } });
export const updateHolidayController = asyncHandler(async (req, res) => { try { assertBodyFields(req.body, holidayFields); respond(res, await holidays.updatePublicHoliday(req.params.holidayId, req.body), 200, "Public holiday updated successfully."); } catch (error) { mapError(error); } });
export const deactivateHolidayController = asyncHandler(async (req, res) => { try { respond(res, await holidays.deactivatePublicHoliday(req.params.holidayId), 200, "Public holiday deactivated successfully."); } catch (error) { mapError(error); } });
export const listConflictsController = asyncHandler(async (req, res) => { try { const data = req.params.rosterId ? await getConflictsByRoster(req.params.rosterId) : await getAllRosterConflicts(); const visible = []; for (const conflict of data) { try { await assertConflictAccess(req.user, conflict); visible.push(conflict); } catch (error) { if (!(error instanceof ApiError) || error.statusCode !== 403) throw error; } } res.json({ success: true, count: visible.length, data: visible }); } catch (error) { mapError(error); } });
export const getConflictController = asyncHandler(async (req, res) => { try { const data = await getRosterConflictById(req.params.conflictId); await assertConflictAccess(req.user, data); respond(res, data); } catch (error) { mapError(error); } });
