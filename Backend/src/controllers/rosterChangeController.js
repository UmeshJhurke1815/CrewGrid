import { Employee, Pod, RosterChangeRequest, RosterChangePlan } from "../models/index.js";
import { processChangeRequest } from "../services/redistribution/changeRequestOrchestrationService.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";

const idOf = (value) => String(value?._id || value);
const profileFor = (userId) => Employee.findOne({ userId });
const requestEmployees = async (request) => Employee.find({ _id: { $in: request.affectedEmployeeIds } });
const assertRequestAccess = async (user, request) => {
  if (user.role === "admin") return;
  const actor = await profileFor(user._id);
  if (!actor) throw new ApiError(403, "No employee profile is linked to this account.");
  const targets = await requestEmployees(request);
  if (user.role === "employee") {
    // A multi-employee request can contain another employee's absence and
    // roster details. An employee may therefore view it only when every
    // affected employee is their own profile.
    if (!targets.length || targets.some((employee) => idOf(employee) !== idOf(actor))) throw new ApiError(403, "Employees may access only their own change requests.");
    return;
  }
  const pods = await Pod.find({ podLeadId: actor._id, isActive: true }).select("_id");
  const podIds = new Set(pods.map(idOf));
  if (!targets.length || targets.some((employee) => !podIds.has(idOf(employee.podId)))) throw new ApiError(403, "Pod leads may access only change requests for their own pod.");
};
const mapError = (error) => {
  if (error instanceof ApiError) throw error;
  const message = error.message || "Roster change request could not be completed.";
  if (/not found|does not exist/i.test(message)) throw new ApiError(404, message);
  if (/cannot process|status:|already|stale/i.test(message)) throw new ApiError(409, message);
  if (/invalid|required/i.test(message)) throw new ApiError(400, message);
  throw error;
};
const populateRequest = (query) => query.populate("rosterId").populate("sourceAvailabilityId").populate("affectedEmployeeIds", "fullName employeeCode podId").populate("affectedEntryIds");
const populatePlan = (query) => query.populate("changeRequestId").populate("rosterId").populate("approvedBy", "name email role").populate("appliedBy", "name email role");

export const listChangeRequestsController = asyncHandler(async (req, res) => {
  const requests = await populateRequest(RosterChangeRequest.find().sort({ createdAt: -1 }));
  const data = [];
  for (const request of requests) { try { await assertRequestAccess(req.user, request); data.push(request); } catch (error) { if (!(error instanceof ApiError) || error.statusCode !== 403) throw error; } }
  res.json({ success: true, count: data.length, data });
});
export const getChangeRequestController = asyncHandler(async (req, res) => { try { const request = await populateRequest(RosterChangeRequest.findById(req.params.changeRequestId)); if (!request) throw new ApiError(404, "Change request not found."); await assertRequestAccess(req.user, request); res.json({ success: true, data: request }); } catch (error) { mapError(error); } });
export const processChangeRequestController = asyncHandler(async (req, res) => { try { const request = await RosterChangeRequest.findById(req.params.changeRequestId); if (!request) throw new ApiError(404, "Change request not found."); await assertRequestAccess(req.user, request); const data = await processChangeRequest(request._id); res.json({ success: true, message: "Change request processed successfully.", data }); } catch (error) { mapError(error); } });
export const listPlansController = asyncHandler(async (req, res) => {
  const plans = await populatePlan(RosterChangePlan.find().sort({ createdAt: -1 })); const data = [];
  for (const plan of plans) { const request = plan.changeRequestId; try { await assertRequestAccess(req.user, request); data.push(plan); } catch (error) { if (!(error instanceof ApiError) || error.statusCode !== 403) throw error; } }
  res.json({ success: true, count: data.length, data });
});
export const getPlanController = asyncHandler(async (req, res) => { try { const plan = await populatePlan(RosterChangePlan.findById(req.params.planId)); if (!plan) throw new ApiError(404, "Replacement plan not found."); await assertRequestAccess(req.user, plan.changeRequestId); res.json({ success: true, data: plan }); } catch (error) { mapError(error); } });
export const getPlansForRequestController = asyncHandler(async (req, res) => { try { const request = await RosterChangeRequest.findById(req.params.changeRequestId); if (!request) throw new ApiError(404, "Change request not found."); await assertRequestAccess(req.user, request); const data = await populatePlan(RosterChangePlan.find({ changeRequestId: request._id }).sort({ rank: 1, createdAt: 1 })); res.json({ success: true, count: data.length, data }); } catch (error) { mapError(error); } });
