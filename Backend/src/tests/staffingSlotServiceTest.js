
import assert from "assert";

import {
  generateStaffingSlots
} from "../services/roster/staffingSlotService.js";

const brandA = {
  _id: "brand-a",
  country: "IN",
  region: "MH"
};

const brandB = {
  _id: "brand-b",
  country: "IN",
  region: "GJ"
};

const createRule = (overrides = {}) => ({
  _id: "rule-1",
  brandId: "brand-a",
  processId: "process-1",

  operatingDays: [1, 2, 3, 4, 5],

  operatesOnPublicHolidays: false,

  shifts: [
    {
      shiftName: "Morning",
      startTime: "09:00",
      endTime: "17:00",
      crossesMidnight: false
    }
  ],

  staffingRequirements: [
    {
      dayOfWeek: 1,
      shiftName: "Morning",
      minimumEmployees: 2
    }
  ],

  ...overrides
});

const generate = ({
  operatingRules = [createRule()],
  brands = [brandA],
  publicHolidays = [],
  periodStart = "2026-11-23T00:00:00.000Z",
  periodEnd = "2026-11-27T00:00:00.000Z"
} = {}) => {
  return generateStaffingSlots({
    periodStart,
    periodEnd,
    operatingRules,
    brands,
    publicHolidays
  });
};

const tests = [];

const test = (name, callback) => {
  tests.push({ name, callback });
};

// Test 1
test("Two employees required on Monday produce two slots", () => {
  const slots = generate();

  assert.strictEqual(slots.length, 2);
  assert.strictEqual(slots[0].slotNumber, 1);
  assert.strictEqual(slots[1].slotNumber, 2);
  assert.strictEqual(slots[0].shiftName, "Morning");
  assert.strictEqual(slots[0].allocatedHours, 8);
});

// Test 2
test("Days without staffing requirements produce no slots", () => {
  const slots = generate({
    operatingRules: [
      createRule({
        staffingRequirements: [
          {
            dayOfWeek: 2,
            shiftName: "Morning",
            minimumEmployees: 1
          }
        ]
      })
    ]
  });

  assert.strictEqual(slots.length, 1);
  assert.strictEqual(slots[0].dayOfWeek, 2);
});

// Test 3
test("Public holidays are excluded when holiday operation is disabled", () => {
  const slots = generate({
    publicHolidays: [
      {
        holidayName: "Test Holiday",
        holidayDate: new Date("2026-11-23T00:00:00.000Z"),
        country: "IN",
        region: null
      }
    ]
  });

  assert.strictEqual(slots.length, 0);
});

// Test 4
test("Regional holidays affect only matching brands", () => {
  const ruleB = createRule({
    _id: "rule-2",
    brandId: "brand-b",
    processId: "process-2"
  });

  const slots = generate({
    operatingRules: [createRule(), ruleB],
    brands: [brandA, brandB],
    publicHolidays: [
      {
        holidayName: "Maharashtra Holiday",
        holidayDate: new Date("2026-11-23T00:00:00.000Z"),
        country: "IN",
        region: "MH"
      }
    ]
  });

  // Brand A is on holiday. Brand B still needs two slots.
  assert.strictEqual(slots.length, 2);

  assert.ok(
    slots.every(
      (slot) => String(slot.brandId) === "brand-b"
    )
  );
});

// Test 5
test("Overnight shifts calculate duration correctly", () => {
  const slots = generate({
    operatingRules: [
      createRule({
        shifts: [
          {
            shiftName: "Night",
            startTime: "22:00",
            endTime: "06:00",
            crossesMidnight: true
          }
        ],
        staffingRequirements: [
          {
            dayOfWeek: 1,
            shiftName: "Night",
            minimumEmployees: 1
          }
        ]
      })
    ]
  });

  assert.strictEqual(slots.length, 1);
  assert.strictEqual(slots[0].allocatedHours, 8);
});

// Test 6
test("Missing operating rules are rejected", () => {
  assert.throws(
    () => generate({ operatingRules: [] }),
    /At least one operating rule/
  );
});

// Test 7
test("Missing brand reference is rejected", () => {
  assert.throws(
    () => generate({ brands: [] }),
    /Brand not found/
  );
});

// Test 8
test("Invalid staffing requirements are rejected", () => {
  assert.throws(
    () =>
      generate({
        operatingRules: [
          createRule({
            staffingRequirements: [
              {
                dayOfWeek: 1,
                shiftName: "Morning",
                minimumEmployees: -1
              }
            ]
          })
        ]
      }),
    /Invalid minimum employee requirement/
  );
});

// Test 9
test("Public holidays are included when holiday operation is enabled", () => {
  const slots = generate({
    operatingRules: [
      createRule({
        operatesOnPublicHolidays: true
      })
    ],
    publicHolidays: [
      {
        holidayName: "Test Holiday",
        holidayDate: new Date("2026-11-23T00:00:00.000Z"),
        country: "IN",
        region: null
      }
    ]
  });

  assert.strictEqual(slots.length, 2);

  assert.strictEqual(
    slots[0].workDate.toISOString(),
    "2026-11-23T00:00:00.000Z"
  );
});

// Test 10
test("Regional holidays are included when holiday operation is enabled", () => {
  const slots = generate({
    operatingRules: [
      createRule({
        operatesOnPublicHolidays: true
      }),
      createRule({
        _id: "rule-2",
        brandId: "brand-b",
        processId: "process-2",
        operatesOnPublicHolidays: false
      })
    ],
    brands: [brandA, brandB],
    publicHolidays: [
      {
        holidayName: "Maharashtra Holiday",
        holidayDate: new Date("2026-11-23T00:00:00.000Z"),
        country: "IN",
        region: "MH"
      }
    ]
  });

  // Brand A operates on its regional holiday.
  // Brand B is unaffected because the holiday is only for Maharashtra.
  assert.strictEqual(slots.length, 4);

  const brandASlots = slots.filter(
    (slot) => String(slot.brandId) === "brand-a"
  );

  const brandBSlots = slots.filter(
    (slot) => String(slot.brandId) === "brand-b"
  );

  assert.strictEqual(brandASlots.length, 2);
  assert.strictEqual(brandBSlots.length, 2);
});

// Run all tests
const runTests = () => {
  let passed = 0;
  let failed = 0;

  console.log("\n========== STAFFING SLOT SERVICE TESTS ==========\n");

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
    console.log("\n🎉 ALL STAFFING SLOT SERVICE TESTS PASSED!");
  } else {
    console.log("\n⚠️ SOME TESTS FAILED. Fix them before proceeding.");
    process.exitCode = 1;
  }
};

runTests();
