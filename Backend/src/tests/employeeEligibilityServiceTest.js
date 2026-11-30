
import assert from "assert";

import {
  checkEmployeeEligibility
} from "../services/roster/employeeEligibilityService.js";

// ==========================================
// BASE TEST DATA
// ==========================================

const employee = {
  _id: "employee-1",
  employmentStatus: "active",
  processCapabilities: ["process-1"],
  maxDailyHours: 8,
  maxWeeklyHours: 40
};

const slot = {
  brandId: "brand-1",
  processId: "process-1",
  workDate: new Date("2026-11-23T00:00:00.000Z"),
  shiftName: "Morning",
  startTime: "09:00",
  endTime: "17:00",
  crossesMidnight: false,
  allocatedHours: 8,
  slotNumber: 1
};

const assignment = {
  employeeId: "employee-1",
  brandId: "brand-1",
  processId: "process-1",
  assignmentType: "primary",
  effectiveFrom: new Date("2026-11-01T00:00:00.000Z"),
  effectiveUntil: null,
  isActive: true
};

const check = (overrides = {}) => {
  return checkEmployeeEligibility({
    employee: { ...employee },
    slot: { ...slot },
    assignments: [{ ...assignment }],
    availability: [],
    existingEntries: [],
    ...overrides
  });
};

// ==========================================
// TEST REGISTRATION
// ==========================================

const tests = [];

const test = (name, callback) => {
  tests.push({ name, callback });
};

// ==========================================
// ORIGINAL 12 TESTS
// ==========================================

// 1. Valid employee
test("Active employee with valid primary assignment is eligible", () => {
  const result = check();

  assert.strictEqual(result.eligible, true);
  assert.strictEqual(result.reasons.length, 0);
});

// 2. Inactive employee
test("Inactive employee is rejected", () => {
  const result = check({
    employee: {
      ...employee,
      employmentStatus: "inactive"
    }
  });

  assert.strictEqual(result.eligible, false);
  assert.ok(result.reasons.some(reason => reason.includes("not active")));
});

// 3. Missing capability
test("Employee without process capability is rejected", () => {
  const result = check({
    employee: {
      ...employee,
      processCapabilities: []
    }
  });

  assert.strictEqual(result.eligible, false);
  assert.ok(result.reasons.some(reason => reason.includes("capability")));
});

// 4. Missing primary assignment
test("Employee without primary assignment is rejected", () => {
  const result = check({ assignments: [] });

  assert.strictEqual(result.eligible, false);
  assert.ok(result.reasons.some(reason => reason.includes("primary assignment")));
});

// 5. Backup assignment
test("Backup assignment alone is not sufficient", () => {
  const result = check({
    assignments: [
      {
        ...assignment,
        assignmentType: "backup"
      }
    ]
  });

  assert.strictEqual(result.eligible, false);
});

// 6. Approved full-day leave
test("Approved full-day leave blocks employee", () => {
  const result = check({
    availability: [
      {
        employeeId: "employee-1",
        availabilityType: "leave",
        startDate: new Date("2026-11-23T00:00:00.000Z"),
        endDate: new Date("2026-11-23T00:00:00.000Z"),
        isFullDay: true,
        status: "approved"
      }
    ]
  });

  assert.strictEqual(result.eligible, false);
  assert.ok(result.reasons.some(reason => reason.includes("unavailability")));
});

// 7. Approved weekly off
test("Approved weekly off blocks employee on configured day", () => {
  const result = check({
    availability: [
      {
        employeeId: "employee-1",
        availabilityType: "weekly_off",
        daysOfWeek: [1],
        startDate: new Date("2026-11-01T00:00:00.000Z"),
        endDate: new Date("2026-11-30T00:00:00.000Z"),
        isFullDay: true,
        status: "approved"
      }
    ]
  });

  assert.strictEqual(result.eligible, false);
});

// 8. Partial-day unavailability
test("Overlapping partial-day unavailability blocks employee", () => {
  const result = check({
    availability: [
      {
        employeeId: "employee-1",
        availabilityType: "unavailable",
        startDate: new Date("2026-11-23T00:00:00.000Z"),
        endDate: new Date("2026-11-23T00:00:00.000Z"),
        isFullDay: false,
        startTime: "13:00",
        endTime: "15:00",
        status: "approved"
      }
    ]
  });

  assert.strictEqual(result.eligible, false);
});

