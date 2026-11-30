
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({
    path: path.resolve(__dirname, "../../.env")
});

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
    createRosterEntry,
    getAllRosterEntries,
    getRosterEntryById,
    getEntriesByRoster,
    getEntriesByEmployee,
    updateRosterEntry,
    cancelRosterEntry
} from "../services/rosterEntryService.js";

const testId = Date.now();
const testYear = 2090;

let passed = 0;
let failed = 0;

let testUser;
let testEmployee;
let secondEmployee;
let inactiveEmployee;
let testBrand;
let testProcess;
let secondProcess;
let testAssignment;
let futureAssignment;
let testRoster;
let archivedRoster;

const createdEntryIds = [];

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

const createTestEntry = async (data = {}) => {
    const entry = await createRosterEntry({
        rosterId: testRoster._id,
        employeeId: testEmployee._id,
        brandId: testBrand._id,
        processId: testProcess._id,
        workDate: new Date(`${testYear}-11-01T00:00:00.000Z`),
        shiftName: "Morning",
        startTime: "09:00",
        endTime: "17:00",
        assignmentId: testAssignment._id,
        ...data
    });

    createdEntryIds.push(entry._id);

    return entry;
};

const runTests = async () => {
    try {
        if (!process.env.MONGODB_TEST_URI) {
            throw new Error("MONGODB_TEST_URI is missing from Backend/.env");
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

        console.log("\n========== ROSTER ENTRY SERVICE TESTS ==========\n");

        // ======================================
        // CREATE TEMPORARY TEST DATA
        // ======================================

        testUser = await User.create({
            name: `Roster Entry Admin ${testId}`,
            email: `entry_admin_${testId}@test.com`,
            passwordHash: "test_password_hash",
            role: "admin",
            isActive: true
        });

        testProcess = await Process.create({
            processName: `Entry Process ${testId}`,
            processCode: `EP${testId}`
        });

        secondProcess = await Process.create({
            processName: `Second Entry Process ${testId}`,
            processCode: `SP${testId}`
        });

        testBrand = await Brand.create({
            brandName: `Entry Brand ${testId}`,
            brandCode: `EB${testId}`,
            timezone: "Asia/Kolkata"
        });

        testEmployee = await Employee.create({
            employeeCode: `EE${testId}`,
            fullName: "Test Employee",
            processCapabilities: [
                { process: testProcess._id, proficiency: "advanced" }
            ]
        });

        secondEmployee = await Employee.create({
            employeeCode: `SE${testId}`,
            fullName: "Second Test Employee",
            processCapabilities: [
                { process: testProcess._id, proficiency: "intermediate" }
            ]
        });

        inactiveEmployee = await Employee.create({
            employeeCode: `IE${testId}`,
            fullName: "Inactive Test Employee",
            employmentStatus: "inactive",
            processCapabilities: [
                { process: testProcess._id, proficiency: "basic" }
            ]
        });

        testAssignment = await Assignment.create({
            employeeId: testEmployee._id,
            brandId: testBrand._id,
            processId: testProcess._id,
            allocationPercentage: 50,
            assignmentType: "primary",
            effectiveFrom: new Date("2090-01-01T00:00:00.000Z"),
            effectiveUntil: null
        });

        futureAssignment = await Assignment.create({
            employeeId: testEmployee._id,
            brandId: testBrand._id,
            processId: testProcess._id,
            allocationPercentage: 20,
            assignmentType: "backup",
            effectiveFrom: new Date("2090-11-05T00:00:00.000Z"),
            effectiveUntil: null
        });

        testRoster = await Roster.create({
            rosterName: `Entry Test Roster ${testId}`,
            month: 11,
            year: testYear,
            periodStart: new Date(`${testYear}-11-01T00:00:00.000Z`),
            periodEnd: new Date(`${testYear}-11-30T00:00:00.000Z`),
            version: 1,
            generatedBy: testUser._id,
            status: "draft"
        });

        archivedRoster = await Roster.create({
            rosterName: `Archived Entry Roster ${testId}`,
            month: 12,
            year: testYear,
            periodStart: new Date(`${testYear}-12-01T00:00:00.000Z`),
            periodEnd: new Date(`${testYear}-12-31T00:00:00.000Z`),
            version: 1,
            generatedBy: testUser._id,
            status: "archived"
        });

        console.log("Temporary test data created.\n");

        // ======================================
        // CREATE TESTS
        // ======================================

        let firstEntry;

        await test("Valid Roster Entry created successfully", async () => {
            firstEntry = await createTestEntry();

            if (!firstEntry._id) {
                throw new Error("Roster Entry was not created.");
            }
        });

        await test("Allocated hours calculated correctly", async () => {
            if (firstEntry.allocatedHours !== 8) {
                throw new Error(
                    `Expected 8 hours, received ${firstEntry.allocatedHours}`
                );
            }
        });

        await test("Missing Roster rejected", async () => {
            await expectError(
                () => createTestEntry({
                    rosterId: new mongoose.Types.ObjectId()
                }),
                "Roster does not exist."
            );
        });

        await test("Missing Employee rejected", async () => {
            await expectError(
                () => createTestEntry({
                    employeeId: new mongoose.Types.ObjectId()
                }),
                "Employee does not exist."
            );
        });

        await test("Inactive Employee rejected", async () => {
            await expectError(
                () => createTestEntry({
                    employeeId: inactiveEmployee._id
                }),
                "inactive employee"
            );
        });

        await test("Missing Brand rejected", async () => {
            await expectError(
                () => createTestEntry({
                    brandId: new mongoose.Types.ObjectId()
                }),
                "Brand does not exist."
            );
        });

        await test("Missing Process rejected", async () => {
            await expectError(
                () => createTestEntry({
                    processId: new mongoose.Types.ObjectId()
                }),
                "Process does not exist."
            );
        });

        await test("Archived Roster cannot receive new entries", async () => {
            await expectError(
                () => createTestEntry({
                    rosterId: archivedRoster._id
                }),
                "archived roster"
            );
        });

        await test("Work date outside roster period rejected", async () => {
            await expectError(
                () => createTestEntry({
                    workDate: new Date(`${testYear}-12-01T00:00:00.000Z`)
                }),
                "within the roster period"
            );
        });

        await test("Invalid work date rejected", async () => {
            await expectError(
                () => createTestEntry({
                    workDate: "invalid-date"
                }),
                "Invalid work date."
            );
        });

        await test("Missing shift name rejected", async () => {
            await expectError(
                () => createTestEntry({
                    shiftName: "   "
                }),
                "Shift name is required."
            );
        });

        await test("Invalid shift time format rejected", async () => {
            await expectError(
                () => createTestEntry({
                    startTime: "9 AM"
                }),
                "Invalid shift time format."
            );
        });

        await test("Equal shift start and end times rejected", async () => {
            await expectError(
                () => createTestEntry({
                    startTime: "09:00",
                    endTime: "09:00"
                }),
                "cannot be the same"
            );
        });

        await test("Incorrect allocated hours rejected", async () => {
            await expectError(
                () => createTestEntry({
                    startTime: "09:00",
                    endTime: "17:00",
                    allocatedHours: 7
                }),
                "do not match"
            );
        });

        await test("Overlapping employee shift rejected", async () => {
            await expectError(
                () => createTestEntry({
                    startTime: "13:00",
                    endTime: "18:00"
                }),
                "overlapping scheduled shift"
            );
        });

        await test("Non-overlapping shift on another date allowed", async () => {
            const entry = await createTestEntry({
                workDate: new Date(`${testYear}-11-04T00:00:00.000Z`),
                startTime: "09:00",
                endTime: "17:00"
            });

            if (!entry._id) {
                throw new Error("Entry was not created.");
            }
        });

        await test("Overnight shift created with correct hours", async () => {
            const entry = await createTestEntry({
                workDate: new Date(`${testYear}-11-02T00:00:00.000Z`),
                shiftName: "Night",
                startTime: "22:00",
                endTime: "06:00"
            });

            if (entry.allocatedHours !== 8) {
                throw new Error("Overnight hours were calculated incorrectly.");
            }
        });

        await test("Overlapping next-day overnight shift rejected", async () => {
            await expectError(
                () => createTestEntry({
                    workDate: new Date(`${testYear}-11-03T00:00:00.000Z`),
                    startTime: "05:00",
                    endTime: "07:00"
                }),
                "overlapping scheduled shift"
            );
        });

        await test("Assignment belonging to another Employee rejected", async () => {
            await expectError(
                () => createTestEntry({
                    employeeId: secondEmployee._id,
                    assignmentId: testAssignment._id
                }),
                "does not match"
            );
        });

        await test("Assignment outside effective period rejected", async () => {
            await expectError(
                () => createTestEntry({
                    workDate: new Date(`${testYear}-11-01T00:00:00.000Z`),
                    assignmentId: futureAssignment._id
                }),
                "outside the Assignment effective period"
            );
        });

        await test("Non-existent Assignment rejected", async () => {
            await expectError(
                () => createTestEntry({
                    assignmentId: new mongoose.Types.ObjectId()
                }),
                "Assignment does not exist."
            );
        });

        // ======================================
        // RETRIEVAL TESTS
        // ======================================

        await test("Roster Entry retrieved successfully by ID", async () => {
            const entry = await getRosterEntryById(firstEntry._id);

            if (
                entry._id.toString() !== firstEntry._id.toString()
            ) {
                throw new Error("Incorrect entry returned.");
            }

            if (!entry.employeeId.fullName) {
                throw new Error("Employee was not populated.");
            }
        });

        await test("Non-existent Roster Entry retrieval rejected", async () => {
            await expectError(
                () => getRosterEntryById(new mongoose.Types.ObjectId()),
                "not found"
            );
        });

        await test("All Roster Entries retrieved successfully", async () => {
            const entries = await getAllRosterEntries();

            const found = entries.some(
                (entry) =>
                    entry._id.toString() === firstEntry._id.toString()
            );

            if (!found) {
                throw new Error("Created entry not found.");
            }
        });

        await test("Entries retrieved by Roster", async () => {
            const entries = await getEntriesByRoster(testRoster._id);

            if (entries.length < 1) {
                throw new Error("No entries found for the roster.");
            }
        });

        await test("Entries retrieved by Employee", async () => {
            const entries = await getEntriesByEmployee(testEmployee._id);

            const found = entries.some(
                (entry) =>
                    entry._id.toString() === firstEntry._id.toString()
            );

            if (!found) {
                throw new Error("Employee entry not found.");
            }
        });

        await test("Missing Employee retrieval rejected", async () => {
            await expectError(
                () => getEntriesByEmployee(new mongoose.Types.ObjectId()),
                "Employee does not exist."
            );
        });

        await test("Missing Roster retrieval rejected", async () => {
            await expectError(
                () => getEntriesByRoster(new mongoose.Types.ObjectId()),
                "Roster does not exist."
            );
        });

        // ======================================
        // UPDATE TESTS
        // ======================================

        await test("Roster Entry updated successfully", async () => {
            const updated = await updateRosterEntry(
                firstEntry._id,
                {
                    startTime: "10:00",
                    endTime: "18:00",
                    notes: "Updated test shift"
                }
            );

            if (updated.startTime !== "10:00") {
                throw new Error("Start time was not updated.");
            }

            if (updated.allocatedHours !== 8) {
                throw new Error("Updated hours were not recalculated.");
            }

            if (updated.notes !== "Updated test shift") {
                throw new Error("Notes were not updated.");
            }
        });

        await test("Invalid time update rejected", async () => {
            await expectError(
                () => updateRosterEntry(
                    firstEntry._id,
                    {
                        startTime: "invalid"
                    }
                ),
                "Invalid shift time format."
            );
        });

        await test("System-managed status update rejected", async () => {
            await expectError(
                () => updateRosterEntry(
                    firstEntry._id,
                    {
                        status: "completed"
                    }
                ),
                "cannot be updated"
            );
        });

        await test("Updating non-existent Roster Entry rejected", async () => {
            await expectError(
                () => updateRosterEntry(
                    new mongoose.Types.ObjectId(),
                    { startTime: "11:00" }
                ),
                "not found"
            );
        });

        // ======================================
        // CANCELLATION TESTS
        // ======================================

        await test("Roster Entry cancelled successfully", async () => {
            const cancelled = await cancelRosterEntry(firstEntry._id);

            if (cancelled.status !== "cancelled") {
                throw new Error("Entry was not cancelled.");
            }
        });

        await test("Already cancelled Entry cannot be cancelled again", async () => {
            await expectError(
                () => cancelRosterEntry(firstEntry._id),
                "already cancelled"
            );
        });

        await test("Cancelled Entry excluded from Employee schedule", async () => {
            const entries = await getEntriesByEmployee(testEmployee._id);

            const found = entries.some(
                (entry) =>
                    entry._id.toString() === firstEntry._id.toString()
            );

            if (found) {
                throw new Error("Cancelled entry was returned.");
            }
        });

        await test("Cancelling non-existent Entry rejected", async () => {
            await expectError(
                () => cancelRosterEntry(new mongoose.Types.ObjectId()),
                "not found"
            );
        });

    } catch (error) {
        console.log("\nTEST SETUP ERROR:", error.message);

    } finally {
        console.log("\nCleaning temporary test records...");

        if (mongoose.connection.readyState !== 0) {

            await RosterEntry.deleteMany({
                _id: { $in: createdEntryIds }
            });

            if (testRoster?._id) {
                await Roster.deleteOne({ _id: testRoster._id });
            }

            if (archivedRoster?._id) {
                await Roster.deleteOne({ _id: archivedRoster._id });
            }

            if (testAssignment?._id) {
                await Assignment.deleteOne({ _id: testAssignment._id });
            }

            if (futureAssignment?._id) {
                await Assignment.deleteOne({ _id: futureAssignment._id });
            }

            const employeeIds = [
                testEmployee?._id,
                secondEmployee?._id,
                inactiveEmployee?._id
            ].filter(Boolean);

            if (employeeIds.length > 0) {
                await Employee.deleteMany({
                    _id: { $in: employeeIds }
                });
            }

            const processIds = [
                testProcess?._id,
                secondProcess?._id
            ].filter(Boolean);

            if (processIds.length > 0) {
                await Process.deleteMany({
                    _id: { $in: processIds }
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
