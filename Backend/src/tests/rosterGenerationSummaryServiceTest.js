
import assert from "assert";

import {
  buildRosterGenerationSummary
} from "../services/roster/rosterGenerationSummaryService.js";

let passed = 0;
let failed = 0;

function test(name, callback) {
  try {
    callback();
    passed++;
    console.log(`✅ PASSED: ${name}`);
  } catch (error) {
    failed++;
    console.log(`❌ FAILED: ${name}`);
    console.log(error.message);
  }
}

const roster = {
  _id: "roster123",
  rosterName: "November 2026",
  month: 11,
  year: 2026,
  status: "draft"
};

function createResults(overrides = {}) {
  return {
    roster,
    staffingSlots: [
      { slotNumber: 1 },
      { slotNumber: 2 }
    ],
    allocationResult: {
      allocations: [
        { employeeId: "employee1" },
        { employeeId: "employee2" }
      ],
      unfilledSlots: []
    },
    validationResult: {
      validAllocations: [
        { employeeId: "employee1" },
        { employeeId: "employee2" }
      ],
      invalidAllocations: [],
      conflicts: []
    },
    entryGenerationResult: {
      createdEntries: [
        { employeeId: "employee1" },
        { employeeId: "employee2" }
      ],
      failedAllocations: []
    },
    ...overrides
  };
}

// TEST 1: Successful generation
test("Fully successful generation returns completed status", () => {
  const result = buildRosterGenerationSummary(createResults());

  assert.strictEqual(result.generationStatus, "completed");
  assert.strictEqual(result.isSuccessful, true);
});

// TEST 2: Correct roster information
test("Roster information is included in the summary", () => {
  const result = buildRosterGenerationSummary(createResults());

  assert.strictEqual(result.roster.rosterId, "roster123");
  assert.strictEqual(result.roster.rosterName, "November 2026");
  assert.strictEqual(result.roster.month, 11);
  assert.strictEqual(result.roster.year, 2026);
});

// TEST 3: Correct slot and allocation counts
test("Correct staffing and allocation counts are returned", () => {
  const result = buildRosterGenerationSummary(createResults());

  assert.strictEqual(result.summary.totalSlots, 2);
  assert.strictEqual(result.summary.proposedAllocations, 2);
  assert.strictEqual(result.summary.validAllocations, 2);
  assert.strictEqual(result.summary.createdEntries, 2);
});

// TEST 4: Unfilled slots produce partial status
test("Unfilled staffing slots produce partial generation status", () => {
  const data = createResults();

  data.allocationResult.unfilledSlots = [
    { slotNumber: 2 }
  ];

  data.validationResult.validAllocations = [
    { employeeId: "employee1" }
  ];

  data.entryGenerationResult.createdEntries = [
    { employeeId: "employee1" }
  ];

  const result = buildRosterGenerationSummary(data);

  assert.strictEqual(result.generationStatus, "partial");
  assert.strictEqual(result.isSuccessful, false);
  assert.strictEqual(result.summary.unfilledSlots, 1);
});

// TEST 5: Invalid allocations produce partial status
test("Invalid allocations produce partial generation status", () => {
  const data = createResults();

  data.validationResult.invalidAllocations = [
    { employeeId: "employee2" }
  ];

  const result = buildRosterGenerationSummary(data);

  assert.strictEqual(result.generationStatus, "partial");
  assert.strictEqual(result.summary.invalidAllocations, 1);
});

// TEST 6: Conflicts are counted by type
test("Conflicts are grouped correctly by conflict type", () => {
  const data = createResults();

  data.validationResult.conflicts = [
    { conflictType: "coverage_gap" },
    { conflictType: "coverage_gap" },
    { conflictType: "employee_unavailable" }
  ];

  const result = buildRosterGenerationSummary(data);

  assert.strictEqual(result.summary.totalConflicts, 3);
  assert.strictEqual(
    result.summary.conflictsByType.coverage_gap,
    2
  );
  assert.strictEqual(
    result.summary.conflictsByType.employee_unavailable,
    1
  );
  assert.strictEqual(result.generationStatus, "partial");
});

// TEST 7: Entry creation failures produce partial status
test("Failed entry creation is reported", () => {
  const data = createResults();

  data.entryGenerationResult.failedAllocations = [
    { employeeId: "employee2", reason: "Database error" }
  ];

  const result = buildRosterGenerationSummary(data);

  assert.strictEqual(result.generationStatus, "partial");
  assert.strictEqual(result.summary.failedEntryCreations, 1);
});

// TEST 8: No created entries means failed generation
test("Zero created entries with required slots returns failed status", () => {
  const data = createResults();

  data.entryGenerationResult.createdEntries = [];

  const result = buildRosterGenerationSummary(data);

  assert.strictEqual(result.generationStatus, "failed");
  assert.strictEqual(result.isSuccessful, false);
});

// TEST 9: Zero staffing slots means completed generation
test("Zero staffing slots returns completed status", () => {
  const data = createResults();

  data.staffingSlots = [];
  data.allocationResult.allocations = [];
  data.validationResult.validAllocations = [];
  data.entryGenerationResult.createdEntries = [];

  const result = buildRosterGenerationSummary(data);

  assert.strictEqual(result.generationStatus, "completed");
  assert.strictEqual(result.summary.totalSlots, 0);
});

// TEST 10: Invalid roster is rejected
test("Missing roster information is rejected", () => {
  assert.throws(
    () => buildRosterGenerationSummary({
      ...createResults(),
      roster: null
    }),
    /Valid roster information is required/
  );
});

// TEST 11: Invalid staffing slots are rejected
test("Invalid staffing slots input is rejected", () => {
  assert.throws(
    () => buildRosterGenerationSummary({
      ...createResults(),
      staffingSlots: "invalid"
    }),
    /Staffing slots must be an array/
  );
});

// TEST 12: Invalid allocation result is rejected
test("Missing allocation result is rejected", () => {
  assert.throws(
    () => buildRosterGenerationSummary({
      ...createResults(),
      allocationResult: null
    }),
    /Allocation result is required/
  );
});

// TEST 13: Invalid result collections are rejected
test("Invalid allocation collections are rejected", () => {
  const data = createResults();

  data.allocationResult.allocations = "invalid";

  assert.throws(
    () => buildRosterGenerationSummary(data),
    /Generation result collections must be arrays/
  );
});

console.log("\n========== ROSTER GENERATION SUMMARY TESTS ==========\n");

console.log("\n========== TEST SUMMARY ==========");
console.log(`Total Passed: ${passed}`);
console.log(`Total Failed: ${failed}`);

if (failed > 0) {
  process.exitCode = 1;
} else {
  console.log("🎉 ALL ROSTER GENERATION SUMMARY TESTS PASSED!");
}
