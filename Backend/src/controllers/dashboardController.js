import { Assignment, Availability, Brand, Employee, Pod, Process, RosterEntry } from "../models/index.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const getDashboardSummaryController = asyncHandler(async (req, res) => {
  if (req.user.role === "admin") {
    const [brands, processes, pods, assignments] = await Promise.all([
      Brand.countDocuments(),
      Process.countDocuments(),
      Pod.countDocuments(),
      Assignment.countDocuments()
    ]);

    return res.status(200).json({
      success: true,
      data: { brands, processes, pods, assignments }
    });
  }

  if (req.user.role === "employee") {
    const employee = await Employee.findOne({ userId: req.user._id }).select("_id").lean();
    if (!employee) throw new ApiError(403, "No employee profile is linked to this account.");

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    const [nextEntry, latestAvailability] = await Promise.all([
      RosterEntry.findOne({
        employeeId: employee._id,
        status: "scheduled",
        workDate: { $gte: today }
      })
        .select("workDate shiftName startTime endTime status")
        .sort({ workDate: 1, startTime: 1 })
        .lean(),
      Availability.findOne({ employeeId: employee._id })
        .select("availabilityType status startDate endDate")
        .sort({ createdAt: -1 })
        .lean()
    ]);

    return res.status(200).json({
      success: true,
      data: { nextEntry, latestAvailability }
    });
  }

  throw new ApiError(403, "This dashboard summary is not available for your role.");
});