// 9. Overlapping shift
test("Existing overlapping shift is rejected", () => {
  const result = check({
    existingEntries: [
      {
        employeeId: "employee-1",
        workDate: new Date("2026-11-23T00:00:00.000Z"),
        startTime: "13:00",
        endTime: "21:00",
        crossesMidnight: false,
        allocatedHours: 8,
        status: "scheduled"
      }
    ]
  });

  assert.strictEqual(result.eligible, false);
  assert.ok(result.reasons.some(reason => reason.includes("overlapping shift")));
});

// 10. Daily capacity
test("Daily working-hour limit is enforced", () => {
  const result = check({
    existingEntries: [
      {
        employeeId: "employee-1",
        workDate: new Date("2026-11-23T00:00:00.000Z"),
        startTime: "00:00",
        endTime: "04:00",
        crossesMidnight: false,
        allocatedHours: 4,
        status: "scheduled"
      }
    ]
  });

  assert.strictEqual(result.eligible, false);
  assert.ok(result.reasons.some(reason => reason.includes("daily")));
});

// 11. Weekly capacity
test("Weekly working-hour limit is enforced", () => {
  const existingEntries = [
    "2026-11-23",
    "2026-11-24",
    "2026-11-25",
    "2026-11-26",
    "2026-11-27"
  ].map(date => ({
    employeeId: "employee-1",
    workDate: new Date(`${date}T00:00:00.000Z`),
    startTime: "09:00",
    endTime: "17:00",
    crossesMidnight: false,
    allocatedHours: 8,
    status: "scheduled"
  }));

  const result = check({ existingEntries });

  assert.strictEqual(result.eligible, false);
  assert.ok(result.reasons.some(reason => reason.includes("weekly")));
});

// 12. Rejected availability
test("Rejected or cancelled availability does not block employee", () => {
  const result = check({
    availability: [
      {
        employeeId: "employee-1",
        availabilityType: "leave",
        startDate: new Date("2026-11-23T00:00:00.000Z"),
        endDate: new Date("2026-11-23T00:00:00.000Z"),
        isFullDay: true,
        status: "rejected"
      },
      {
        employeeId: "employee-1",
        availabilityType: "leave",
        startDate: new Date("2026-11-23T00:00:00.000Z"),
        endDate: new Date("2026-11-23T00:00:00.000Z"),
        isFullDay: true,
        status: "cancelled"
      }
    ]
  });

  assert.strictEqual(result.eligible, true);
});

// ==========================================
// ADDITIONAL AVAILABILITY TESTS
// ==========================================

// 13. Weekly off on another weekday
test("Weekly off on another weekday does not block Monday", () => {
  const result = check({
    availability: [
      {
        employeeId: "employee-1",
        availabilityType: "weekly_off",
        daysOfWeek: [2],
        startDate: new Date("2026-11-01T00:00:00.000Z"),
        endDate: new Date("2026-11-30T00:00:00.000Z"),
        isFullDay: true,
        status: "approved"
      }
    ]
  });

  assert.strictEqual(result.eligible, true);
});

// 14. Leave outside the shift date
test("Approved leave outside the shift date does not block employee", () => {
  const result = check({
    availability: [
      {
        employeeId: "employee-1",
        availabilityType: "leave",
        startDate: new Date("2026-11-24T00:00:00.000Z"),
        endDate: new Date("2026-11-25T00:00:00.000Z"),
        isFullDay: true,
        status: "approved"
      }
    ]
  });

  assert.strictEqual(result.eligible, true);
});

// 15. Partial unavailability without overlap
test("Non-overlapping partial-day unavailability does not block employee", () => {
  const result = check({
    availability: [
      {
        employeeId: "employee-1",
        availabilityType: "unavailable",
        startDate: new Date("2026-11-23T00:00:00.000Z"),
        endDate: new Date("2026-11-23T00:00:00.000Z"),
        isFullDay: false,
        startTime: "18:00",
        endTime: "20:00",
        status: "approved"
      }
    ]
  });

  assert.strictEqual(result.eligible, true);
});

