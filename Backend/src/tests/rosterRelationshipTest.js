
import dotenv from "dotenv";
import path from "path";
import mongoose from "mongoose";
import { fileURLToPath } from "url";

import connectDB from "../config/db.js";

import {
  User,
  Employee,
  Brand,
  Process,
  Assignment,
  Roster,
  RosterEntry
} from "../models/index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({
  path: path.resolve(__dirname, "../../.env")
});

const testRosterRelationship = async () => {
  let userId = null;
  let employeeId = null;
  let brandId = null;
  let processId = null;
  let assignmentId = null;
  let rosterId = null;
  let rosterEntryId = null;

  try {
    await connectDB(true);

    // 1. CREATE USER
    const user = await User.create({
      name: "Roster Test Admin",
      email: `roster-test-${Date.now()}@example.com`,
      passwordHash: "dummy-test-hash",
      role: "admin"
    });

    userId = user._id;

    // 2. CREATE EMPLOYEE
    const employee = await Employee.create({
      employeeCode: `ROSTER-${Date.now()}`,
      fullName: "Roster Test Employee"
    });

    employeeId = employee._id;

    // 3. CREATE BRAND
    const brand = await Brand.create({
      brandName: "Roster Test Brand",
      brandCode: `RB-${Date.now()}`
    });

    brandId = brand._id;

    // 4. CREATE PROCESS
    const process = await Process.create({
      processName: "Roster Test Process",
      processCode: `RP-${Date.now()}`
    });

    processId = process._id;

    // 5. CREATE ASSIGNMENT
    const assignment = await Assignment.create({
      employeeId: employee._id,
      brandId: brand._id,
      processId: process._id,
      allocationPercentage: 100,
      assignmentType: "primary",
      effectiveFrom: new Date("2026-11-01")
    });

    assignmentId = assignment._id;

    // 6. CREATE ROSTER
    const roster = await Roster.create({
      rosterName: "November 2026 Test Roster",
      month: 11,
      year: 2026,
      periodStart: new Date("2026-11-01"),
      periodEnd: new Date("2026-11-30"),
      generatedBy: user._id
    });

    rosterId = roster._id;

    console.log("✅ User, Employee, Brand, Process, Assignment and Roster created");

    // 7. CREATE ROSTER ENTRY
    const rosterEntry = await RosterEntry.create({
      rosterId: roster._id,
      employeeId: employee._id,
      brandId: brand._id,
      processId: process._id,
      assignmentId: assignment._id,
      workDate: new Date("2026-11-05"),
      shiftName: "Morning",
      startTime: "09:00",
      endTime: "17:00",
      allocatedHours: 8,
      allocationType: "primary",
      source: "auto_generated"
    });

    rosterEntryId = rosterEntry._id;

    console.log("✅ Roster Entry created");

    // 8. POPULATE ALL RELATIONSHIPS
    const result = await RosterEntry.findById(rosterEntry._id)
      .populate("rosterId")
      .populate("employeeId")
      .populate("brandId")
      .populate("processId")
      .populate("assignmentId");

    console.log("\n========== ROSTER ENTRY RESULT ==========");

    console.log("Roster:", result.rosterId.rosterName);
    console.log("Employee:", result.employeeId.fullName);
    console.log("Brand:", result.brandId.brandName);
    console.log("Process:", result.processId.processName);
    console.log("Assignment Type:", result.assignmentId.assignmentType);
    console.log("Work Date:", result.workDate.toISOString().split("T")[0]);
    console.log("Shift:", result.shiftName);
    console.log("Allocated Hours:", result.allocatedHours);

    if (
      !result.rosterId ||
      !result.employeeId ||
      !result.brandId ||
      !result.processId ||
      !result.assignmentId
    ) {
      throw new Error("One or more roster relationships failed");
    }

    console.log("\n✅ ROSTER RELATIONSHIP TEST PASSED");

  } catch (error) {
    console.error("❌ TEST FAILED:", error.message);
    process.exitCode = 1;

  } finally {
    if (mongoose.connection.readyState === 1) {
      if (rosterEntryId) {
        await RosterEntry.deleteOne({ _id: rosterEntryId });
      }

      if (rosterId) {
        await Roster.deleteOne({ _id: rosterId });
      }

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

      if (userId) {
        await User.deleteOne({ _id: userId });
      }

      console.log("Temporary test records cleaned up.");

      await mongoose.disconnect();
      console.log("MongoDB connection closed.");
    }
  }
};

testRosterRelationship();
