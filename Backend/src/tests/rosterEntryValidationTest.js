
import mongoose from "mongoose";
import { RosterEntry } from "../models/index.js";

const testValidation = async (testName, entryData, shouldPass) => {
  try {
    await new RosterEntry(entryData).validate();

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

const baseEntry = {
  rosterId: new mongoose.Types.ObjectId(),
  employeeId: new mongoose.Types.ObjectId(),
  brandId: new mongoose.Types.ObjectId(),
  processId: new mongoose.Types.ObjectId(),
  workDate: new Date("2026-11-05T00:00:00.000Z"),
  shiftName: "Morning",
  startTime: "09:00",
  endTime: "17:00",
  allocatedHours: 8
};

const runTests = async () => {
  console.log("\n========== ROSTER ENTRY VALIDATION TESTS ==========\n");

  await testValidation(
    "Valid roster entry",
    { ...baseEntry },
    true
  );

  await testValidation(
    "Invalid start time",
    { ...baseEntry, startTime: "25:00" },
    false
  );

  await testValidation(
    "Invalid end time",
    { ...baseEntry, endTime: "17:75" },
    false
  );

  await testValidation(
    "Zero allocated hours",
    { ...baseEntry, allocatedHours: 0 },
    false
  );

  await testValidation(
    "Invalid allocation type",
    { ...baseEntry, allocationType: "temporary_backup" },
    false
  );

  await testValidation(
    "Invalid entry status",
    { ...baseEntry, status: "pending" },
    false
  );

  console.log("\n========== ROSTER ENTRY TESTS COMPLETED ==========\n");
};

runTests();
