
import mongoose from "mongoose";
import { RosterConflict } from "../models/index.js";

const testValidation = async (testName, document, shouldPass) => {
  try {
    await document.validate();

    if (shouldPass) {
      console.log(`✅ PASSED: ${testName}`);
    } else {
      console.log(`❌ FAILED: ${testName} should have been rejected`);
    }
  } catch (error) {
    if (error.name === "ValidationError" && !shouldPass) {
      console.log(`✅ PASSED: ${testName} was rejected correctly`);
    } else {
      console.log(`❌ FAILED: ${testName}`, error.message);
    }
  }
};

const runTests = async () => {
  const baseData = {
    rosterId: new mongoose.Types.ObjectId(),
    conflictType: "coverage_gap",
    severity: "high",
    constraintType: "hard",
    conflictDate: new Date(),
    description: "Test conflict",
    status: "resolved"
  };

  // Test 1: Resolved conflict without resolver or date
  await testValidation(
    "Resolved conflict without resolver details",
    new RosterConflict(baseData),
    false
  );

  // Test 2: Resolved conflict with resolver and date
  await testValidation(
    "Resolved conflict with resolver details",
    new RosterConflict({
      ...baseData,
      resolvedBy: new mongoose.Types.ObjectId(),
      resolvedAt: new Date()
    }),
    true
  );

  console.log("\n========== ROSTER CONFLICT TESTS COMPLETED ==========\n");
};

runTests();
