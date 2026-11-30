
import { loadRosterGenerationData } from "./rosterGenerationService.js";
import { generateStaffingSlots } from "./staffingSlotService.js";
import { allocateEmployeesToSlots } from "./employeeAllocationService.js";
import { validateRosterAllocations } from "./rosterValidationService.js";
import { generateRosterEntries } from "./rosterEntryGenerationService.js";
import { buildRosterGenerationSummary } from "./rosterGenerationSummaryService.js";
import { RosterEntry } from "../../models/index.js";

import { createRosterConflict } from "../rosterConflictService.js";


// ============================================
// FUNCTION 1: SAVE ROSTER CONFLICTS
// ============================================

// Save all detected conflicts to MongoDB.
const saveRosterConflicts = async (rosterId, conflicts) => {
  const savedConflicts = [];

  for (const conflict of conflicts) {
    const savedConflict = await createRosterConflict({
      ...conflict,
      rosterId
    });

    savedConflicts.push(savedConflict);
  }

  return savedConflicts;
};


// ============================================
// FUNCTION 2: GENERATE ROSTER USING ENGINE 1
// ============================================

// Main Roster Engine 1 orchestration.
export async function generateRosterWithEngine1(rosterId) {

  if (!rosterId) {
    throw new Error("Roster ID is required.");
  }

  // 1. Load generation data.
  const generationData = await loadRosterGenerationData(rosterId);

  const {
    roster,
    employees,
    assignments,
    operatingRules,
    availability,
    brands,
    publicHolidays,
    existingEntries
  } = generationData;

  const hasExistingEntries = await RosterEntry.exists({
    rosterId: roster._id
  });

  if (hasExistingEntries) {
    throw new Error(
      "This roster already contains entries. Duplicate generation is not allowed."
    );
  }

  // 2. Generate staffing slots.
  const staffingSlots = generateStaffingSlots({
    periodStart: roster.periodStart,
    periodEnd: roster.periodEnd,
    operatingRules,
    brands,
    publicHolidays
  });

  // 3. Allocate employees using existing roster entries.
  const allocationResult = allocateEmployeesToSlots({
    staffingSlots,
    employees,
    assignments,
    availability,
    existingEntries
  });

  // 4. Validate allocations using existing roster entries.
  const validationResult = validateRosterAllocations({
    allocations: allocationResult.allocations,
    unfilledSlots: allocationResult.unfilledSlots,
    employees,
    assignments,
    availability,
    existingEntries
  });

  // 5. Generate roster entries from valid allocations.
  const entryGenerationResult = await generateRosterEntries({
    rosterId: roster._id,
    validAllocations: validationResult.validAllocations,
    assignments
  });

  // 6. Persist detected conflicts.
  const savedConflicts = await saveRosterConflicts(
    roster._id,
    validationResult.conflicts
  );

  // 7. Build generation summary.
  const summary = buildRosterGenerationSummary({
    roster,
    staffingSlots,
    allocationResult,
    validationResult,
    entryGenerationResult
  });

  // 8. Return complete generation result.
  return {
    success: summary.isSuccessful,
    roster: summary.roster,
    generationStatus: summary.generationStatus,
    summary: summary.summary,
    issues: summary.issues,
    generatedAt: summary.generatedAt,

    details: {
      staffingSlots,
      allocationResult,
      allocations: allocationResult.allocations,
      validation: validationResult,
      entryGeneration: entryGenerationResult,
      savedConflicts
    }
  };
}
