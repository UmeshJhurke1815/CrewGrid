
import {
  checkEmployeeEligibility
} from "./employeeEligibilityService.js";

const toId = (value) => {
  if (value && typeof value === "object" && value._id) {
    return String(value._id);
  }

  return String(value);
};

const getDateKey = (date) => {
  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    throw new Error("Invalid date provided.");
  }

  return parsedDate.toISOString().slice(0, 10);
};

// Convert eligibility reasons into existing conflict types.
const getConflictType = (reason) => {
  const message = reason.toLowerCase();

  if (message.includes("unavailability")) {
    return "employee_unavailable";
  }

  if (message.includes("overlapping shift")) {
    return "shift_overlap";
  }

  if (
    message.includes("daily") ||
    message.includes("weekly")
  ) {
    return "capacity_exceeded";
  }

  return "insufficient_staffing";
};

// Create a structured conflict object.
const createConflict = ({
  conflictType,
  allocation,
  description
}) => ({
  conflictType,
  severity: "high",
  constraintType: "hard",

  employeeId: allocation?.employeeId || null,
  brandId: allocation?.brandId || null,
  processId: allocation?.processId || null,

  conflictDate: allocation?.workDate
    ? new Date(allocation.workDate)
    : null,

  description,
  status: "open"
});

// Main roster validation function.
export const validateRosterAllocations = ({
  allocations,
  unfilledSlots = [],
  employees,
  assignments = [],
  availability = [],
  existingEntries = []
}) => {
  if (!Array.isArray(allocations)) {
    throw new Error("Allocations must be an array.");
  }

  if (!Array.isArray(unfilledSlots)) {
    throw new Error("Unfilled slots must be an array.");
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

  const conflicts = [];
  const validAllocations = [];
  const invalidAllocations = [];

  // Existing entries are included in all capacity checks.
  const currentEntries = [...existingEntries];

  // Track which staffing slots have already been allocated.
  const seenSlots = new Set();

  for (const allocation of allocations) {
    const employee = employees.find(
      (item) => toId(item._id) === toId(allocation.employeeId)
    );

    // Employee must exist in the loaded employee list.
    if (!employee) {
      const conflict = createConflict({
        conflictType: "insufficient_staffing",
        allocation,
        description: "Allocated employee was not found."
      });

      conflicts.push(conflict);
      invalidAllocations.push({
        allocation,
        reasons: [conflict.description]
      });

      continue;
    }

    // Prevent duplicate allocation of the same staffing slot.
    const slotKey = [
      toId(allocation.brandId),
      toId(allocation.processId),
      getDateKey(allocation.workDate),
      allocation.shiftName,
      allocation.slotNumber
    ].join("|");

    if (seenSlots.has(slotKey)) {
      const conflict = createConflict({
        conflictType: "insufficient_staffing",
        allocation,
        description: "The same staffing slot has been allocated more than once."
      });

      conflicts.push(conflict);
      invalidAllocations.push({
        allocation,
        reasons: [conflict.description]
      });

      // Still add the proposed shift to workload tracking.
      // The duplicate must not be silently ignored.
      currentEntries.push({
        employeeId: allocation.employeeId,
        workDate: allocation.workDate,
        startTime: allocation.startTime,
        endTime: allocation.endTime,
        crossesMidnight: allocation.crossesMidnight,
        allocatedHours: allocation.allocatedHours,
        status: "scheduled"
      });

      continue;
    }

    seenSlots.add(slotKey);

    let eligibility;

    try {
      eligibility = checkEmployeeEligibility({
        employee,
        slot: allocation,
        assignments,
        availability,
        existingEntries: currentEntries
      });
    } catch (error) {
      const conflict = createConflict({
        conflictType: "insufficient_staffing",
        allocation,
        description: `Allocation validation failed: ${error.message}`
      });

      conflicts.push(conflict);
      invalidAllocations.push({
        allocation,
        reasons: [conflict.description]
      });

      continue;
    }

    if (!eligibility.eligible) {
      for (const reason of eligibility.reasons) {
        conflicts.push(
          createConflict({
            conflictType: getConflictType(reason),
            allocation,
            description: reason
          })
        );
      }

      invalidAllocations.push({
        allocation,
        reasons: eligibility.reasons
      });
    } else {
      validAllocations.push(allocation);
    }

    // Add every proposed allocation to workload tracking.
    // This ensures later allocations are checked against it,
    // even if the earlier allocation was invalid.
    currentEntries.push({
      employeeId: allocation.employeeId,
      workDate: allocation.workDate,
      startTime: allocation.startTime,
      endTime: allocation.endTime,
      crossesMidnight: allocation.crossesMidnight,
      allocatedHours: allocation.allocatedHours,
      status: "scheduled"
    });
  }

  // Convert unfilled slots into staffing-gap conflicts.
  for (const unfilled of unfilledSlots) {
    const slot = unfilled.slot;

    conflicts.push({
      conflictType: "coverage_gap",
      severity: "high",
      constraintType: "hard",

      employeeId: null,
      brandId: slot?.brandId || null,
      processId: slot?.processId || null,

      conflictDate: slot?.workDate
        ? new Date(slot.workDate)
        : null,

      description:
        unfilled.reason ||
        "No eligible employee was available for this staffing slot.",

      suggestedResolution:
        "Review employee availability or assignment coverage.",

      status: "open"
    });
  }

  return {
    isValid: conflicts.length === 0,

    validAllocations,
    invalidAllocations,
    conflicts,

    summary: {
      totalAllocations: allocations.length,
      validAllocations: validAllocations.length,
      invalidAllocations: invalidAllocations.length,
      totalConflicts: conflicts.length,
      coverageGaps: unfilledSlots.length
    }
  };
};
