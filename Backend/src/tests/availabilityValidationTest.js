
import mongoose from "mongoose";
import { Availability } from "../models/index.js";

const testValidation = async (testName, data, shouldPass) => {
  try {
    await new Availability(data).validate();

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

const baseAvailability = {
  employeeId: new mongoose.Types.ObjectId(),
  availabilityType: "leave",
  startDate: new Date("2026-11-10T00:00:00.000Z"),
  endDate: new Date("2026-11-12T00:00:00.000Z")
};

const runTests = async () => {
  console.log("\n========== AVAILABILITY VALIDATION TESTS ==========\n");

  await testValidation(
    "Valid full-day leave",
    { ...baseAvailability },
    true
  );

  await testValidation(
    "Valid weekly off",
    {
      ...baseAvailability,
      availabilityType: "weekly_off",
      daysOfWeek: [0, 6]
    },
    true
  );

  await testValidation(
    "Weekly off with invalid weekday",
    {
      ...baseAvailability,
      availabilityType: "weekly_off",
      daysOfWeek: [0, 8]
    },
    false
  );

  await testValidation(
    "Weekly off with duplicate weekdays",
    {
      ...baseAvailability,
      availabilityType: "weekly_off",
      daysOfWeek: [0, 0]
    },
    false
  );

  await testValidation(
    "Leave with end date before start date",
    {
      ...baseAvailability,
      endDate: new Date("2026-11-09T00:00:00.000Z")
    },
    false
  );

  await testValidation(
    "Partial-day unavailability with valid times",
    {
      ...baseAvailability,
      availabilityType: "unavailable",
      isFullDay: false,
      startTime: "10:00",
      endTime: "14:00"
    },
    true
  );

  await testValidation(
    "Partial-day unavailability with end time before start time",
    {
      ...baseAvailability,
      availabilityType: "unavailable",
      isFullDay: false,
      startTime: "14:00",
      endTime: "10:00"
    },
    false
  );

  await testValidation(
    "Partial-day unavailability without time fields",
    {
      ...baseAvailability,
      availabilityType: "unavailable",
      isFullDay: false
    },
    false
  );

  await testValidation(
    "Invalid availability status",
    {
      ...baseAvailability,
      status: "completed"
    },
    false
  );

  console.log("\n========== AVAILABILITY TESTS COMPLETED ==========\n");
};

runTests();
