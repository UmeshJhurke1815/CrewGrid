
import mongoose from "mongoose";
import { Roster } from "../models/index.js";

const testValidation = async (testName, rosterData, shouldPass) => {
  try {
    await new Roster(rosterData).validate();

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

const baseRoster = {
  rosterName: "November 2026 Roster",
  month: 11,
  year: 2026,
  periodStart: new Date("2026-11-01T00:00:00.000Z"),
  periodEnd: new Date("2026-11-30T00:00:00.000Z"),
  generatedBy: new mongoose.Types.ObjectId()
};

const runTests = async () => {
  console.log("\n========== ROSTER VALIDATION TESTS ==========\n");

  await testValidation(
    "Valid November 2026 roster",
    { ...baseRoster },
    true
  );

  await testValidation(
    "Roster with invalid month",
    { ...baseRoster, month: 13 },
    false
  );

  await testValidation(
    "Roster starting after first day",
    {
      ...baseRoster,
      periodStart: new Date("2026-11-02T00:00:00.000Z")
    },
    false
  );

  await testValidation(
    "Roster ending before last day",
    {
      ...baseRoster,
      periodEnd: new Date("2026-11-29T00:00:00.000Z")
    },
    false
  );

  await testValidation(
    "Roster with incorrect month dates",
    {
      ...baseRoster,
      month: 10
    },
    false
  );

  console.log("\n========== ROSTER TESTS COMPLETED ==========\n");
};

runTests();
