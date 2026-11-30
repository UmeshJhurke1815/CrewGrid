
export function buildRosterGenerationSummary({
  roster,
  staffingSlots = [],
  allocationResult,
  validationResult,
  entryGenerationResult
}) {
  if (!roster || !roster._id) {
    throw new Error("Valid roster information is required.");
  }

  if (!Array.isArray(staffingSlots)) {
    throw new Error("Staffing slots must be an array.");
  }

  if (!allocationResult || typeof allocationResult !== "object") {
    throw new Error("Allocation result is required.");
  }

  if (!validationResult || typeof validationResult !== "object") {
    throw new Error("Validation result is required.");
  }

  if (!entryGenerationResult || typeof entryGenerationResult !== "object") {
    throw new Error("Entry generation result is required.");
  }

  const allocations = allocationResult.allocations || [];
  const unfilledSlots = allocationResult.unfilledSlots || [];

  const validAllocations = validationResult.validAllocations || [];
  const invalidAllocations = validationResult.invalidAllocations || [];
  const conflicts = validationResult.conflicts || [];

  const createdEntries = entryGenerationResult.createdEntries || [];
  const failedEntryCreations =
    entryGenerationResult.failedAllocations || [];

  // Check that all result collections have the correct format.
  const collections = [
    allocations,
    unfilledSlots,
    validAllocations,
    invalidAllocations,
    conflicts,
    createdEntries,
    failedEntryCreations
  ];

  if (!collections.every(Array.isArray)) {
    throw new Error("Generation result collections must be arrays.");
  }

  const totalSlots = staffingSlots.length;

  const conflictBreakdown = {};

  for (const conflict of conflicts) {
    const type = conflict.conflictType || "unknown";

    conflictBreakdown[type] =
      (conflictBreakdown[type] || 0) + 1;
  }

  const totalCreatedEntries = createdEntries.length;
  const totalUnfilledSlots = unfilledSlots.length;
  const totalInvalidAllocations = invalidAllocations.length;
  const totalEntryFailures = failedEntryCreations.length;
  const totalConflicts = conflicts.length;

  let generationStatus;

  if (totalSlots === 0) {
    generationStatus = "completed";
  } else if (totalCreatedEntries === 0) {
    generationStatus = "failed";
  } else if (
    totalCreatedEntries < totalSlots ||
    totalUnfilledSlots > 0 ||
    totalInvalidAllocations > 0 ||
    totalEntryFailures > 0 ||
    totalConflicts > 0
  ) {
    generationStatus = "partial";
  } else {
    generationStatus = "completed";
  }

  return {
    roster: {
      rosterId: String(roster._id),
      rosterName: roster.rosterName,
      month: roster.month,
      year: roster.year,
      status: roster.status
    },

    generationStatus,

    isSuccessful: generationStatus === "completed",

    summary: {
      totalSlots,

      proposedAllocations: allocations.length,

      validAllocations: validAllocations.length,

      invalidAllocations: totalInvalidAllocations,

      createdEntries: totalCreatedEntries,

      failedEntryCreations: totalEntryFailures,

      unfilledSlots: totalUnfilledSlots,

      totalConflicts,

      conflictsByType: conflictBreakdown
    },

    issues: {
      invalidAllocations,
      unfilledSlots,
      conflicts,
      failedEntryCreations
    },

    generatedAt: new Date()
  };
}
