
import mongoose from "mongoose";
import { Assignment } from "../models/index.js";

const testValidation = async (testName, data, shouldPass) => {
  try {
    await new Assignment(data).validate();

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

const baseAssignment = {
  employeeId: new mongoose.Types.ObjectId(),
  brandId: new mongoose.Types.ObjectId(),
  processId: new mongoose.Types.ObjectId(),
  allocationPercentage: 50,
  assignmentType: "primary",
  effectiveFrom: new Date("2026-11-01T00:00:00.000Z"),
  effectiveUntil: new Date("2026-11-30T00:00:00.000Z")
};

const runTests = async () => {
  console.log("\n========== ASSIGNMENT VALIDATION TESTS ==========\n");

  await testValidation(
    "Valid primary assignment",
    { ...baseAssignment },
    true
  );

  await testValidation(
    "Valid backup assignment",
    {
      ...baseAssignment,
      assignmentType: "backup"
    },
    true
  );

  await testValidation(
    "Allocation percentage above 100",
    {
      ...baseAssignment,
      allocationPercentage: 120
    },
    false
  );

  await testValidation(
    "Allocation percentage below 1",
    {
      ...baseAssignment,
      allocationPercentage: 0
    },
    false
  );

  await testValidation(
    "Invalid assignment type",
    {
      ...baseAssignment,
      assignmentType: "temporary"
    },
    false
  );

  await testValidation(
    "Effective until before effective from",
    {
      ...baseAssignment,
      effectiveUntil: new Date("2026-10-31T00:00:00.000Z")
    },
    false
  );

  await testValidation(
    "Assignment without effective start date",
    {
      ...baseAssignment,
      effectiveFrom: undefined
    },
    false
  );

  await testValidation(
    "Assignment without effective end date",
    {
      ...baseAssignment,
      effectiveUntil: null
    },
    true
  );

  console.log("\n========== ASSIGNMENT TESTS COMPLETED ==========\n");
};

runTests();
