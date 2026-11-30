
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
  RosterEntry,
  RosterConflict,
  AuditLog
} from "../models/index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({
  path: path.resolve(__dirname, "../../.env")
});

const testConflictAuditRelationships = async () => {
  let ids = {};

  try {
    await connectDB(true);

    // 1. CREATE USER
    const user = await User.create({
      name: "Conflict Test Admin",
      email: `conflict-test-${Date.now()}@example.com`,
      passwordHash: "dummy-test-hash",
      role: "admin"
    });
    ids.userId = user._id;

    // 2. CREATE EMPLOYEE
    const employee = await Employee.create({
      employeeCode: `CA-${Date.now()}`,
      fullName: "Conflict Test Employee"
    });
    ids.employeeId = employee._id;

    // 3. CREATE BRAND
    const brand = await Brand.create({
      brandName: "Conflict Test Brand",
      brandCode: `CB-${Date.now()}`
    });
    ids.brandId = brand._id;

    // 4. CREATE PROCESS
    const process = await Process.create({
      processName: "Conflict Test Process",
      processCode: `CP-${Date.now()}`
    });
    ids.processId = process._id;

    // 5. CREATE ASSIGNMENT
    const assignment = await Assignment.create({
      employeeId: employee._id,
      brandId: brand._id,
      processId: process._id,
      allocationPercentage: 100,
      assignmentType: "primary",
      effectiveFrom: new Date("2026-11-01")
    });
    ids.assignmentId = assignment._id;

    // 6. CREATE ROSTER
    const roster = await Roster.create({
      rosterName: "Conflict Test Roster",
      month: 11,
      year: 2026,
      periodStart: new Date("2026-11-01"),
      periodEnd: new Date("2026-11-30"),
      generatedBy: user._id
    });
    ids.rosterId = roster._id;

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
      allocatedHours: 8
    });
    ids.rosterEntryId = rosterEntry._id;

    console.log("✅ Base test records created");

    // 8. CREATE ROSTER CONFLICT
    const conflict = await RosterConflict.create({
      rosterId: roster._id,
      conflictType: "employee_unavailable",
      severity: "high",
      constraintType: "hard",
      employeeId: employee._id,
      brandId: brand._id,
      processId: process._id,
      rosterEntryIds: [rosterEntry._id],
      conflictDate: new Date("2026-11-05"),
      description: "Employee is unavailable during the scheduled shift.",
      suggestedResolution: "Find an eligible replacement."
    });
    ids.conflictId = conflict._id;

    // 9. POPULATE CONFLICT RELATIONSHIPS
    const populatedConflict = await RosterConflict.findById(conflict._id)
      .populate("rosterId")
      .populate("employeeId")
      .populate("brandId")
      .populate("processId")
      .populate("rosterEntryIds");

    console.log("\n========== ROSTER CONFLICT RESULT ==========");

    console.log("Roster:", populatedConflict.rosterId.rosterName);
    console.log("Employee:", populatedConflict.employeeId.fullName);
    console.log("Brand:", populatedConflict.brandId.brandName);
    console.log("Process:", populatedConflict.processId.processName);
    console.log(
      "Affected Entries:",
      populatedConflict.rosterEntryIds.length
    );
    console.log("Conflict Type:", populatedConflict.conflictType);
    console.log("Severity:", populatedConflict.severity);

    if (
      !populatedConflict.rosterId ||
      !populatedConflict.employeeId ||
      !populatedConflict.brandId ||
      !populatedConflict.processId ||
      populatedConflict.rosterEntryIds.length !== 1
    ) {
      throw new Error("RosterConflict relationship test failed");
    }

    console.log("✅ RosterConflict relationships passed");

    // 10. CREATE AUDIT LOG
    const auditLog = await AuditLog.create({
      performedBy: user._id,
      action: "created",
      entityType: "RosterConflict",
      entityId: conflict._id,
      description: "Created a test roster conflict."
    });
    ids.auditLogId = auditLog._id;

    // 11. POPULATE AUDIT LOG USER
    const populatedAudit = await AuditLog.findById(auditLog._id)
      .populate("performedBy");

    console.log("\n========== AUDIT LOG RESULT ==========");

    console.log("Performed By:", populatedAudit.performedBy.name);
    console.log("Action:", populatedAudit.action);
    console.log("Entity Type:", populatedAudit.entityType);
    console.log("Description:", populatedAudit.description);

    if (!populatedAudit.performedBy) {
      throw new Error("AuditLog relationship test failed");
    }

    console.log("✅ AuditLog relationship passed");

    console.log("\n✅ CONFLICT AND AUDIT RELATIONSHIP TEST PASSED");

  } catch (error) {
    console.error("❌ TEST FAILED:", error.message);
    process.exitCode = 1;

  } finally {
    if (mongoose.connection.readyState === 1) {
      if (ids.auditLogId) {
        await AuditLog.deleteOne({ _id: ids.auditLogId });
      }

      if (ids.conflictId) {
        await RosterConflict.deleteOne({ _id: ids.conflictId });
      }

      if (ids.rosterEntryId) {
        await RosterEntry.deleteOne({ _id: ids.rosterEntryId });
      }

      if (ids.rosterId) {
        await Roster.deleteOne({ _id: ids.rosterId });
      }

      if (ids.assignmentId) {
        await Assignment.deleteOne({ _id: ids.assignmentId });
      }

      if (ids.employeeId) {
        await Employee.deleteOne({ _id: ids.employeeId });
      }

      if (ids.brandId) {
        await Brand.deleteOne({ _id: ids.brandId });
      }

      if (ids.processId) {
        await Process.deleteOne({ _id: ids.processId });
      }

      if (ids.userId) {
        await User.deleteOne({ _id: ids.userId });
      }

      console.log("\nTemporary test records cleaned up.");

      await mongoose.disconnect();
      console.log("MongoDB connection closed.");
    }
  }
};

testConflictAuditRelationships();
