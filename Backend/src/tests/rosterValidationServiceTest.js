
import assert from "assert";

import {
  validateRosterAllocations
} from "../services/roster/rosterValidationService.js";

const employeeId = "employee-101";
const brandId = "brand-101";
const processId = "process-101";
const operatingRuleId = "rule-101";

const workDate = new Date("2026-11-30T00:00:00.000Z");

function createEmployee(id = employeeId) {
  return {
    _id: id,
    fullName: "Test Employee",
    employmentStatus: "active",
    processCapabilities: [processId],
    maxDailyHours: 8,
    maxWeeklyHours: 40
  };
}

function createAssignment(id = employeeId) {
  return {
    employeeId: id,
    brandId,
    processId,
    assignmentType: "primary",
    isActive: true,
    effectiveFrom: new Date("2026-01-01"),
    effectiveUntil: null
  };
}

function createAllocation(id = employeeId) {
  return {
    employeeId: id,
    brandId,
    processId,
    operatingRuleId,
    workDate,
    shiftName: "Morning",
    startTime: "09:00",
    endTime: "17:00",
    crossesMidnight: false,
    allocatedHours: 8,
    slotNumber: 1
  };
}

function createUnfilledSlot() {
  return {
    slot: {
      brandId,
      processId,
      operatingRuleId,
      workDate,
      shiftName: "Morning",
      startTime: "09:00",
      endTime: "17:00",
      crossesMidnight: false,
      allocatedHours: 8,
      slotNumber: 1
    },
    reason: "No eligible employee available."
  };
}

function runTest(name, testFunction) {
  try {
    testFunction();
    console.log(`✅ PASSED: ${name}`);
  } catch (error) {
    console.error(`❌ FAILED: ${name}`);
    console.error(error.message);
    failed++;
  }
}

let passed = 0;
let failed = 0;

function test(name, testFunction) {
  const previousFailed = failed;

  runTest(name, testFunction);

  if (failed === previousFailed) {
    passed++;
  }
}

console.log("\n========== ROSTER VALIDATION SERVICE TESTS ==========\n");

// TEST 1: Valid allocation
test("Valid employee allocation passes validation", () => {
  const result = validateRosterAllocations({
    allocations: [createAllocation()],
    employees: [createEmployee()],
    assignments: [createAssignment()]
  });

  assert.strictEqual(result.isValid, true);
  assert.strictEqual(result.validAllocations.length, 1);
  assert.strictEqual(result.invalidAllocations.length, 0);
  assert.strictEqual(result.conflicts.length, 0);
});

// TEST 2: Employee does not exist
test("Allocation with missing employee creates a conflict", () => {
  const result = validateRosterAllocations({
    allocations: [createAllocation("missing-employee")],
    employees: [],
    assignments: []
  });

  assert.strictEqual(result.isValid, false);
  assert.strictEqual(result.invalidAllocations.length, 1);
  assert.strictEqual(result.conflicts.length, 1);
  assert.strictEqual(
    result.conflicts[0].description,
    "Allocated employee was not found."
  );
});

// TEST 3: Missing primary assignment
test("Employee without primary assignment is rejected", () => {
  const result = validateRosterAllocations({
    allocations: [createAllocation()],
    employees: [createEmployee()],
    assignments: []
  });

  assert.strictEqual(result.isValid, false);
  assert.strictEqual(result.invalidAllocations.length, 1);
  assert.ok(result.conflicts.length > 0);
});

// TEST 4: Approved leave
test("Employee on approved leave is rejected", () => {
  const result = validateRosterAllocations({
    allocations: [createAllocation()],
    employees: [createEmployee()],
    assignments: [createAssignment()],
    availability: [
      {
        employeeId,
        availabilityType: "leave",
        status: "approved",
        isFullDay: true,
        startDate: workDate,
        endDate: workDate
      }
    ]
  });

  assert.strictEqual(result.isValid, false);
  assert.strictEqual(result.invalidAllocations.length, 1);
  assert.ok(result.conflicts.length > 0);
});

// TEST 5: Duplicate staffing slot
test("Duplicate allocation of the same slot creates a conflict", () => {
  const secondEmployeeId = "employee-102";

  const result = validateRosterAllocations({
    allocations: [
      createAllocation(employeeId),
      createAllocation(secondEmployeeId)
    ],
    employees: [
      createEmployee(employeeId),
      createEmployee(secondEmployeeId)
    ],
    assignments: [
      createAssignment(employeeId),
      createAssignment(secondEmployeeId)
    ]
  });

  assert.strictEqual(result.isValid, false);
  assert.strictEqual(result.validAllocations.length, 1);
  assert.strictEqual(result.invalidAllocations.length, 1);

  assert.ok(
    result.conflicts.some(conflict =>
      conflict.description.includes("allocated more than once")
    )
  );
});

// TEST 6: Unfilled staffing slot
test("Unfilled staffing slot creates a coverage gap conflict", () => {
  const result = validateRosterAllocations({
    allocations: [],
    unfilledSlots: [createUnfilledSlot()],
    employees: []
  });

  assert.strictEqual(result.isValid, false);
  assert.strictEqual(result.conflicts.length, 1);
  assert.strictEqual(
    result.conflicts[0].conflictType,
    "coverage_gap"
  );
  assert.strictEqual(result.summary.coverageGaps, 1);
});

// TEST 7: Multiple valid allocations
test("Multiple valid allocations are tracked successfully", () => {
  const secondDate = new Date("2026-12-01T00:00:00.000Z");

  const secondAllocation = {
    ...createAllocation(),
    workDate: secondDate,
    slotNumber: 2
  };

  const result = validateRosterAllocations({
    allocations: [
      createAllocation(),
      secondAllocation
    ],
    employees: [createEmployee()],
    assignments: [createAssignment()]
  });

  assert.strictEqual(result.isValid, true);
  assert.strictEqual(result.validAllocations.length, 2);
  assert.strictEqual(result.invalidAllocations.length, 0);
});

// TEST 8: Invalid allocations input
test("Invalid allocations input is rejected", () => {
  assert.throws(
    () => validateRosterAllocations({
      allocations: {},
      employees: []
    }),
    /Allocations must be an array/
  );
});

// TEST 9: Invalid employees input
test("Invalid employees input is rejected", () => {
  assert.throws(
    () => validateRosterAllocations({
      allocations: [],
      employees: {}
    }),
    /Employees must be an array/
  );
});

// TEST 10: Summary counts
test("Validation summary contains correct counts", () => {
  const result = validateRosterAllocations({
    allocations: [createAllocation()],
    unfilledSlots: [createUnfilledSlot()],
    employees: [createEmployee()],
    assignments: [createAssignment()]
  });

  assert.strictEqual(result.summary.totalAllocations, 1);
  assert.strictEqual(result.summary.validAllocations, 1);
  assert.strictEqual(result.summary.invalidAllocations, 0);
  assert.strictEqual(result.summary.coverageGaps, 1);
  assert.strictEqual(result.summary.totalConflicts, 1);
});

console.log("\n========== TEST SUMMARY ==========");
console.log(`Total Passed: ${passed}`);
console.log(`Total Failed: ${failed}`);

if (failed === 0) {
  console.log("\n🎉 ALL ROSTER VALIDATION TESTS PASSED!");
} else {
  console.log("\n⚠️ SOME ROSTER VALIDATION TESTS FAILED.");
  process.exitCode = 1;
}
