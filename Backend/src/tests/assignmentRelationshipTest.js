
import dotenv from "dotenv";
import path from "path";
import mongoose from "mongoose";
import { fileURLToPath } from "url";

import connectDB from "../config/db.js";

import {
  Employee,
  Brand,
  Process,
  Assignment
} from "../models/index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({
  path: path.resolve(__dirname, "../../.env")
});

const testAssignmentRelationship = async () => {
  let employeeId = null;
  let brandId = null;
  let processId = null;
  let assignmentId = null;

  try {
    await connectDB(true);

    // 1. CREATE EMPLOYEE
    const employee = await Employee.create({
      employeeCode: `TEST-${Date.now()}`,
      fullName: "Assignment Test Employee"
    });

    employeeId = employee._id;

    // 2. CREATE BRAND
    const brand = await Brand.create({
      brandName: "Test Brand",
      brandCode: `TEST-${Date.now()}`
    });

    brandId = brand._id;

    // 3. CREATE PROCESS
    const process = await Process.create({
      processName: "Customer Support",
      processCode: `SUP-${Date.now()}`
    });

    processId = process._id;

    console.log("✅ Employee, Brand and Process created");

    // 4. CREATE ASSIGNMENT
    const assignment = await Assignment.create({
      employeeId: employee._id,
      brandId: brand._id,
      processId: process._id,
      allocationPercentage: 100,
      assignmentType: "primary",
      effectiveFrom: new Date()
    });

    assignmentId = assignment._id;

    console.log("✅ Assignment created");

    // 5. POPULATE ALL THREE RELATIONSHIPS
    const result = await Assignment.findById(assignment._id)
      .populate("employeeId")
      .populate("brandId")
      .populate("processId");

    console.log("\n========== ASSIGNMENT RESULT ==========");

    console.log("Employee:", result.employeeId.fullName);
    console.log("Brand:", result.brandId.brandName);
    console.log("Process:", result.processId.processName);
    console.log("Allocation:", result.allocationPercentage + "%");
    console.log("Type:", result.assignmentType);

    if (
      !result.employeeId ||
      !result.brandId ||
      !result.processId
    ) {
      throw new Error("One or more relationships failed");
    }

    console.log("\n✅ ASSIGNMENT RELATIONSHIP TEST PASSED");

  } catch (error) {
    console.error("❌ TEST FAILED:", error.message);
    process.exitCode = 1;

  } finally {
    if (mongoose.connection.readyState === 1) {
      if (assignmentId) {
        await Assignment.deleteOne({ _id: assignmentId });
      }

      if (employeeId) {
        await Employee.deleteOne({ _id: employeeId });
      }

      if (brandId) {
        await Brand.deleteOne({ _id: brandId });
      }

      if (processId) {
        await Process.deleteOne({ _id: processId });
      }

      console.log("Temporary test records cleaned up.");

      await mongoose.disconnect();
      console.log("MongoDB connection closed.");
    }
  }
};

testAssignmentRelationship();
