
import assert from "assert";

import {
  calculateWorkingDates
} from "../services/roster/rosterGenerationService.js";

let passed = 0;
let failed = 0;

const test = (name, callback) => {
  try {
    callback();
    passed++;
    console.log(`✅ PASSED: ${name}`);
  } catch (error) {
    failed++;
    console.log(`❌ FAILED: ${name}`);
    console.log("Reason:", error.message);
  }
};

console.log("\n========== WORKING DATE CALCULATION TESTS ==========\n");

// Test 1: Monday to Friday only.
test("Only Monday to Friday are included", () => {
  const result = calculateWorkingDates({
    periodStart: "2026-11-23",
    periodEnd: "2026-11-29",
    operatingDays: [1, 2, 3, 4, 5]
  });

  assert.strictEqual(result.length, 5);
});

// Test 2: Sunday is excluded.
test("Sunday is excluded when the process operates Monday to Saturday", () => {
  const result = calculateWorkingDates({
    periodStart: "2026-11-23",
    periodEnd: "2026-11-29",
    operatingDays: [1, 2, 3, 4, 5, 6]
  });

  assert.strictEqual(result.length, 6);
});

// Test 3: Public holiday is excluded.
test("Public holidays are excluded from working dates", () => {
  const result = calculateWorkingDates({
    periodStart: "2026-11-23",
    periodEnd: "2026-11-29",
    operatingDays: [1, 2, 3, 4, 5, 6],
    publicHolidays: [
      { holidayDate: "2026-11-25T00:00:00.000Z" }
    ]
  });

  assert.strictEqual(result.length, 5);
});

// Test 4: All seven days can be operating days.
test("All seven days are included when configured", () => {
  const result = calculateWorkingDates({
    periodStart: "2026-11-23",
    periodEnd: "2026-11-29",
    operatingDays: [0, 1, 2, 3, 4, 5, 6]
  });

  assert.strictEqual(result.length, 7);
});

// Test 5: Missing operating days are rejected.
test("Missing operating days are rejected", () => {
  assert.throws(
    () => calculateWorkingDates({
      periodStart: "2026-11-23",
      periodEnd: "2026-11-29",
      operatingDays: []
    }),
    /At least one operating day/
  );
});

// Test 6: Invalid operating day is rejected.
test("Invalid operating day is rejected", () => {
  assert.throws(
    () => calculateWorkingDates({
      periodStart: "2026-11-23",
      periodEnd: "2026-11-29",
      operatingDays: [1, 2, 8]
    }),
    /Operating days must be numbers/
  );
});

// Test 7: Invalid date range is rejected.
test("Start date after end date is rejected", () => {
  assert.throws(
    () => calculateWorkingDates({
      periodStart: "2026-11-29",
      periodEnd: "2026-11-23",
      operatingDays: [1, 2, 3, 4, 5]
    }),
    /cannot be after end date/
  );
});

// Test 8: Date range boundaries are included.
test("Start and end dates are included when they are operating days", () => {
  const result = calculateWorkingDates({
    periodStart: "2026-11-23",
    periodEnd: "2026-11-24",
    operatingDays: [1, 2]
  });

  assert.strictEqual(result.length, 2);
});

console.log("\n========== TEST SUMMARY ==========");
console.log(`Total Passed: ${passed}`);
console.log(`Total Failed: ${failed}`);

if (failed === 0) {
  console.log("\n🎉 ALL WORKING DATE TESTS PASSED!");
} else {
  process.exitCode = 1;
}
