import { createRoster, getAllRosters, getRosterById, getRostersByMonth, updateRoster, publishRoster, archiveRoster } from "../services/rosterService.js";
import { generateRosterWithEngine1 } from "../services/roster/rosterEngine1Service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";

const mapError = (error) => {
  const message = error.message || "Request could not be completed.";
  if (/not found|does not exist/i.test(message)) return new ApiError(404, message, { code: "RESOURCE_NOT_FOUND" });
  if (/already|only draft|cannot be|duplicate|contains entries/i.test(message)) return new ApiError(409, message, { code: "ROSTER_CONFLICT" });
  if (/required|invalid|must be|cannot be updated/i.test(message)) return new ApiError(400, message, { code: "INVALID_ROSTER_REQUEST" });
  return error;
};
const respond = (res, data, message, status = 200) => res.status(status).json({ success: true, ...(message ? { message } : {}), data });
export const createRosterController = asyncHandler(async (req, res) => { try { respond(res, await createRoster({ ...req.body, generatedBy: req.user._id }), "Roster created successfully.", 201); } catch (e) { throw mapError(e); } });
export const getAllRostersController = asyncHandler(async (req, res) => { const data = await getAllRosters(); res.json({ success: true, count: data.length, data }); });
export const getRosterController = asyncHandler(async (req, res) => { try { respond(res, await getRosterById(req.params.rosterId)); } catch (e) { throw mapError(e); } });
export const getRostersByMonthController = asyncHandler(async (req, res) => { try { const data = await getRostersByMonth(req.params.month, req.params.year); res.json({ success: true, count: data.length, data }); } catch (e) { throw mapError(e); } });
export const updateRosterController = asyncHandler(async (req, res) => { try { respond(res, await updateRoster(req.params.rosterId, req.body), "Roster updated successfully."); } catch (e) { throw mapError(e); } });
export const generateRosterController = asyncHandler(async (req, res) => { try { respond(res, await generateRosterWithEngine1(req.params.rosterId), "Roster generation completed."); } catch (e) { throw mapError(e); } });
export const publishRosterController = asyncHandler(async (req, res) => { try { respond(res, await publishRoster(req.params.rosterId), "Roster published successfully."); } catch (e) { throw mapError(e); } });
export const archiveRosterController = asyncHandler(async (req, res) => { try { respond(res, await archiveRoster(req.params.rosterId), "Roster archived successfully."); } catch (e) { throw mapError(e); } });
