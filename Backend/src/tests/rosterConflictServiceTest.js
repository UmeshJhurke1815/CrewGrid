
import dotenv from "dotenv";
import mongoose from "mongoose";

dotenv.config({ path: new URL("../../.env", import.meta.url) });

import {
  User,
  Employee,
  Brand,
  Process,
  Roster,
  RosterEntry,
  RosterConflict
} from "../models/index.js";

import {
  createRosterConflict,
  getAllRosterConflicts,
  getRosterConflictById,
  getConflictsByRoster,
  getConflictsByStatus,
  updateRosterConflict,
  markConflictUnderReview,
  resolveRosterConflict,
  markConflictUnresolved,
  ignoreRosterConflict
} from "../services/rosterConflictService.js";

const timestamp = Date.now();

let admin;
let inactiveUser;
let employee;
let brand;
let processRecord;
let roster;
let rosterEntry;

let createdConflictIds = [];

let passed = 0;
let failed = 0;

const test = async (description, callback) => {
  try {
    await callback();
    passed++;
    console.log(`✅ PASSED: ${description}`);
  } catch (error) {
    failed++;
    console.error(`❌ FAILED: ${description}`);
    console.error("   Reason:", error.message);
  }
};

const expectError = async (callback, expectedMessage) => {
  let errorReceived = false;

  try {
    await callback();
  } catch (error) {
    errorReceived = true;

    if (
      expectedMessage &&
      !error.message.includes(expectedMessage)
    ) {
      throw new Error(
        `Expected "${expectedMessage}", received "${error.message}"`
      );
    }
  }

  if (!errorReceived) {
    throw new Error("Expected an error, but no error was thrown.");
  }
};

const createTestConflict = async (overrides = {}) => {
  const conflict = await createRosterConflict({
    rosterId: roster._id,
    conflictType: "coverage_gap",
    severity: "high",
    constraintType: "hard",
    conflictDate: new Date("2091-03-05T00:00:00.000Z"),
    description: "Test roster conflict.",
    suggestedResolution: "Assign an eligible employee.",
    ...overrides
  });

  createdConflictIds.push(conflict._id);

  return conflict;
};

