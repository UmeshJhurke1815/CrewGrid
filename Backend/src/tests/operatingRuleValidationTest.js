
import mongoose from "mongoose";
import { OperatingRule } from "../models/index.js";

const testValidation = async (testName, data, shouldPass) => {
  try {
    await new OperatingRule(data).validate();

    if (shouldPass) {
      console.log(`✅ PASSED: ${testName}`);
    } else {
      console.log(`❌ FAILED: ${testName} was accepted unexpectedly`);
    }
  } catch (error) {
    if (error.name === "ValidationError") {
      if (!shouldPass) {
        console.log(`✅ PASSED: ${testName} was rejected correctly`);
      } else {
        console.log(`❌ FAILED: ${testName} was rejected unexpectedly`);
        console.log(error.message);
      }
    } else {
      console.log(`⚠️ ERROR: ${testName}`, error.message);
    }
  }
};

const baseRule = {
  brandId: new mongoose.Types.ObjectId(),
  processId: new mongoose.Types.ObjectId(),

  operatingDays: [1, 2, 3, 4, 5],

  shifts: [
    {
      shiftName: "Morning",
      startTime: "09:00",
      endTime: "17:00"
    },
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
      shiftName: "Morning",
      minimumEmployees: 2
    }
  ]
};

const runTests = async () => {
  console.log("\n========== OPERATING RULE VALIDATION TESTS ==========\n");

  await testValidation(
    "Valid operating rule",
    { ...baseRule },
    true
  );

  await testValidation(
    "Operating rule with invalid weekday",
    {
      ...baseRule,
      operatingDays: [1, 2, 8]
    },
    false
  );

  await testValidation(
    "Operating rule with duplicate weekdays",
    {
      ...baseRule,
      operatingDays: [1, 2, 2]
    },
    false
  );

  await testValidation(
    "Operating rule without shifts",
    {
      ...baseRule,
      shifts: []
    },
    false
  );

  await testValidation(
    "Operating rule with duplicate shift names",
    {
      ...baseRule,
      shifts: [
        {
          shiftName: "Morning",
          startTime: "09:00",
          endTime: "17:00"
        },
        {
          shiftName: "morning",
          startTime: "10:00",
          endTime: "18:00"
        }
      ]
    },
    false
  );

  await testValidation(
    "Operating rule with invalid shift time",
    {
      ...baseRule,
      shifts: [
        {
          shiftName: "Morning",
          startTime: "25:00",
          endTime: "17:00"
        }
      ]
    },
    false
  );

  await testValidation(
    "Staffing requirement on non-operating day",
    {
      ...baseRule,
      staffingRequirements: [
        {
          dayOfWeek: 0,
          shiftName: "Morning",
          minimumEmployees: 2
        }
      ]
    },
    false
  );

  await testValidation(
    "Staffing requirement with nonexistent shift",
    {
      ...baseRule,
      staffingRequirements: [
        {
          dayOfWeek: 1,
          shiftName: "Evening",
          minimumEmployees: 2
        }
      ]
    },
    false
  );

  await testValidation(
    "Staffing requirement with zero employees",
    {
      ...baseRule,
      staffingRequirements: [
        {
          dayOfWeek: 1,
          shiftName: "Morning",
          minimumEmployees: 0
        }
      ]
    },
    false
  );

  console.log("\n========== OPERATING RULE TESTS COMPLETED ==========\n");
};

runTests();
