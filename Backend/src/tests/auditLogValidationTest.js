
import mongoose from "mongoose";
import { AuditLog } from "../models/index.js";

const testValidation = async (testName, data, shouldPass) => {
  try {
    await new AuditLog(data).validate();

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

const baseLog = {
  performedBy: new mongoose.Types.ObjectId(),
  action: "created",
  entityType: "Employee",
  entityId: new mongoose.Types.ObjectId(),
  oldValues: null,
  newValues: { fullName: "Test Employee" },
  description: "Employee record created"
};

const runTests = async () => {
  console.log("\n========== AUDIT LOG VALIDATION TESTS ==========\n");

  await testValidation("Valid audit log", { ...baseLog }, true);

  await testValidation(
    "Audit log without performedBy",
    { ...baseLog, performedBy: undefined },
    false
  );

  await testValidation(
    "Audit log without action",
    { ...baseLog, action: undefined },
    false
  );

  await testValidation(
    "Audit log with invalid action",
    { ...baseLog, action: "logged_in" },
    false
  );

  await testValidation(
    "Audit log without entity type",
    { ...baseLog, entityType: undefined },
    false
  );

  await testValidation(
    "Audit log without entity ID",
    { ...baseLog, entityId: undefined },
    false
  );

  await testValidation(
    "Audit log with empty entity type",
    { ...baseLog, entityType: "   " },
    false
  );

  await testValidation(
    "Audit log with roster published action",
    { ...baseLog, action: "roster_published" },
    true
  );

  console.log("\n========== AUDIT LOG TESTS COMPLETED ==========\n");
};

runTests();