const runTests = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_TEST_URI);

    console.log("MongoDB Connected Successfully!");
    console.log("\n========== ROSTER CONFLICT SERVICE TESTS ==========\n");

    // ------------------------------------------------
    // CREATE TEMPORARY TEST DATA
    // ------------------------------------------------

    admin = await User.create({
      name: "Conflict Test Admin",
      email: `conflict_admin_${timestamp}@test.com`,
      passwordHash: "test_password_hash",
      role: "admin",
      isActive: true
    });

    inactiveUser = await User.create({
      name: "Inactive Conflict User",
      email: `conflict_inactive_${timestamp}@test.com`,
      passwordHash: "test_password_hash",
      role: "employee",
      isActive: false
    });

    processRecord = await Process.create({
      processName: "Conflict Test Process",
      processCode: `CFP${timestamp}`
    });

    brand = await Brand.create({
      brandName: "Conflict Test Brand",
      brandCode: `CFB${timestamp}`,
      timezone: "Asia/Kolkata"
    });

    employee = await Employee.create({
      employeeCode: `CFE${timestamp}`,
      fullName: "Conflict Test Employee",
      processCapabilities: [
        {
          process: processRecord._id,
          proficiency: "advanced"
        }
      ]
    });

    roster = await Roster.create({
      rosterName: "Conflict Test Roster",
      month: 3,
      year: 2091,
      periodStart: new Date("2091-03-01T00:00:00.000Z"),
      periodEnd: new Date("2091-03-31T00:00:00.000Z"),
      status: "draft",
      generatedBy: admin._id
    });

    rosterEntry = await RosterEntry.create({
      rosterId: roster._id,
      employeeId: employee._id,
      brandId: brand._id,
      processId: processRecord._id,
      workDate: new Date("2091-03-05T00:00:00.000Z"),
      shiftName: "Morning",
      startTime: "09:00",
      endTime: "17:00",
      allocatedHours: 8,
      allocationType: "primary",
      source: "manual",
      status: "scheduled"
    });

    console.log("Temporary test data created.\n");

    // ------------------------------------------------
    // CREATE CONFLICT TESTS
    // ------------------------------------------------

    let firstConflict;

    await test("Valid Roster Conflict created successfully", async () => {
      firstConflict = await createTestConflict({
        employeeId: employee._id,
        brandId: brand._id,
        processId: processRecord._id,
        rosterEntryIds: [rosterEntry._id]
      });

      if (!firstConflict._id) {
        throw new Error("Conflict was not created.");
      }
    });

    await test("New Conflict receives open status by default", async () => {
      if (firstConflict.status !== "open") {
        throw new Error("Default status is not open.");
      }
    });

    await test("Missing conflict type rejected", async () => {
      await expectError(() =>
        createRosterConflict({
          rosterId: roster._id,
          severity: "high",
          constraintType: "hard",
          conflictDate: new Date("2091-03-05"),
          description: "Missing type."
        }),
        "Conflict type is required."
      );
    });

    await test("Missing severity rejected", async () => {
      await expectError(() =>
        createRosterConflict({
          rosterId: roster._id,
          conflictType: "coverage_gap",
          constraintType: "hard",
          conflictDate: new Date("2091-03-05"),
          description: "Missing severity."
        }),
        "Conflict severity is required."
      );
    });

    await test("Missing constraint type rejected", async () => {
      await expectError(() =>
        createRosterConflict({
          rosterId: roster._id,
          conflictType: "coverage_gap",
          severity: "high",
          conflictDate: new Date("2091-03-05"),
          description: "Missing constraint type."
        }),
        "Constraint type is required."
      );
    });

    await test("Missing description rejected", async () => {
      await expectError(() =>
        createRosterConflict({
          rosterId: roster._id,
          conflictType: "coverage_gap",
          severity: "high",
          constraintType: "hard",
          conflictDate: new Date("2091-03-05")
        }),
        "Conflict description is required."
      );
    });

    await test("Missing Roster rejected", async () => {
      await expectError(() =>
        createRosterConflict({
          conflictType: "coverage_gap",
          severity: "high",
          constraintType: "hard",
          conflictDate: new Date("2091-03-05"),
          description: "Missing roster."
        }),
        "Valid Roster ID is required."
      );
    });

    await test("Invalid Roster ID rejected", async () => {
      await expectError(() =>
        createRosterConflict({
          rosterId: "invalid-id",
          conflictType: "coverage_gap",
          severity: "high",
          constraintType: "hard",
          conflictDate: new Date("2091-03-05"),
          description: "Invalid roster."
        }),
        "Valid Roster ID is required."
      );
    });

    await test("Non-existent Roster rejected", async () => {
      const fakeId = new mongoose.Types.ObjectId();

      await expectError(() =>
        createRosterConflict({
          rosterId: fakeId,
          conflictType: "coverage_gap",
          severity: "high",
          constraintType: "hard",
          conflictDate: new Date("2091-03-05"),
          description: "Non-existent roster."
        }),
        "Roster does not exist."
      );
    });

    await test("Non-existent Employee rejected", async () => {
      const fakeId = new mongoose.Types.ObjectId();

      await expectError(() =>
        createRosterConflict({
          rosterId: roster._id,
          employeeId: fakeId,
          conflictType: "coverage_gap",
          severity: "high",
          constraintType: "hard",
          conflictDate: new Date("2091-03-05"),
          description: "Invalid employee."
        }),
        "Employee does not exist."
      );
    });

    await test("Non-existent Brand rejected", async () => {
      const fakeId = new mongoose.Types.ObjectId();

      await expectError(() =>
        createRosterConflict({
          rosterId: roster._id,
          brandId: fakeId,
          conflictType: "coverage_gap",
          severity: "high",
          constraintType: "hard",
          conflictDate: new Date("2091-03-05"),
          description: "Invalid brand."
        }),
        "Brand does not exist."
      );
    });

    await test("Non-existent Process rejected", async () => {
      const fakeId = new mongoose.Types.ObjectId();

      await expectError(() =>
        createRosterConflict({
          rosterId: roster._id,
          processId: fakeId,
          conflictType: "coverage_gap",
          severity: "high",
          constraintType: "hard",
          conflictDate: new Date("2091-03-05"),
          description: "Invalid process."
        }),
        "Process does not exist."
      );
    });

    await test("Roster Entry IDs must be an array", async () => {
      await expectError(() =>
        createRosterConflict({
          rosterId: roster._id,
          rosterEntryIds: "invalid",
          conflictType: "coverage_gap",
          severity: "high",
          constraintType: "hard",
          conflictDate: new Date("2091-03-05"),
          description: "Invalid entries."
        }),
        "Roster Entry IDs must be an array."
      );
    });

    await test("Invalid Roster Entry ID rejected", async () => {
      await expectError(() =>
        createRosterConflict({
          rosterId: roster._id,
          rosterEntryIds: ["invalid-id"],
          conflictType: "coverage_gap",
          severity: "high",
          constraintType: "hard",
          conflictDate: new Date("2091-03-05"),
          description: "Invalid entry ID."
        }),
        "Roster Entry IDs are invalid."
      );
    });

    await test("Duplicate Roster Entry IDs rejected", async () => {
      await expectError(() =>
        createRosterConflict({
          rosterId: roster._id,
          rosterEntryIds: [
            rosterEntry._id,
            rosterEntry._id
          ],
          conflictType: "coverage_gap",
          severity: "high",
          constraintType: "hard",
          conflictDate: new Date("2091-03-05"),
          description: "Duplicate entries."
        }),
        "Duplicate Roster Entry IDs"
      );
    });

    await test("Non-existent Roster Entry rejected", async () => {
      const fakeId = new mongoose.Types.ObjectId();

      await expectError(() =>
        createRosterConflict({
          rosterId: roster._id,
          rosterEntryIds: [fakeId],
          conflictType: "coverage_gap",
          severity: "high",
          constraintType: "hard",
          conflictDate: new Date("2091-03-05"),
          description: "Non-existent entry."
        }),
        "do not exist in this Roster."
      );
    });

    await test("Invalid conflict date rejected", async () => {
      await expectError(() =>
        createRosterConflict({
          rosterId: roster._id,
          conflictType: "coverage_gap",
          severity: "high",
          constraintType: "hard",
          conflictDate: "not-a-date",
          description: "Invalid date."
        }),
        "Invalid conflict date."
      );
    });

    await test("New conflict cannot be created with resolved status", async () => {
      await expectError(() =>
        createRosterConflict({
          rosterId: roster._id,
          conflictType: "coverage_gap",
          severity: "high",
          constraintType: "hard",
          conflictDate: new Date("2091-03-05"),
          description: "Invalid status.",
          status: "resolved"
        }),
        "New conflicts must have open status."
      );
    });

    await test("Resolved By cannot be supplied during creation", async () => {
      await expectError(() =>
        createRosterConflict({
          rosterId: roster._id,
          conflictType: "coverage_gap",
          severity: "high",
          constraintType: "hard",
          conflictDate: new Date("2091-03-05"),
          description: "Invalid resolved by.",
          resolvedBy: admin._id
        }),
        "Resolved By is managed"
      );
    });

    // ------------------------------------------------
    // RETRIEVAL TESTS
    // ------------------------------------------------

    await test("Conflict retrieved successfully by ID", async () => {
      const result = await getRosterConflictById(
        firstConflict._id
      );

      if (!result || !result.rosterId) {
        throw new Error("Conflict or populated Roster missing.");
      }

      if (!result.employeeId || !result.brandId || !result.processId) {
        throw new Error("Related documents were not populated.");
      }
    });

    await test("Invalid Conflict ID retrieval rejected", async () => {
      await expectError(() =>
        getRosterConflictById("invalid-id"),
        "Invalid Roster Conflict ID."
      );
    });

    await test("Non-existent Conflict retrieval rejected", async () => {
      const fakeId = new mongoose.Types.ObjectId();

      await expectError(() =>
        getRosterConflictById(fakeId),
        "Roster Conflict does not exist."
      );
    });

    await test("All Roster Conflicts retrieved successfully", async () => {
      const results = await getAllRosterConflicts();

      if (!Array.isArray(results)) {
        throw new Error("Expected an array of conflicts.");
      }

      if (!results.some(
        (item) => item._id.toString() === firstConflict._id.toString()
      )) {
        throw new Error("Created conflict was not found.");
      }
    });

    await test("Conflicts retrieved successfully by Roster", async () => {
      const results = await getConflictsByRoster(roster._id);

      if (!results.some(
        (item) => item._id.toString() === firstConflict._id.toString()
      )) {
        throw new Error("Roster conflict was not found.");
      }
    });

    await test("Invalid Roster ID retrieval rejected", async () => {
      await expectError(() =>
        getConflictsByRoster("invalid-id"),
        "Invalid Roster ID."
      );
    });

    await test("Non-existent Roster retrieval rejected", async () => {
      const fakeId = new mongoose.Types.ObjectId();

      await expectError(() =>
        getConflictsByRoster(fakeId),
        "Roster does not exist."
      );
    });

    await test("Conflicts retrieved successfully by status", async () => {
      const results = await getConflictsByStatus("open");

      if (!results.some(
        (item) => item._id.toString() === firstConflict._id.toString()
      )) {
        throw new Error("Open conflict was not found.");
      }
    });

    await test("Invalid conflict status rejected", async () => {
      await expectError(() =>
        getConflictsByStatus("invalid"),
        "Invalid conflict status."
      );
    });

    // ------------------------------------------------
    // UPDATE TESTS
    // ------------------------------------------------

    await test("Conflict severity updated successfully", async () => {
      const result = await updateRosterConflict(
        firstConflict._id,
        { severity: "critical" }
      );

      if (result.severity !== "critical") {
        throw new Error("Severity was not updated.");
      }
    });

    await test("Conflict description updated successfully", async () => {
      const result = await updateRosterConflict(
        firstConflict._id,
        { description: "Updated conflict description." }
      );

      if (result.description !== "Updated conflict description.") {
        throw new Error("Description was not updated.");
      }
    });

    await test("Empty update rejected", async () => {
      await expectError(() =>
        updateRosterConflict(firstConflict._id, {}),
        "Update data is required."
      );
    });

    await test("System-managed status update rejected", async () => {
      await expectError(() =>
        updateRosterConflict(firstConflict._id, {
          status: "resolved"
        }),
        "cannot be updated"
      );
    });

    await test("Empty conflict description update rejected", async () => {
      await expectError(() =>
        updateRosterConflict(firstConflict._id, {
          description: "   "
        }),
        "Conflict description cannot be empty."
      );
    });

    await test("Updating non-existent Conflict rejected", async () => {
      const fakeId = new mongoose.Types.ObjectId();

      await expectError(() =>
        updateRosterConflict(fakeId, {
          severity: "high"
        }),
        "Roster Conflict does not exist."
      );
    });

    // ------------------------------------------------
    // STATUS WORKFLOW TESTS
    // ------------------------------------------------

    let reviewConflict;

    await test("Open Conflict moved under review successfully", async () => {
      reviewConflict = await createTestConflict();

      const result = await markConflictUnderReview(
        reviewConflict._id
      );

      if (result.status !== "under_review") {
        throw new Error("Conflict was not moved under review.");
      }
    });

    await test("Conflict cannot be moved under review twice", async () => {
      await expectError(() =>
        markConflictUnderReview(reviewConflict._id),
        "Only open conflicts"
      );
    });

    let resolvedConflict;

    await test("Conflict resolved successfully with User attribution", async () => {
      resolvedConflict = await createTestConflict();

      const result = await resolveRosterConflict(
        resolvedConflict._id,
        admin._id
      );

      if (result.status !== "resolved") {
        throw new Error("Conflict was not resolved.");
      }

      if (
        !result.resolvedBy ||
        result.resolvedBy.toString() !== admin._id.toString()
      ) {
        throw new Error("Resolving User was not recorded.");
      }

      if (!result.resolvedAt) {
        throw new Error("Resolution date was not recorded.");
      }
    });

    await test("Resolved Conflict cannot be resolved again", async () => {
      await expectError(() =>
        resolveRosterConflict(
          resolvedConflict._id,
          admin._id
        ),
        "cannot be resolved"
      );
    });

    await test("Inactive User cannot resolve Conflict", async () => {
      const conflict = await createTestConflict();

      await expectError(() =>
        resolveRosterConflict(
          conflict._id,
          inactiveUser._id
        ),
        "Resolving User is inactive."
      );
    });

    await test("Non-existent User cannot resolve Conflict", async () => {
      const conflict = await createTestConflict();
      const fakeId = new mongoose.Types.ObjectId();

      await expectError(() =>
        resolveRosterConflict(conflict._id, fakeId),
        "Resolving User does not exist."
      );
    });

    await test("Conflict marked unresolved successfully", async () => {
      const conflict = await createTestConflict();

      const result = await markConflictUnresolved(
        conflict._id
      );

      if (result.status !== "unresolved") {
        throw new Error("Conflict was not marked unresolved.");
      }
    });

    await test("Resolved Conflict cannot be marked unresolved", async () => {
      await expectError(() =>
        markConflictUnresolved(resolvedConflict._id),
        "Only open or under-review conflicts"
      );
    });

    let ignoredConflict;

    await test("Conflict ignored successfully", async () => {
      ignoredConflict = await createTestConflict();

      const result = await ignoreRosterConflict(
        ignoredConflict._id
      );

      if (result.status !== "ignored") {
        throw new Error("Conflict was not ignored.");
      }
    });

    await test("Ignored Conflict cannot be ignored again", async () => {
      await expectError(() =>
        ignoreRosterConflict(ignoredConflict._id),
        "cannot be ignored"
      );
    });

    await test("Resolved Conflict cannot be updated", async () => {
      await expectError(() =>
        updateRosterConflict(resolvedConflict._id, {
          severity: "low"
        }),
        "cannot be updated"
      );
    });

    console.log("\nCleaning temporary test records...");

  } catch (error) {
    console.error("\nTEST SETUP ERROR:", error.message);
  } finally {
    try {
      if (mongoose.connection.readyState !== 0) {
        if (createdConflictIds.length > 0) {
          await RosterConflict.deleteMany({
            _id: { $in: createdConflictIds }
          });
        }

        if (roster?._id) {
          await RosterConflict.deleteMany({
            rosterId: roster._id
          });

          await RosterEntry.deleteMany({
            rosterId: roster._id
          });

          await Roster.deleteOne({ _id: roster._id });
        }

        if (employee?._id) {
          await Employee.deleteOne({ _id: employee._id });
        }

        if (brand?._id) {
          await Brand.deleteOne({ _id: brand._id });
        }

        if (processRecord?._id) {
          await Process.deleteOne({ _id: processRecord._id });
        }

        const userIds = [
          admin?._id,
          inactiveUser?._id
        ].filter(Boolean);

        if (userIds.length > 0) {
          await User.deleteMany({
            _id: { $in: userIds }
          });
        }

        console.log("Temporary test records cleaned up.");

        await mongoose.disconnect();
        console.log("MongoDB connection closed.");
      }
    } catch (cleanupError) {
      console.error("Cleanup error:", cleanupError.message);
    }

    console.log("\n========== TEST SUMMARY ==========");
    console.log(`Passed: ${passed}`);
    console.log(`Failed: ${failed}`);
    console.log(`Total: ${passed + failed}`);
    console.log("==================================");
  }
};

runTests();
