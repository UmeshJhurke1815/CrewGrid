
import mongoose from "mongoose";

import {
  User,
  Employee,
  Assignment,
  OperatingRule,
  Roster
} from "../models/index.js";

const testValidation = async (testName, document) => {
  try {
    await document.validate();

    console.log(`❌ FAILED: ${testName} was accepted unexpectedly`);
  } catch (error) {
    if (error.name === "ValidationError") {
      console.log(`✅ PASSED: ${testName} was rejected correctly`);
    } else {
      console.log(`⚠️ ERROR: ${testName}`, error.message);
    }
  }
};

const testModels = async () => {
  console.log("\n========== SRMS VALIDATION TEST ==========\n");

  // Test 1: User without required email
  await testValidation(
    "User without email",
    new User({
      name: "Test User",
      passwordHash: "test123",
      role: "employee"
    })
  );

  // Test 2: Employee with invalid employment status
  await testValidation(
    "Employee with invalid employment status",
    new Employee({
      employeeCode: "EMP001",
      fullName: "Test Employee",
      employmentStatus: "working"
    })
  );

  // Test 3: Assignment with allocation above 100%
  await testValidation(
    "Assignment with allocation above 100%",
    new Assignment({
      employeeId: new mongoose.Types.ObjectId(),
      brandId: new mongoose.Types.ObjectId(),
      processId: new mongoose.Types.ObjectId(),
      allocationPercentage: 120,
      effectiveFrom: new Date()
    })
  );

  // Test 4: OperatingRule with invalid weekday
  await testValidation(
    "OperatingRule with invalid weekday",
    new OperatingRule({
      brandId: new mongoose.Types.ObjectId(),
      processId: new mongoose.Types.ObjectId(),
      operatingDays: [0, 1, 7],
      shifts: [
        {
          shiftName: "Morning",
          startTime: "09:00",
          endTime: "17:00"
        }
      ]
    })
  );

  // Test 5: Roster with invalid month
  await testValidation(
    "Roster with invalid month",
    new Roster({
      rosterName: "Test Roster",
      month: 13,
      year: 2026,
      periodStart: new Date("2026-12-01"),
      periodEnd: new Date("2026-12-31"),
      generatedBy: new mongoose.Types.ObjectId()
    })
  );

  console.log("\n========== VALIDATION TEST COMPLETED ==========\n");
};

testModels();
