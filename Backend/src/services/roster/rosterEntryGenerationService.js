
import {
  createRosterEntry,
  getEntriesByRoster
} from "../rosterEntryService.js";
import { Roster, RosterEntry } from "../../models/index.js";

function toId(value) {
  if (value && typeof value === "object" && value._id) {
    return String(value._id);
  }

  if (value === null || value === undefined) {
    return null;
  }

  return String(value);
}

function getDateKey(date) {
  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    throw new Error("Invalid allocation work date.");
  }

  return parsedDate.toISOString().slice(0, 10);
}

function findPrimaryAssignment(allocation, assignments) {
  const allocationDate = getDateKey(allocation.workDate);

  return assignments.find(assignment => {
    if (!assignment.isActive) {
      return false;
    }

    if (assignment.assignmentType !== "primary") {
      return false;
    }

    if (
      toId(assignment.employeeId) !== toId(allocation.employeeId) ||
      toId(assignment.brandId) !== toId(allocation.brandId) ||
      toId(assignment.processId) !== toId(allocation.processId)
    ) {
      return false;
    }

    const effectiveFrom = getDateKey(assignment.effectiveFrom);

    const effectiveUntil = assignment.effectiveUntil
      ? getDateKey(assignment.effectiveUntil)
      : null;

    return (
      allocationDate >= effectiveFrom &&
      (!effectiveUntil || allocationDate <= effectiveUntil)
    );
  });
}

export async function generateRosterEntries({
  rosterId,
  validAllocations,
  assignments = []
}) {
  if (!rosterId) {
    throw new Error("Roster ID is required.");
  }

  if (!Array.isArray(validAllocations)) {
    throw new Error("Valid allocations must be an array.");
  }

  if (!Array.isArray(assignments)) {
    throw new Error("Assignments must be an array.");
  }

  if (validAllocations.length === 0) {
    return {
      success: true,
      createdEntries: [],
      failedAllocations: [],
      summary: {
        totalAllocations: 0,
        createdEntries: 0,
        failedEntries: 0
      }
    };
  }

  // Prevent accidental duplicate generation.
  const existingEntries = await getEntriesByRoster(rosterId);

  if (existingEntries.length > 0) {
    throw new Error(
      "This roster already contains entries. Duplicate generation is not allowed."
    );
  }

  const createdEntries = [];
  const failedAllocations = [];

  // Allocation and validation have already checked these values.  Inserting
  // them one at a time used to repeat 5+ queries per entry, which made a
  // monthly roster unnecessarily slow.
  const entryDocuments = [];
  for (const allocation of validAllocations) {
    const assignment = findPrimaryAssignment(allocation, assignments);
    if (!assignment) {
      failedAllocations.push({ allocation, reason: "No matching active primary assignment was found." });
      continue;
    }
    entryDocuments.push({
      rosterId, employeeId: allocation.employeeId, brandId: allocation.brandId,
      processId: allocation.processId, assignmentId: assignment._id,
      workDate: allocation.workDate, shiftName: allocation.shiftName,
      startTime: allocation.startTime, endTime: allocation.endTime,
      crossesMidnight: allocation.endTime < allocation.startTime,
      allocatedHours: (() => { const [sh, sm] = allocation.startTime.split(":").map(Number); const [eh, em] = allocation.endTime.split(":").map(Number); let minutes = (eh * 60 + em) - (sh * 60 + sm); if (minutes < 0) minutes += 1440; return minutes / 60; })(),
      allocationType: "primary", source: "auto_generated", status: "scheduled"
    });
  }

  if (entryDocuments.length) {
    try {
      const inserted = await RosterEntry.insertMany(entryDocuments, { ordered: true });
      createdEntries.push(...inserted);
      // A generated roster is one logical revision, rather than one revision
      // for every database row written.
      await Roster.updateOne({ _id: rosterId }, { $inc: { revision: 1 } });
    } catch (error) {
      throw new Error(`Unable to save generated roster entries: ${error.message}`);
    }
  }

  return {
    success: failedAllocations.length === 0,
    createdEntries,
    failedAllocations,
    summary: {
      totalAllocations: validAllocations.length,
      createdEntries: createdEntries.length,
      failedEntries: failedAllocations.length
    }
  };
}
