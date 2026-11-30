
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

import mongoose from "mongoose";

import {
  User,
  Employee,
  Brand,
  Process,
  Assignment,
  Roster,
  RosterEntry
} from "../models/index.js";

import {
  generateRosterEntries
} from "../services/roster/rosterEntryGenerationService.js";

const testId = Date.now();
const testYear = 2091;

let passed = 0;
let failed = 0;

let testUser;
let testEmployee;
let secondEmployee;
let testBrand;
let testProcess;
let testAssignment;
let testRoster;

const createdRosterIds = [];
const createdEntryIds = [];
const createdAssignmentIds = [];
const createdEmployeeIds = [];
const createdProcessIds = [];

const test = async (name, callback) => {
  try {
    await callback();
    console.log(`✅ PASSED: ${name}`);
    passed++;
  } catch (error) {
    console.log(`❌ FAILED: ${name}`);
    console.log("Reason:", error.message);
    failed++;
  }
};

const expectError = async (callback, expectedMessage) => {
  let errorOccurred = false;

  try {
    await callback();
  } catch (error) {
    errorOccurred = true;

    if (
      expectedMessage &&
      !error.message.includes(expectedMessage)
    ) {
      throw new Error(
        `Expected "${expectedMessage}", received "${error.message}"`
      );
    }
  }

  if (!errorOccurred) {
    throw new Error("Expected an error, but no error occurred.");
  }
};

const createRoster = async (name) => {
  const roster = await Roster.create({
    rosterName: `${name} ${testId}`,
    month: 11,
    year: testYear,
    periodStart: new Date(`${testYear}-11-01T00:00:00.000Z`),
    periodEnd: new Date(`${testYear}-11-30T00:00:00.000Z`),
    version: createdRosterIds.length + 1,
    generatedBy: testUser._id,
    status: "draft"
  });

  createdRosterIds.push(roster._id);

  return roster;
};

const createAllocation = (employeeId, slotNumber = 1) => ({
  employeeId,
  brandId: testBrand._id,
  processId: testProcess._id,
  operatingRuleId: new mongoose.Types.ObjectId(),
  workDate: new Date(`${testYear}-11-02T00:00:00.000Z`),
  shiftName: "Morning",
  startTime: "09:00",
  endTime: "17:00",
  crossesMidnight: false,
  allocatedHours: 8,
  slotNumber
});

