
import assert from "assert";

import {
  allocateEmployeesToSlots
} from "../services/roster/employeeAllocationService.js";

const employeeA = {
  _id: "employee-a",
  employmentStatus: "active",
  processCapabilities: ["process-1"],
  maxDailyHours: 8,
  maxWeeklyHours: 40
};

const employeeB = {
  _id: "employee-b",
  employmentStatus: "active",
  processCapabilities: ["process-1"],
  maxDailyHours: 8,
  maxWeeklyHours: 40
};

const assignmentA = {
  employeeId: "employee-a",
  brandId: "brand-1",
  processId: "process-1",
  assignmentType: "primary",
  effectiveFrom: new Date("2026-11-01T00:00:00.000Z"),
  effectiveUntil: null,
  isActive: true
};

const assignmentB = {
  ...assignmentA,
  employeeId: "employee-b"
};

const createSlot = (overrides = {}) => ({
  brandId: "brand-1",
  processId: "process-1",
  operatingRuleId: "rule-1",
  workDate: new Date("2026-11-23T00:00:00.000Z"),
  shiftName: "Morning",
  startTime: "09:00",
  endTime: "17:00",
  crossesMidnight: false,
  allocatedHours: 8,
  slotNumber: 1,
  ...overrides
});

const runAllocation = (overrides = {}) => {
  return allocateEmployeesToSlots({
    staffingSlots: [createSlot()],
    employees: [employeeA, employeeB],
    assignments: [assignmentA, assignmentB],
    availability: [],
    existingEntries: [],
    ...overrides
  });
};

const tests = [];

const test = (name, callback) => {
  tests.push({ name, callback });
};

// Test 1
test("Eligible employee is allocated successfully", () => {
  const result = runAllocation();

  assert.strictEqual(result.allocations.length, 1);
  assert.strictEqual(result.unfilledSlots.length, 0);
  assert.strictEqual(result.summary.allocatedSlots, 1);
});

// Test 2

test("Employee with lower weekly workload is preferred", () => {
  const existingEntries = [
    {
      employeeId: "employee-a",
      workDate: new Date("2026-11-24T00:00:00.000Z"),
      startTime: "09:00",
      endTime: "17:00",
      crossesMidnight: false,
      allocatedHours: 8,
      status: "scheduled"
    },
    {
      employeeId: "employee-a",
      workDate: new Date("2026-11-25T00:00:00.000Z"),
      startTime: "09:00",
      endTime: "17:00",
      crossesMidnight: false,
      allocatedHours: 8,
      status: "scheduled"
    }
  ];

  const result = runAllocation({
    existingEntries
  });

  assert.strictEqual(
    result.allocations[0].employeeId,
    "employee-b"
  );
});


// Test 3
test("Daily workload breaks a tie when weekly workloads are equal", () => {
  const existingEntries = [
    {
      // Employee A has already worked 2 hours today.
      employeeId: "employee-a",
      workDate: new Date("2026-11-24T00:00:00.000Z"),
      startTime: "05:00",
      endTime: "07:00",
      crossesMidnight: false,
      allocatedHours: 2,
      status: "scheduled"
    },
    {
      // Employee B has worked 2 hours on another day.
      employeeId: "employee-b",
      workDate: new Date("2026-11-22T00:00:00.000Z"),
      startTime: "05:00",
      endTime: "07:00",
      crossesMidnight: false,
      allocatedHours: 2,
      status: "scheduled"
    }
  ];

  const result = runAllocation({
    staffingSlots: [
      createSlot({
        startTime: "20:00",
        endTime: "23:00",
        allocatedHours: 3
      })
    ],
    existingEntries
  });

  assert.strictEqual(
    result.allocations[0].employeeId,
    "employee-b"
  );
});

