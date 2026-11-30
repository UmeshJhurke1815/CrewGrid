
import {
  checkEmployeeEligibility
} from "./employeeEligibilityService.js";

// Convert a date to a UTC date string.
const getDateKey = (date) => {
  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    throw new Error("Invalid date provided.");
  }

  return parsedDate.toISOString().slice(0, 10);
};

// Get the Monday of a date's UTC week.
const getWeekStart = (date) => {
  const result = new Date(`${getDateKey(date)}T00:00:00.000Z`);

  const day = result.getUTCDay();
  const daysSinceMonday = (day + 6) % 7;

  result.setUTCDate(result.getUTCDate() - daysSinceMonday);

  return result.getTime();
};

// Calculate an employee's existing workload.
const getEmployeeWorkload = ({
  employeeId,
  workDate,
  existingEntries
}) => {
  const dateKey = getDateKey(workDate);
  const weekStart = getWeekStart(workDate);

  let dailyHours = 0;
  let weeklyHours = 0;

  for (const entry of existingEntries) {
    if (
      String(entry.employeeId?._id || entry.employeeId) !==
        String(employeeId) ||
      entry.status === "cancelled"
    ) {
      continue;
    }

    const entryDate = getDateKey(entry.workDate);
    const entryHours = Number(entry.allocatedHours) || 0;

    if (entryDate === dateKey) {
      dailyHours += entryHours;
    }

    if (getWeekStart(entry.workDate) === weekStart) {
      weeklyHours += entryHours;
    }
  }

  return {
    dailyHours,
    weeklyHours
  };
};

// Sort slots in a predictable order.
const sortStaffingSlots = (slots) => {
  return [...slots].sort((first, second) => {
    const dateDifference =
      getDateKey(first.workDate).localeCompare(
        getDateKey(second.workDate)
      );

    if (dateDifference !== 0) {
      return dateDifference;
    }

    const timeDifference =
      first.startTime.localeCompare(second.startTime);

    if (timeDifference !== 0) {
      return timeDifference;
    }

    return first.slotNumber - second.slotNumber;
  });
};

// Main employee allocation function.
export const allocateEmployeesToSlots = ({
  staffingSlots,
  employees,
  assignments = [],
  availability = [],
  existingEntries = []
}) => {
  if (!Array.isArray(staffingSlots)) {
    throw new Error("Staffing slots must be an array.");
  }

  if (!Array.isArray(employees)) {
    throw new Error("Employees must be an array.");
  }

  if (!Array.isArray(assignments)) {
    throw new Error("Assignments must be an array.");
  }

  if (!Array.isArray(availability)) {
    throw new Error("Availability must be an array.");
  }

  if (!Array.isArray(existingEntries)) {
    throw new Error("Existing entries must be an array.");
  }

  // Stores successful allocations made during this run.
  const allocations = [];

  // Stores slots for which no eligible employee was found.
  const unfilledSlots = [];

  // Workload tracking includes previous entries and new allocations.
  const currentEntries = [...existingEntries];

  const orderedSlots = sortStaffingSlots(staffingSlots);

  for (const slot of orderedSlots) {
    const eligibleEmployees = [];
    const rejectedEmployees = [];

    // Check every employee for this staffing slot.
    for (const employee of employees) {
      const eligibility = checkEmployeeEligibility({
        employee,
        slot,
        assignments,
        availability,
        existingEntries: currentEntries
      });

      if (eligibility.eligible) {
        const workload = getEmployeeWorkload({
          employeeId: employee._id,
          workDate: slot.workDate,
          existingEntries: currentEntries
        });

        eligibleEmployees.push({
          employee,
          workload
        });
      } else {
        rejectedEmployees.push({
          employeeId: employee._id,
          reasons: eligibility.reasons
        });
      }
    }

    // No eligible employee: record a staffing gap.
    if (eligibleEmployees.length === 0) {
      unfilledSlots.push({
        slot,
        reason: "No eligible employee available.",
        rejectedEmployees
      });

      continue;
    }

    // Prefer the employee with the lowest weekly workload.
    // If tied, prefer the employee with the lowest daily workload.
    eligibleEmployees.sort((first, second) => {
      if (
        first.workload.weeklyHours !==
        second.workload.weeklyHours
      ) {
        return (
          first.workload.weeklyHours -
          second.workload.weeklyHours
        );
      }

      if (
        first.workload.dailyHours !==
        second.workload.dailyHours
      ) {
        return (
          first.workload.dailyHours -
          second.workload.dailyHours
        );
      }

      return String(first.employee._id).localeCompare(
        String(second.employee._id)
      );
    });

    // Select the best eligible employee.
    const selectedEmployee = eligibleEmployees[0].employee;

    const allocation = {
      employeeId: selectedEmployee._id,
      brandId: slot.brandId,
      processId: slot.processId,
      operatingRuleId: slot.operatingRuleId,
      workDate: new Date(slot.workDate),
      shiftName: slot.shiftName,
      startTime: slot.startTime,
      endTime: slot.endTime,
      crossesMidnight: slot.crossesMidnight,
      allocatedHours: slot.allocatedHours,
      slotNumber: slot.slotNumber
    };

    allocations.push(allocation);

    // Add the allocation to temporary workload tracking.
    // This prevents over-allocation in later slots.
    currentEntries.push({
      employeeId: selectedEmployee._id,
      workDate: new Date(slot.workDate),
      startTime: slot.startTime,
      endTime: slot.endTime,
      crossesMidnight: slot.crossesMidnight,
      allocatedHours: slot.allocatedHours,
      status: "scheduled"
    });
  }

  return {
    allocations,
    unfilledSlots,
    summary: {
      totalSlots: staffingSlots.length,
      allocatedSlots: allocations.length,
      unfilledSlots: unfilledSlots.length
    }
  };
};