// 16. Availability starts exactly when shift ends
test("Unavailability starting at shift end does not block employee", () => {
  const result = check({
    availability: [
      {
        employeeId: "employee-1",
        availabilityType: "unavailable",
        startDate: new Date("2026-11-23T00:00:00.000Z"),
        endDate: new Date("2026-11-23T00:00:00.000Z"),
        isFullDay: false,
        startTime: "17:00",
        endTime: "19:00",
        status: "approved"
      }
    ]
  });

  assert.strictEqual(result.eligible, true);
});

// 17. Multi-day leave
test("Multi-day approved leave blocks employee on an included date", () => {
  const result = check({
    availability: [
      {
        employeeId: "employee-1",
        availabilityType: "leave",
        startDate: new Date("2026-11-22T00:00:00.000Z"),
        endDate: new Date("2026-11-24T00:00:00.000Z"),
        isFullDay: true,
        status: "approved"
      }
    ]
  });

  assert.strictEqual(result.eligible, false);
});

// ==========================================
// ADDITIONAL ASSIGNMENT TESTS
// ==========================================

// 18. Inactive assignment
test("Inactive primary assignment is rejected", () => {
  const result = check({
    assignments: [
      {
        ...assignment,
        isActive: false
      }
    ]
  });

  assert.strictEqual(result.eligible, false);
});

// 19. Assignment starts after shift date
test("Future assignment is rejected for an earlier shift", () => {
  const result = check({
    assignments: [
      {
        ...assignment,
        effectiveFrom: new Date("2026-11-24T00:00:00.000Z")
      }
    ]
  });

  assert.strictEqual(result.eligible, false);
});

// 20. Expired assignment
test("Expired assignment is rejected", () => {
  const result = check({
    assignments: [
      {
        ...assignment,
        effectiveUntil: new Date("2026-11-22T00:00:00.000Z")
      }
    ]
  });

  assert.strictEqual(result.eligible, false);
});

// 21. Wrong brand
test("Assignment for another brand is rejected", () => {
  const result = check({
    assignments: [
      {
        ...assignment,
        brandId: "brand-2"
      }
    ]
  });

  assert.strictEqual(result.eligible, false);
});

// 22. Wrong process
test("Assignment for another process is rejected", () => {
  const result = check({
    assignments: [
      {
        ...assignment,
        processId: "process-2"
      }
    ]
  });

  assert.strictEqual(result.eligible, false);
});

// 23. Object-based process capability
test("Object-based process capability is recognized", () => {
  const result = check({
    employee: {
      ...employee,
      processCapabilities: [
        {
          process: "process-1",
          proficiency: "advanced"
        }
      ]
    }
  });

  assert.strictEqual(result.eligible, true);
});

// ==========================================
// ADDITIONAL CAPACITY TESTS
// ==========================================

// 24. Cancelled existing entry
test("Cancelled existing entry does not count toward capacity", () => {
  const result = check({
    existingEntries: [
      {
        employeeId: "employee-1",
        workDate: new Date("2026-11-23T00:00:00.000Z"),
        startTime: "00:00",
        endTime: "08:00",
        crossesMidnight: false,
        allocatedHours: 8,
        status: "cancelled"
      }
    ]
  });

  assert.strictEqual(result.eligible, true);
});


// 25. Shifts touching but insufficient rest
test("Shifts touching at 09:00 do not overlap but violate minimum rest", () => {
  const result = check({
    employee: {
      ...employee,
      maxDailyHours: 16
    },
    existingEntries: [
      {
        employeeId: "employee-1",
        workDate: new Date("2026-11-23T00:00:00.000Z"),
        startTime: "01:00",
        endTime: "09:00",
        crossesMidnight: false,
        allocatedHours: 8,
        status: "scheduled"
      }
    ]
  });

  assert.strictEqual(result.eligible, false);

  assert.ok(
    !result.reasons.some(reason =>
      reason.includes("overlapping shift")
    )
  );

  assert.ok(
    result.reasons.some(reason =>
      reason.includes("11 hours of rest")
    )
  );
});



// 26. Overnight overlapping shift
test("Overnight shift overlapping the following date is rejected", () => {
  const result = check({
    slot: {
      ...slot,
      startTime: "22:00",
      endTime: "06:00",
      crossesMidnight: true,
      allocatedHours: 8
    },
    existingEntries: [
      {
        employeeId: "employee-1",
        workDate: new Date("2026-11-24T00:00:00.000Z"),
        startTime: "02:00",
        endTime: "10:00",
        crossesMidnight: false,
        allocatedHours: 8,
        status: "scheduled"
      }
    ]
  });

  assert.strictEqual(result.eligible, false);
  assert.ok(result.reasons.some(reason => reason.includes("overlapping shift")));
});

