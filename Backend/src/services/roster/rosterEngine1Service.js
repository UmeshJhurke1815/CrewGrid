
import { loadRosterGenerationData } from "./rosterGenerationService.js";
import { generateStaffingSlots } from "./staffingSlotService.js";
import { allocateEmployeesToSlots } from "./employeeAllocationService.js";
import { validateRosterAllocations } from "./rosterValidationService.js";
import { generateRosterEntries } from "./rosterEntryGenerationService.js";
import { buildRosterGenerationSummary } from "./rosterGenerationSummaryService.js";
import { Roster, RosterConflict, RosterEntry } from "../../models/index.js";


// ============================================
// FUNCTION 1: SAVE ROSTER CONFLICTS
// ============================================

// Save all detected conflicts to MongoDB.
const saveRosterConflicts = async (rosterId, conflicts) => {
  if (conflicts.length === 0) return [];

  // Conflicts were created from the already-loaded roster, employee, brand
  // and process data.  Saving each one through the general CRUD service
  // repeated several reference lookups per conflict; this single write is
  // substantially faster for a monthly roster with many gaps.
  return RosterConflict.insertMany(
    conflicts.map((conflict) => ({
      ...conflict,
      rosterId,
      status: "open",
      resolvedBy: null,
      resolvedAt: null
    })),
    { ordered: true }
  );
};

const reportProgress = (rosterId, percent, stage, state = "running") =>
  Roster.updateOne({ _id: rosterId }, { $set: { generationProgress: { state, percent, stage, updatedAt: new Date() } } });


// ============================================
// FUNCTION 2: GENERATE ROSTER USING ENGINE 1
// ============================================

// Main Roster Engine 1 orchestration.
export async function generateRosterWithEngine1(rosterId) {

  if (!rosterId) {
    throw new Error("Roster ID is required.");
  }

  // Claim the roster before doing any work, so two clicks cannot generate it
  // twice.  The same data is also used by the UI for live progress.
  const claimed = await Roster.findOneAndUpdate(
    { _id: rosterId, status: "draft", "generationProgress.state": { $ne: "running" } },
    { $set: { generationProgress: { state: "running", percent: 5, stage: "Loading scheduling data", updatedAt: new Date() } } },
    { new: true }
  );
  if (!claimed) throw new Error("This roster is already being generated or cannot be generated.");

  try {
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
  await reportProgress(rosterId, 25, "Building staffing slots");

  // 2. Generate staffing slots.
  const staffingSlots = generateStaffingSlots({
    periodStart: roster.periodStart,
    periodEnd: roster.periodEnd,
    operatingRules,
    brands,
    publicHolidays
  });
  await reportProgress(rosterId, 45, "Assigning employees to shifts");

  // 3. Allocate employees using existing roster entries.
  const allocationResult = allocateEmployeesToSlots({
    staffingSlots,
    employees,
    assignments,
    availability,
    existingEntries
  });
  await reportProgress(rosterId, 65, "Checking schedule rules and availability");

  // 4. Validate allocations using existing roster entries.
  const validationResult = validateRosterAllocations({
    allocations: allocationResult.allocations,
    unfilledSlots: allocationResult.unfilledSlots,
    employees,
    assignments,
    availability,
    existingEntries
  });
  await reportProgress(rosterId, 80, "Saving roster entries");

  // 5. Generate roster entries from valid allocations.
  const entryGenerationResult = await generateRosterEntries({
    rosterId: roster._id,
    validAllocations: validationResult.validAllocations,
    assignments
  });
  await reportProgress(rosterId, 92, "Saving schedule issues");

  // 6. Persist detected conflicts.
  const savedConflicts = await saveRosterConflicts(
    roster._id,
    validationResult.conflicts
  );
  await reportProgress(rosterId, 100, "Roster generation completed", "completed");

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
  } catch (error) {
    await reportProgress(rosterId, 0, error.message || "Roster generation failed", "failed");
    throw error;
  }
}
