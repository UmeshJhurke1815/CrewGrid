import { Employee } from "../models/index.js";
import { createRosterEntry, getAllRosterEntries, getRosterEntryById, getEntriesByRoster, getEntriesByEmployee, updateRosterEntry, cancelRosterEntry } from "../services/rosterEntryService.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";

const mapError = (error) => {
  const message = error.message || "Request could not be completed.";
  if (/not found|does not exist/i.test(message)) return new ApiError(404, message, { code: "RESOURCE_NOT_FOUND" });
  if (/already|only scheduled|archived|overlapping/i.test(message)) return new ApiError(409, message, { code: "ROSTER_ENTRY_CONFLICT" });
  if (/invalid|required|must be|cannot|outside|does not match/i.test(message)) return new ApiError(400, message, { code: "INVALID_ROSTER_ENTRY" });
  return error;
};
const idOf = (value) => String(value?._id || value);
const profile = async (userId) => Employee.findOne({ userId });
const assertEntryAccess = async (req, entry) => {
  if (req.user.role === "admin") return;
  const actor = await profile(req.user._id);
  if (!actor) throw new ApiError(403, "No employee profile is linked to this account.", { code: "EMPLOYEE_PROFILE_REQUIRED" });
  if (req.user.role === "employee" && idOf(entry.employeeId) !== idOf(actor._id)) throw new ApiError(403, "Employees may access only their own roster entries.", { code: "ENTRY_ACCESS_FORBIDDEN" });
  if (req.user.role === "pod_lead") {
    const target = await Employee.findById(entry.employeeId).select("podId");
    if (!target || !actor.podId || idOf(target.podId) !== idOf(actor.podId)) throw new ApiError(403, "Pod leads may access entries only for their own pod.", { code: "ENTRY_ACCESS_FORBIDDEN" });
  }
};
const filterAccessible = async (req, entries) => {
  if (req.user.role === "admin") return entries;
  const actor = await profile(req.user._id);
  if (!actor) throw new ApiError(403, "No employee profile is linked to this account.", { code: "EMPLOYEE_PROFILE_REQUIRED" });
  if (req.user.role === "employee") return entries.filter((entry) => idOf(entry.employeeId) === idOf(actor._id));
  if (!actor.podId) return [];
  const members = await Employee.find({ podId: actor.podId }).distinct("_id");
  const memberIds = new Set(members.map(idOf));
  return entries.filter((entry) => memberIds.has(idOf(entry.employeeId)));
};
const respond = (res, data, message, status = 200) => res.status(status).json({ success: true, ...(message ? { message } : {}), data });

export const createRosterEntryController = asyncHandler(async (req, res) => { try { respond(res, await createRosterEntry({ ...req.body, source: "manual" }), "Roster entry created successfully.", 201); } catch (e) { throw mapError(e); } });
export const getAllRosterEntriesController = asyncHandler(async (req, res) => { const data = await filterAccessible(req, await getAllRosterEntries()); res.json({ success: true, count: data.length, data }); });
export const getRosterEntryController = asyncHandler(async (req, res) => { try { const entry = await getRosterEntryById(req.params.entryId); await assertEntryAccess(req, entry); respond(res, entry); } catch (e) { throw mapError(e); } });
export const getEntriesByRosterController = asyncHandler(async (req, res) => { try { const data = await filterAccessible(req, await getEntriesByRoster(req.params.rosterId)); res.json({ success: true, count: data.length, data }); } catch (e) { throw mapError(e); } });
export const getEntriesByEmployeeController = asyncHandler(async (req, res) => { try { const entries = await getEntriesByEmployee(req.params.employeeId); const data = await filterAccessible(req, entries); if (req.user.role === "employee" && !data.length && idOf((await profile(req.user._id))._id) !== req.params.employeeId) throw new ApiError(403, "Employees may access only their own roster entries.", { code: "ENTRY_ACCESS_FORBIDDEN" }); res.json({ success: true, count: data.length, data }); } catch (e) { throw mapError(e); } });
export const updateRosterEntryController = asyncHandler(async (req, res) => { try { respond(res, await updateRosterEntry(req.params.entryId, req.body), "Roster entry updated successfully."); } catch (e) { throw mapError(e); } });
export const cancelRosterEntryController = asyncHandler(async (req, res) => { try { respond(res, await cancelRosterEntry(req.params.entryId), "Roster entry cancelled successfully."); } catch (e) { throw mapError(e); } });