const runTests = async () => {
  try {
    if (!process.env.MONGODB_TEST_URI || process.env.MONGODB_TEST_URI === process.env.MONGODB_URI) {
      throw new Error("Roster entry generation tests require a dedicated MONGODB_TEST_URI.");
    }

    await mongoose.connect(process.env.MONGODB_TEST_URI);

    console.log("MongoDB Connected Successfully!");

    await User.init();
    await Employee.init();
    await Brand.init();
    await Process.init();
    await Assignment.init();
    await Roster.init();
    await RosterEntry.init();

    console.log("\n========== ROSTER ENTRY GENERATION TESTS ==========\n");

    // ======================================
    // CREATE TEMPORARY TEST DATA
    // ======================================

    testUser = await User.create({
      name: `Generation Admin ${testId}`,
      email: `generation_admin_${testId}@test.com`,
      passwordHash: "test_password_hash",
      role: "admin",
      isActive: true
    });

    testProcess = await Process.create({
      processName: `Generation Process ${testId}`,
      processCode: `GP${testId}`
    });

    createdProcessIds.push(testProcess._id);

    testBrand = await Brand.create({
      brandName: `Generation Brand ${testId}`,
      brandCode: `GB${testId}`,
      timezone: "Asia/Kolkata"
    });

    testEmployee = await Employee.create({
      employeeCode: `GE${testId}`,
      fullName: "Generation Test Employee",
      processCapabilities: [
        {
          process: testProcess._id,
          proficiency: "advanced"
        }
      ]
    });

    createdEmployeeIds.push(testEmployee._id);

    secondEmployee = await Employee.create({
      employeeCode: `GSE${testId}`,
      fullName: "Second Generation Employee",
      processCapabilities: [
        {
          process: testProcess._id,
          proficiency: "intermediate"
        }
      ]
    });

    createdEmployeeIds.push(secondEmployee._id);

    testAssignment = await Assignment.create({
      employeeId: testEmployee._id,
      brandId: testBrand._id,
      processId: testProcess._id,
      allocationPercentage: 50,
      assignmentType: "primary",
      effectiveFrom: new Date(`${testYear}-01-01T00:00:00.000Z`),
      effectiveUntil: null,
      isActive: true
    });

    createdAssignmentIds.push(testAssignment._id);

    testRoster = await createRoster("Generation Test Roster");

    console.log("Temporary test data created.\n");

    // ======================================
    // INPUT VALIDATION TESTS
    // ======================================

    await test("Missing roster ID is rejected", async () => {
      await expectError(
        () => generateRosterEntries({
          validAllocations: [],
          assignments: []
        }),
        "Roster ID is required."
      );
    });

    await test("Invalid allocations input is rejected", async () => {
      await expectError(
        () => generateRosterEntries({
          rosterId: testRoster._id,
          validAllocations: {},
          assignments: []
        }),
        "Valid allocations must be an array."
      );
    });

    await test("Invalid assignments input is rejected", async () => {
      await expectError(
        () => generateRosterEntries({
          rosterId: testRoster._id,
          validAllocations: [],
          assignments: {}
        }),
        "Assignments must be an array."
      );
    });

    // ======================================
    // EMPTY ALLOCATION TEST
    // ======================================

    await test("Empty allocations return successful empty result", async () => {
      const result = await generateRosterEntries({
        rosterId: testRoster._id,
        validAllocations: [],
        assignments: []
      });

      if (result.success !== true) {
        throw new Error("Empty generation should succeed.");
      }

      if (result.createdEntries.length !== 0) {
        throw new Error("No entries should be created.");
      }

      if (result.summary.totalAllocations !== 0) {
        throw new Error("Allocation count should be zero.");
      }
    });

    // ======================================
    // ENTRY GENERATION TEST
    // ======================================

    let generationResult;

    await test("Valid allocations are saved and failures are reported", async () => {
      generationResult = await generateRosterEntries({
        rosterId: testRoster._id,

        validAllocations: [
          createAllocation(testEmployee._id, 1),
          createAllocation(secondEmployee._id, 2)
        ],

        assignments: [testAssignment]
      });

      for (const entry of generationResult.createdEntries) {
        createdEntryIds.push(entry._id);
      }

      if (generationResult.success !== false) {
        throw new Error(
          "Generation should report failure because one allocation has no assignment."
        );
      }

      if (generationResult.createdEntries.length !== 1) {
        throw new Error("Expected exactly one created entry.");
      }

      if (generationResult.failedAllocations.length !== 1) {
        throw new Error("Expected exactly one failed allocation.");
      }

      if (generationResult.summary.createdEntries !== 1) {
        throw new Error("Created entry count is incorrect.");
      }

      if (generationResult.summary.failedEntries !== 1) {
        throw new Error("Failed entry count is incorrect.");
      }
    });

    await test("Created entry belongs to the correct roster", async () => {
      const entries = await RosterEntry.find({
        rosterId: testRoster._id
      });

      if (entries.length !== 1) {
        throw new Error(
          `Expected 1 database entry, found ${entries.length}.`
        );
      }

      const entry = entries[0];

      if (
        entry.employeeId.toString() !== testEmployee._id.toString()
      ) {
        throw new Error("Incorrect employee was assigned.");
      }

      if (
        entry.rosterId.toString() !== testRoster._id.toString()
      ) {
        throw new Error("Entry belongs to the wrong roster.");
      }
    });

    await test("Correct primary assignment is attached to entry", async () => {
      const entry = generationResult.createdEntries[0];

      if (
        entry.assignmentId.toString() !== testAssignment._id.toString()
      ) {
        throw new Error("Incorrect assignment was attached.");
      }

      if (entry.allocationType !== "primary") {
        throw new Error("Allocation type should be primary.");
      }

      if (entry.source !== "auto_generated") {
        throw new Error("Entry source should be auto_generated.");
      }
    });

    await test("Failed allocation contains a useful reason", async () => {
      const failure = generationResult.failedAllocations[0];

      if (!failure.reason) {
        throw new Error("Failure reason is missing.");
      }

      if (
        !failure.reason.includes("matching active primary assignment")
      ) {
        throw new Error("Unexpected failure reason.");
      }
    });

    // ======================================
    // DUPLICATE GENERATION TEST
    // ======================================

    await test("Roster with existing entries cannot be generated again", async () => {
      await expectError(
        () => generateRosterEntries({
          rosterId: testRoster._id,
          validAllocations: [
            createAllocation(testEmployee._id, 3)
          ],
          assignments: [testAssignment]
        }),
        "already contains entries"
      );
    });

  } catch (error) {
    console.log("\nTEST SETUP ERROR:", error.message);
    failed++;

  } finally {
    console.log("\nCleaning temporary test records...");

    if (mongoose.connection.readyState !== 0) {
      if (createdEntryIds.length > 0) {
        await RosterEntry.deleteMany({
          _id: { $in: createdEntryIds }
        });
      }

      if (createdRosterIds.length > 0) {
        await Roster.deleteMany({
          _id: { $in: createdRosterIds }
        });
      }

      if (createdAssignmentIds.length > 0) {
        await Assignment.deleteMany({
          _id: { $in: createdAssignmentIds }
        });
      }

      if (createdEmployeeIds.length > 0) {
        await Employee.deleteMany({
          _id: { $in: createdEmployeeIds }
        });
      }

      if (createdProcessIds.length > 0) {
        await Process.deleteMany({
          _id: { $in: createdProcessIds }
        });
      }

      if (testBrand?._id) {
        await Brand.deleteOne({ _id: testBrand._id });
      }

      if (testUser?._id) {
        await User.deleteOne({ _id: testUser._id });
      }

      console.log("Temporary test records cleaned up.");

      await mongoose.disconnect();

      console.log("MongoDB connection closed.");
    }

    console.log("\n========== TEST SUMMARY ==========");
    console.log(`Passed: ${passed}`);
    console.log(`Failed: ${failed}`);
    console.log(`Total: ${passed + failed}`);
    console.log("==================================");
  }
};

runTests();