// 27. Monday-to-Sunday weekly boundary
test("Previous Sunday hours do not count toward the new Monday week", () => {
  const result = check({
    existingEntries: [
      {
        employeeId: "employee-1",
        workDate: new Date("2026-11-22T00:00:00.000Z"),
        startTime: "09:00",
        endTime: "17:00",
        crossesMidnight: false,
        allocatedHours: 8,
        status: "scheduled"
      }
    ]
  });

  assert.strictEqual(result.eligible, true);
});


// ==========================================
// MINIMUM REST PERIOD TESTS
// ==========================================

// 28. Exactly 11 hours of rest
test("Exactly 11 hours of rest is allowed", () => {
  const result = check({
    existingEntries: [
      {
        employeeId: "employee-1",
        workDate: new Date("2026-11-22T00:00:00.000Z"),
        startTime: "14:00",
        endTime: "22:00",
        crossesMidnight: false,
        allocatedHours: 8,
        status: "scheduled"
      }
    ]
  });

  assert.strictEqual(result.eligible, true);
});

// 29. Less than 11 hours of rest
test("10 hours of rest is rejected", () => {
  const result = check({
    existingEntries: [
      {
        employeeId: "employee-1",
        workDate: new Date("2026-11-22T00:00:00.000Z"),
        startTime: "15:00",
        endTime: "23:00",
        crossesMidnight: false,
        allocatedHours: 8,
        status: "scheduled"
      }
    ]
  });

  assert.strictEqual(result.eligible, false);

  assert.ok(
    result.reasons.some(reason =>
      reason.includes("11 hours of rest")
    )
  );
});

// 30. More than 11 hours of rest
test("12 hours of rest is allowed", () => {
  const result = check({
    existingEntries: [
      {
        employeeId: "employee-1",
        workDate: new Date("2026-11-22T00:00:00.000Z"),
        startTime: "13:00",
        endTime: "21:00",
        crossesMidnight: false,
        allocatedHours: 8,
        status: "scheduled"
      }
    ]
  });

  assert.strictEqual(result.eligible, true);
});

// 31. Existing shift happens after proposed shift
test("Exactly 11 hours before a future shift is allowed", () => {
  const result = check({
    existingEntries: [
      {
        employeeId: "employee-1",
        workDate: new Date("2026-11-24T00:00:00.000Z"),
        startTime: "04:00",
        endTime: "12:00",
        crossesMidnight: false,
        allocatedHours: 8,
        status: "scheduled"
      }
    ]
  });

  assert.strictEqual(result.eligible, true);
});

// 32. Insufficient rest before a future shift
test("10 hours before a future shift is rejected", () => {
  const result = check({
    existingEntries: [
      {
        employeeId: "employee-1",
        workDate: new Date("2026-11-24T00:00:00.000Z"),
        startTime: "03:00",
        endTime: "11:00",
        crossesMidnight: false,
        allocatedHours: 8,
        status: "scheduled"
      }
    ]
  });

  assert.strictEqual(result.eligible, false);

  assert.ok(
    result.reasons.some(reason =>
      reason.includes("11 hours of rest")
    )
  );
});

// 33. Rest after an overnight proposed shift
test("Insufficient rest after an overnight shift is rejected", () => {
  const result = check({
    slot: {
      ...slot,
      startTime: "22:00",
      endTime: "06:00",
      crossesMidnight: true,
      allocatedHours: 8
    },
    existingEntries: [
      {
        employeeId: "employee-1",
        workDate: new Date("2026-11-24T00:00:00.000Z"),
        startTime: "16:00",
        endTime: "20:00",
        crossesMidnight: false,
        allocatedHours: 4,
        status: "scheduled"
      }
    ]
  });

  assert.strictEqual(result.eligible, false);

  assert.ok(
    result.reasons.some(reason =>
      reason.includes("11 hours of rest")
    )
  );
});



// ==========================================
// MAXIMUM CONSECUTIVE WORKING DAYS TESTS
// ==========================================

