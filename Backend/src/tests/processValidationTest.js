
import { Process } from "../models/index.js";

const testValidation = async (testName, data, shouldPass) => {
  try {
    await new Process(data).validate();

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

const baseProcess = {
  processName: "Customer Support",
  processCode: "PROC001",
  description: "Handles customer queries",
  isActive: true
};

const runTests = async () => {
  console.log("\n========== PROCESS VALIDATION TESTS ==========\n");

  await testValidation("Valid process", { ...baseProcess }, true);

  await testValidation(
    "Process without process name",
    { ...baseProcess, processName: undefined },
    false
  );

  await testValidation(
    "Process without process code",
    { ...baseProcess, processCode: undefined },
    false
  );

  await testValidation(
    "Process with empty process name",
    { ...baseProcess, processName: "   " },
    false
  );

  await testValidation(
    "Process with empty process code",
    { ...baseProcess, processCode: "   " },
    false
  );

  await testValidation(
    "Process with inactive status",
    { ...baseProcess, isActive: false },
    true
  );

  console.log("\n========== PROCESS TESTS COMPLETED ==========\n");
};

runTests();
