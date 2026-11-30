
import mongoose from "mongoose";
import { Pod } from "../models/index.js";

const testValidation = async (testName, data, shouldPass) => {
  try {
    await new Pod(data).validate();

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

const basePod = {
  podName: "Development Pod",
  podCode: "POD001",
  podLeadId: new mongoose.Types.ObjectId(),
  description: "Handles software development",
  isActive: true
};

const runTests = async () => {
  console.log("\n========== POD VALIDATION TESTS ==========\n");

  await testValidation(
    "Valid pod",
    { ...basePod },
    true
  );

  await testValidation(
    "Pod without pod name",
    { ...basePod, podName: undefined },
    false
  );

  await testValidation(
    "Pod without pod code",
    { ...basePod, podCode: undefined },
    false
  );

  await testValidation(
    "Pod without pod lead",
    { ...basePod, podLeadId: undefined },
    false
  );

  await testValidation(
    "Pod with empty pod name",
    { ...basePod, podName: "   " },
    false
  );

  await testValidation(
    "Pod with inactive status",
    { ...basePod, isActive: false },
    true
  );

  console.log("\n========== POD TESTS COMPLETED ==========\n");
};

runTests();
