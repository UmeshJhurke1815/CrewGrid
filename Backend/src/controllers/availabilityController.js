import { Employee, Pod } from "../models/index.js";
import {
  createAvailability, getAllAvailability, getAvailabilityById, getEmployeeAvailability,
  updateAvailability, approveAvailability, rejectAvailability, cancelAvailability
} from "../services/availabilityService.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";

const idOf = (value) => String(value?._id || value);
const profileFor = (userId) => Employee.findOne({ userId });
const allowedCreate = ["employeeId", "availabilityType", "daysOfWeek", "startDate", "endDate", "isFullDay", "startTime", "endTime", "reason"];
const allowedUpdate = ["availabilityType", "daysOfWeek", "startDate", "endDate", "isFullDay", "startTime", "endTime", "reason"];
const assertFields = (body, fields) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new ApiError(400, "Request body must be a JSON object.");
  const invalid = Object.keys(body).filter((key) => !fields.includes(key));
  if (invalid.length) throw new ApiError(400, `Unsupported fields: ${invalid.join(", ")}.`);
};
const assertPodAccess = async (user, employeeId) => {
  if (user.role === "admin") return;
  const [lead, employee] = await Promise.all([profileFor(user._id), Employee.findById(employeeId)]);
  if (!lead || !employee) throw new ApiError(403, "No authorized employee profile was found.");
  if (user.role === "employee" && idOf(lead) !== idOf(employee)) throw new ApiError(403, "Employees may access only their own availability.");
  if (user.role === "pod_lead") {
    const pod = await Pod.findOne({ _id: employee.podId, podLeadId: lead._id, isActive: true });
    if (!pod) throw new ApiError(403, "Pod leads may access only their own pod's availability.");
  }
};
const mapError = (error) => {
  if (error instanceof ApiError) throw error;
  const message = error.message || "Availability request could not be completed.";
  if (/not found|does not exist/i.test(message)) throw new ApiError(404, message);
  if (/overlap|only pending|cannot be cancelled/i.test(message)) throw new ApiError(409, message);
  if (/invalid|required|before|must|cannot be changed|approval/i.test(message)) throw new ApiError(400, message);
  throw error;
};
const respond = (res, data, status = 200, message) => res.status(status).json({ success: true, ...(message ? { message } : {}), data });

export const createAvailabilityController = asyncHandler(async (req, res) => {
  try {
    assertFields(req.body, allowedCreate);
    let employeeId = req.body.employeeId;
    if (req.user.role === "employee") {
      const profile = await profileFor(req.user._id);
      if (!profile) throw new ApiError(403, "No employee profile is linked to this account.");
      if (employeeId && idOf(employeeId) !== idOf(profile)) throw new ApiError(403, "Employees may create only their own availability.");
      employeeId = profile._id;
    } else if (!employeeId) {
      throw new ApiError(400, "employeeId is required.");
    }
    await assertPodAccess(req.user, employeeId);
    respond(res, await createAvailability({ ...req.body, employeeId, status: "pending", approvedBy: null }), 201, "Availability request created successfully.");
  } catch (error) { mapError(error); }
});

export const listAvailabilityController = asyncHandler(async (req, res) => {
  const records = await getAllAvailability();
  if (req.user.role === "admin") return res.json({ success: true, count: records.length, data: records });
  const actor = await profileFor(req.user._id);
  if (!actor) throw new ApiError(403, "No employee profile is linked to this account.");
  if (req.user.role === "employee") {
    const data = records.filter((record) => idOf(record.employeeId) === idOf(actor));
    return res.json({ success: true, count: data.length, data });
  }
  const pod = await Pod.findOne({ podLeadId: actor._id, isActive: true });
  const memberIds = pod ? new Set((await Employee.find({ podId: pod._id }).select("_id")).map(idOf)) : new Set();
  const data = records.filter((record) => memberIds.has(idOf(record.employeeId)));
  return res.json({ success: true, count: data.length, data });
});

export const getAvailabilityController = asyncHandler(async (req, res) => { try { const data = await getAvailabilityById(req.params.availabilityId); await assertPodAccess(req.user, data.employeeId); respond(res, data); } catch (error) { mapError(error); } });
export const getEmployeeAvailabilityController = asyncHandler(async (req, res) => { try { await assertPodAccess(req.user, req.params.employeeId); const data = await getEmployeeAvailability(req.params.employeeId); res.json({ success: true, count: data.length, data }); } catch (error) { mapError(error); } });
export const updateAvailabilityController = asyncHandler(async (req, res) => { try { assertFields(req.body, allowedUpdate); const record = await getAvailabilityById(req.params.availabilityId); await assertPodAccess(req.user, record.employeeId); if (record.status !== "pending") throw new ApiError(409, "Only pending availability requests can be updated."); respond(res, await updateAvailability(record._id, req.body), 200, "Availability request updated successfully."); } catch (error) { mapError(error); } });
export const cancelAvailabilityController = asyncHandler(async (req, res) => { try { const record = await getAvailabilityById(req.params.availabilityId); await assertPodAccess(req.user, record.employeeId); respond(res, await cancelAvailability(record._id), 200, "Availability request cancelled successfully."); } catch (error) { mapError(error); } });
const decide = (service) => asyncHandler(async (req, res) => { try { if (req.body && Object.keys(req.body).length) throw new ApiError(400, "Approval identity and status are managed by the server."); const record = await getAvailabilityById(req.params.availabilityId); const owner = await Employee.findById(record.employeeId).select("userId"); if (idOf(owner?.userId) === idOf(req.user._id)) throw new ApiError(403, "Users cannot approve or reject their own availability."); await assertPodAccess(req.user, record.employeeId); const data = await service(record._id, req.user._id); const message = data.redistributionError ? "Availability request approved, but Engine 2 redistribution failed." : "Availability request updated successfully."; respond(res, data, 200, message); } catch (error) { mapError(error); } });
export const approveAvailabilityController = decide(approveAvailability);
export const rejectAvailabilityController = decide(rejectAvailability);
