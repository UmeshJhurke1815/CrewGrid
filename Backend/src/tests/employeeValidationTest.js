
import mongoose from "mongoose";
import { Employee } from "../models/index.js";

const testValidation = async (testName, data, shouldPass) => {
  try {
    await new Employee(data).validate();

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

const baseEmployee = {
  employeeCode: "EMP001",
  fullName: "Test Employee",
  maxDailyHours: 8,
  maxWeeklyHours: 40,
  employmentStatus: "active",
  timezone: "Asia/Kolkata"
};

const runTests = async () => {
  console.log("\n========== EMPLOYEE VALIDATION TESTS ==========\n");

  await testValidation(
    "Valid employee",
    { ...baseEmployee },
    true
  );

  await testValidation(
    "Employee without employee code",
    {
      ...baseEmployee,
      employeeCode: undefined
    },
    false
  );

  await testValidation(
    "Employee without full name",
    {
      ...baseEmployee,
      fullName: undefined
    },
    false
  );

  await testValidation(
    "Employee with invalid employment status",
    {
      ...baseEmployee,
      employmentStatus: "working"
    },
    false
  );

  await testValidation(
    "Employee with daily hours above 24",
    {
      ...baseEmployee,
      maxDailyHours: 25
    },
    false
  );

  await testValidation(
    "Employee with weekly hours above 168",
    {
      ...baseEmployee,
      maxWeeklyHours: 170
    },
    false
  );

  await testValidation(
    "Employee with invalid proficiency",
    {
      ...baseEmployee,
      processCapabilities: [
        {
          process: new mongoose.Types.ObjectId(),
          proficiency: "expert"
        }
      ]
    },
    false
  );

  await testValidation(
    "Employee with valid process capability",
    {
      ...baseEmployee,
      processCapabilities: [
        {
          process: new mongoose.Types.ObjectId(),
          proficiency: "advanced"
        }
      ]
    },
    true
  );

  await testValidation(
    "Employee without a user account",
    {
      ...baseEmployee,
      userId: null
    },
    true
  );

  console.log("\n========== EMPLOYEE TESTS COMPLETED ==========\n");
};

runTests();