// Helper: create an existing scheduled shift.
const createWorkingEntry = (date) => ({
  employeeId: "employee-1",
  workDate: new Date(`${date}T00:00:00.000Z`),
  startTime: "09:00",
  endTime: "17:00",
  crossesMidnight: false,
  allocatedHours: 8,
  status: "scheduled"
});

// 34. Six consecutive days are allowed.
test("Six consecutive working days are allowed", () => {
  const existingEntries = [
    "2026-11-18",
    "2026-11-19",
    "2026-11-20",
    "2026-11-21",
    "2026-11-22"
  ].map(createWorkingEntry);

  const result = check({
    employee: {
      ...employee,
      maxWeeklyHours: 100
    },
    existingEntries
  });

  assert.strictEqual(result.eligible, true);
});

// 35. Seventh consecutive day is rejected.
test("Seventh consecutive working day is rejected", () => {
  const existingEntries = [
    "2026-11-17",
    "2026-11-18",
    "2026-11-19",
    "2026-11-20",
    "2026-11-21",
    "2026-11-22"
  ].map(createWorkingEntry);

  const result = check({
    employee: {
      ...employee,
      maxWeeklyHours: 100
    },
    existingEntries
  });

  assert.strictEqual(result.eligible, false);

  assert.ok(
    result.reasons.some(reason =>
      reason.includes("6 consecutive days")
    )
  );
});

// 36. Sunday counts as a working day.
test("Sunday counts toward consecutive working days", () => {
  const existingEntries = [
    "2026-11-23",
    "2026-11-24",
    "2026-11-25",
    "2026-11-26",
    "2026-11-27",
    "2026-11-28"
  ].map(createWorkingEntry);

  const result = check({
    employee: {
      ...employee,
      maxWeeklyHours: 100
    },
    slot: {
      ...slot,
      workDate: new Date("2026-11-29T00:00:00.000Z")
    },
    existingEntries
  });

  assert.strictEqual(result.eligible, false);

  assert.ok(
    result.reasons.some(reason =>
      reason.includes("6 consecutive days")
    )
  );
});

// 37. Multiple shifts on one date count as one working day.
test("Multiple shifts on the same date count as one working day", () => {
  const existingEntries = [
    "2026-11-18",
    "2026-11-19",
    "2026-11-20",
    "2026-11-21",
    "2026-11-22"
  ].map(createWorkingEntry);

  // Add another shift on an already counted date.
  existingEntries.push({
    ...createWorkingEntry("2026-11-20"),
    startTime: "20:00",
    endTime: "22:00",
    allocatedHours: 2
  });

  const result = check({
    employee: {
      ...employee,
      maxWeeklyHours: 100
    },
    existingEntries
  });

  assert.strictEqual(result.eligible, true);
});

// 38. A day off breaks the consecutive streak.
test("A day off resets the consecutive working-day count", () => {
  const existingEntries = [
    "2026-11-17",
    "2026-11-18",
    "2026-11-19",
    "2026-11-20"
  ].map(createWorkingEntry);

  // November 21 and 22 have no shifts.
  const result = check({ existingEntries });

  assert.strictEqual(result.eligible, true);
});

// 39. Future shifts are also considered.
test("Future consecutive working days are considered", () => {
  const existingEntries = [
    "2026-11-24",
    "2026-11-25",
    "2026-11-26",
    "2026-11-27",
    "2026-11-28",
    "2026-11-29"
  ].map(createWorkingEntry);

  const result = check({
    employee: {
      ...employee,
      maxWeeklyHours: 100
    },
    existingEntries
  });

  assert.strictEqual(result.eligible, false);

  assert.ok(
    result.reasons.some(reason =>
      reason.includes("6 consecutive days")
    )
  );
});

// ==========================================
// RUN TESTS
// ==========================================

const runTests = () => {
  let passed = 0;
  let failed = 0;

  console.log("\n========== EMPLOYEE ELIGIBILITY SERVICE TESTS ==========\n");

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
    console.log("\n🎉 ALL EMPLOYEE ELIGIBILITY TESTS PASSED!");
  } else {
    console.log("\n⚠️ SOME TESTS FAILED. Fix them before proceeding.");
    process.exitCode = 1;
  }
};

runTests();