// Test 4
test("Workload is updated after each allocation", () => {
  const result = runAllocation({
    staffingSlots: [
      createSlot({
        slotNumber: 1,
        workDate: new Date("2026-11-23T00:00:00.000Z")
      }),
      createSlot({
        slotNumber: 2,
        workDate: new Date("2026-11-24T00:00:00.000Z")
      })
    ]
  });

  assert.strictEqual(result.allocations.length, 2);

  // First slot: both have equal workload, employee A wins the tie.
  // Second slot: employee B now has lower weekly workload.
  assert.strictEqual(
    result.allocations[0].employeeId,
    "employee-a"
  );

  assert.strictEqual(
    result.allocations[1].employeeId,
    "employee-b"
  );
});

// Test 4
test("Same employee is not assigned overlapping shifts", () => {
  const result = runAllocation({
    staffingSlots: [
      createSlot({
        slotNumber: 1,
        startTime: "09:00",
        endTime: "17:00"
      }),
      createSlot({
        slotNumber: 2,
        startTime: "13:00",
        endTime: "21:00"
      })
    ],
    employees: [employeeA],
    assignments: [assignmentA]
  });

  assert.strictEqual(result.allocations.length, 1);
  assert.strictEqual(result.unfilledSlots.length, 1);
});

// Test 5
test("Employee without primary assignment is not selected", () => {
  const result = runAllocation({
    employees: [employeeA],
    assignments: [
      {
        ...assignmentA,
        assignmentType: "backup"
      }
    ]
  });

  assert.strictEqual(result.allocations.length, 0);
  assert.strictEqual(result.unfilledSlots.length, 1);
});

// Test 6
test("Employee on approved leave is not selected", () => {
  const result = runAllocation({
    employees: [employeeA],
    assignments: [assignmentA],
    availability: [
      {
        employeeId: "employee-a",
        availabilityType: "leave",
        startDate: new Date("2026-11-23T00:00:00.000Z"),
        endDate: new Date("2026-11-23T00:00:00.000Z"),
        isFullDay: true,
        status: "approved"
      }
    ]
  });

  assert.strictEqual(result.allocations.length, 0);
  assert.strictEqual(result.unfilledSlots.length, 1);
});

// Test 7
test("Unfilled staffing slot is recorded when nobody is eligible", () => {
  const result = runAllocation({
    employees: [],
    assignments: []
  });

  assert.strictEqual(result.allocations.length, 0);
  assert.strictEqual(result.unfilledSlots.length, 1);
  assert.strictEqual(
    result.unfilledSlots[0].reason,
    "No eligible employee available."
  );
});

// Test 8
test("Invalid staffing slots input is rejected", () => {
  assert.throws(
    () => runAllocation({ staffingSlots: null }),
    /Staffing slots must be an array/
  );
});

// Test 9
test("Allocation summary contains correct counts", () => {
  const result = runAllocation({
    staffingSlots: [
      createSlot({ slotNumber: 1 }),
      createSlot({ slotNumber: 2 }),
      createSlot({ slotNumber: 3 })
    ],
    employees: [employeeA],
    assignments: [assignmentA]
  });

  assert.strictEqual(result.summary.totalSlots, 3);
  assert.strictEqual(result.summary.allocatedSlots, 1);
  assert.strictEqual(result.summary.unfilledSlots, 2);
});

// Run tests
const runTests = () => {
  let passed = 0;
  let failed = 0;

  console.log("\n========== EMPLOYEE ALLOCATION SERVICE TESTS ==========\n");

  for (const currentTest of tests) {
    try {
      currentTest.callback();
      passed++;

      console.log(`✅ PASSED: ${currentTest.name}`);
    } catch (error) {
      failed++;

      console.log(`❌ FAILED: ${currentTest.name}`);
      console.log(`   ${error.message}`);
    }
  }

  console.log("\n========== TEST SUMMARY ==========");
  console.log(`Total Passed: ${passed}`);
  console.log(`Total Failed: ${failed}`);

  if (failed === 0) {
    console.log("\n🎉 ALL EMPLOYEE ALLOCATION TESTS PASSED!");
  } else {
    console.log("\n⚠️ SOME TESTS FAILED. Fix them before proceeding.");
    process.exitCode = 1;
  }
};

runTests();
