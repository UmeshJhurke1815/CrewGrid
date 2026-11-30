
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
    OperatingRule,
    Roster,
    RosterEntry,
    RosterConflict
} from "../models/index.js";

import {
    generateRosterWithEngine1
} from "../services/roster/rosterEngine1Service.js";

const testId = Date.now();
const testYear = 2091;
const testMonth = 11;
// Keep each invocation in its own unique-index namespace. The production
// constraint remains intact; only this test fixture gets distinct versions.
const rosterVersionBase = testId * 10;

const fixtureRosterNames = [
    `Engine Integration Roster ${testId}`,
    `Cross Roster Overlap ${testId}`,
    `Daily Limit Roster ${testId}`,
    `Weekly Limit Roster ${testId}`,
    `Consecutive Existing Roster ${testId}`,
    `Consecutive Days Roster ${testId}`,
    `Boundary Existing Roster ${testId}`,
    `Boundary Rest Roster ${testId}`,
    `Coverage Gap Roster ${testId}`
];

const assertTestDatabaseConnection = () => {
    if (mongoose.connection.readyState !== 1) {
        throw new Error("Engine 1 fixture cleanup requires an active database connection.");
    }

    if (!process.env.MONGODB_TEST_URI ||
        process.env.MONGODB_TEST_URI === process.env.MONGODB_URI) {
        throw new Error("Engine 1 fixture cleanup requires a dedicated MONGODB_TEST_URI.");
    }

    const expectedDatabase = new URL(process.env.MONGODB_TEST_URI).pathname
        .replace(/^\//, "")
        .split("/")[0];

    if (!expectedDatabase || mongoose.connection.name !== expectedDatabase) {
        throw new Error("Connected database is not the configured MONGODB_TEST_URI database.");
    }
};

// Remove only this invocation's explicitly identified Engine 1 fixtures.
const cleanupEngine1IntegrationFixture = async () => {
    assertTestDatabaseConnection();

    const [rosterIds, employeeIds, brandIds, processIds] = await Promise.all([
        Roster.find({
            month: testMonth,
            year: testYear,
            rosterName: { $in: fixtureRosterNames }
        }).distinct("_id"),
        Employee.find({ employeeCode: `EE${testId}` }).distinct("_id"),
        Brand.find({ brandCode: `EB${testId}` }).distinct("_id"),
        Process.find({ processCode: `EP${testId}` }).distinct("_id")
    ]);

    // Dependent data is removed before its fixture parents. Each query is
    // bounded by a fixture roster or a fixture entity identifier.
    if (rosterIds.length) {
        await RosterConflict.deleteMany({ rosterId: { $in: rosterIds } });
        await RosterEntry.deleteMany({ rosterId: { $in: rosterIds } });
        await Roster.deleteMany({ _id: { $in: rosterIds } });
    }

    if (brandIds.length || processIds.length) {
        await OperatingRule.deleteMany({
            $or: [
                { brandId: { $in: brandIds } },
                { processId: { $in: processIds } }
            ]
        });
    }

    if (employeeIds.length || brandIds.length || processIds.length) {
        await Assignment.deleteMany({
            $or: [
                { employeeId: { $in: employeeIds } },
                { brandId: { $in: brandIds } },
                { processId: { $in: processIds } }
            ]
        });
    }

    if (employeeIds.length) {
        await Employee.deleteMany({ _id: { $in: employeeIds } });
    }
    if (brandIds.length) {
        await Brand.deleteMany({ _id: { $in: brandIds } });
    }
    if (processIds.length) {
        await Process.deleteMany({ _id: { $in: processIds } });
    }

    await User.deleteMany({ email: `engine_admin_${testId}@test.com` });
};

let passed = 0;
let failed = 0;

let testUser;
let testEmployee;
let testBrand;
let testProcess;
let testAssignment;
let testOperatingRule;

let testRoster;
let overlapRoster;
let dailyLimitRoster;
let weeklyLimitRoster;
let coverageGapRoster;

let boundaryRoster;
let boundaryExistingRoster;

let consecutiveRoster;
let consecutiveExistingRoster;
const test = async (name, callback) => {
    try {
        await callback();
        passed++;
        console.log(`✅ PASSED: ${name}`);
    } catch (error) {
        failed++;
        console.log(`❌ FAILED: ${name}`);
        console.log("Reason:", error.message);
    }
};

const runTests = async () => {
    try {
        if (!process.env.MONGODB_TEST_URI) {
            throw new Error("MONGODB_TEST_URI is missing from Backend/.env");
        }

        if (process.env.MONGODB_TEST_URI === process.env.MONGODB_URI) {
            throw new Error("MONGODB_TEST_URI must differ from MONGODB_URI.");
        }

        await mongoose.connect(process.env.MONGODB_TEST_URI);
        assertTestDatabaseConnection();

        console.log("MongoDB Connected Successfully!");

        await User.init();
        await Employee.init();
        await Brand.init();
        await Process.init();
        await Assignment.init();
        await OperatingRule.init();
        await Roster.init();
        await RosterEntry.init();
        await RosterConflict.init();

        await cleanupEngine1IntegrationFixture();

        console.log("\n========== ROSTER ENGINE 1 INTEGRATION TESTS ==========\n");

        // ======================================
        // CREATE TEMPORARY TEST DATA
        // ======================================

        testUser = await User.create({
            name: `Engine Admin ${testId}`,
            email: `engine_admin_${testId}@test.com`,
            passwordHash: "test_password_hash",
            role: "admin",
            isActive: true
        });

        testProcess = await Process.create({
            processName: `Engine Process ${testId}`,
            processCode: `EP${testId}`
        });

        testBrand = await Brand.create({
            brandName: `Engine Brand ${testId}`,
            brandCode: `EB${testId}`,
            country: "IN",
            region: null,
            timezone: "Asia/Kolkata"
        });

        testEmployee = await Employee.create({
            employeeCode: `EE${testId}`,
            fullName: "Engine Test Employee",
            processCapabilities: [
                {
                    process: testProcess._id,
                    proficiency: "advanced"
                }
            ],
            maxDailyHours: 8,
            maxWeeklyHours: 40,
            employmentStatus: "active",
            timezone: "Asia/Kolkata"
        });

        testAssignment = await Assignment.create({
            employeeId: testEmployee._id,
            brandId: testBrand._id,
            processId: testProcess._id,
            allocationPercentage: 100,
            assignmentType: "primary",
            effectiveFrom: new Date(`${testYear}-01-01T00:00:00.000Z`),
            effectiveUntil: null,
            isActive: true
        });

        testOperatingRule = await OperatingRule.create({
            brandId: testBrand._id,
            processId: testProcess._id,
            operatingDays: [1],
            operatesOnPublicHolidays: false,
            shifts: [
                {
                    shiftName: "Morning",
                    startTime: "09:00",
                    endTime: "17:00",
                    crossesMidnight: false
                }
            ],
            staffingRequirements: [
                {
                    dayOfWeek: 1,
                    shiftName: "Morning",
                    minimumEmployees: 1
                }
            ],
            isActive: true
        });

        testRoster = await Roster.create({
            rosterName: `Engine Integration Roster ${testId}`,
            month: testMonth,
            year: testYear,
            periodStart: new Date(`${testYear}-11-01T00:00:00.000Z`),
            periodEnd: new Date(`${testYear}-11-30T00:00:00.000Z`),
            version: rosterVersionBase + 1,
            generatedBy: testUser._id,
            status: "draft"
        });

        console.log("Temporary test data created.\n");


        // ======================================
        // SCENARIO 1: SUCCESSFUL ROSTER GENERATION
        // ======================================

        let generationResult;

        await test("Engine 1 generates a roster successfully", async () => {
            generationResult = await generateRosterWithEngine1(
                testRoster._id
            );

            if (!generationResult) {
                throw new Error("Generation result was not returned.");
            }

            console.log("\n========== SUCCESSFUL GENERATION SUMMARY ==========\n");

            console.log(
                "SUMMARY:",
                JSON.stringify(generationResult.summary, null, 2)
            );

            console.log("\n============================================\n");
        });


        // ======================================
        // VERIFY SUCCESSFUL GENERATION
        // ======================================

        await test("Generation status is completed", async () => {
            if (generationResult.generationStatus !== "completed") {
                throw new Error(
                    `Expected completed, received ${generationResult.generationStatus}`
                );
            }

            if (generationResult.success !== true) {
                throw new Error("Generation should be successful.");
            }
        });

        await test("Exactly four Monday staffing slots are generated", async () => {
            const slots = generationResult.details.staffingSlots;

            if (slots.length !== 4) {
                throw new Error(
                    `Expected 4 Monday slots in November 2091, found ${slots.length}.`
                );
            }
        });

        await test("One employee is allocated to every staffing slot", async () => {
            if (generationResult.summary.totalSlots !== 4) {
                throw new Error("Total staffing slot count is incorrect.");
            }

            if (generationResult.summary.validAllocations !== 4) {
                throw new Error("Expected four valid allocations.");
            }

            if (generationResult.summary.unfilledSlots !== 0) {
                throw new Error("There should be no unfilled slots.");
            }
        });

        await test("Four roster entries are created", async () => {
            if (generationResult.summary.createdEntries !== 4) {
                throw new Error(
                    `Expected 4 entries, found ${generationResult.summary.createdEntries}.`
                );
            }

            const entries = await RosterEntry.find({
                rosterId: testRoster._id
            });

            if (entries.length !== 4) {
                throw new Error(
                    `Expected 4 database entries, found ${entries.length}.`
                );
            }
        });

        await test("All generated entries use the correct employee", async () => {
            const entries = await RosterEntry.find({
                rosterId: testRoster._id
            });

            if (entries.length !== 4) {
                throw new Error("Expected exactly four entries.");
            }

            const allCorrect = entries.every(
                (entry) =>
                    entry.employeeId.toString() === testEmployee._id.toString()
            );

            if (!allCorrect) {
                throw new Error("An entry has an incorrect employee.");
            }
        });

        await test("Generated entries contain the correct assignment", async () => {
            const entries = await RosterEntry.find({
                rosterId: testRoster._id
            });

            if (entries.length !== 4) {
                throw new Error("Expected exactly four entries.");
            }

            const allCorrect = entries.every(
                (entry) =>
                    entry.assignmentId.toString() === testAssignment._id.toString()
            );

            if (!allCorrect) {
                throw new Error("An entry has an incorrect assignment.");
            }
        });

        await test("Generated roster remains a draft", async () => {
            const savedRoster = await Roster.findById(testRoster._id);

            if (savedRoster.status !== "draft") {
                throw new Error("Engine 1 should not publish the roster.");
            }
        });


        // ======================================
        // INPUT VALIDATION
        // ======================================

        await test("Missing roster ID is rejected", async () => {
            let errorOccurred = false;

            try {
                await generateRosterWithEngine1(null);
            } catch (error) {
                errorOccurred = true;

                if (!error.message.includes("Roster ID is required")) {
                    throw error;
                }
            }

            if (!errorOccurred) {
                throw new Error("Expected missing roster ID to be rejected.");
            }
        });

        await test("Non-existent roster is rejected", async () => {
            const fakeRosterId = new mongoose.Types.ObjectId();

            let errorOccurred = false;

            try {
                await generateRosterWithEngine1(fakeRosterId);
            } catch (error) {
                errorOccurred = true;

                if (!error.message.includes("Roster not found")) {
                    throw error;
                }
            }

            if (!errorOccurred) {
                throw new Error("Expected non-existent roster to be rejected.");
            }
        });


        // ======================================
        // SCENARIO 2: CROSS-ROSTER SHIFT OVERLAP
        // ======================================

        console.log("\n========== CROSS-ROSTER OVERLAP SCENARIO ==========\n");

        overlapRoster = await Roster.create({
            rosterName: `Cross Roster Overlap ${testId}`,
            month: testMonth,
            year: testYear,
            periodStart: new Date(`${testYear}-11-01T00:00:00.000Z`),
            periodEnd: new Date(`${testYear}-11-30T00:00:00.000Z`),
            version: rosterVersionBase + 2,
            generatedBy: testUser._id,
            status: "draft"
        });

        await OperatingRule.updateOne(
            { _id: testOperatingRule._id },
            {
                $set: {
                    shifts: [
                        {
                            shiftName: "Afternoon",
                            startTime: "14:00",
                            endTime: "18:00",
                            crossesMidnight: false
                        }
                    ],
                    staffingRequirements: [
                        {
                            dayOfWeek: 1,
                            shiftName: "Afternoon",
                            minimumEmployees: 1
                        }
                    ]
                }
            }
        );

        let overlapGenerationResult;

        await test("Engine 1 rejects shifts overlapping another roster", async () => {
            overlapGenerationResult = await generateRosterWithEngine1(
                overlapRoster._id
            );

            if (!overlapGenerationResult) {
                throw new Error("Generation result was not returned.");
            }

            console.log(
                "CROSS-ROSTER GENERATION SUMMARY:",
                JSON.stringify(overlapGenerationResult.summary, null, 2)
            );

            if (overlapGenerationResult.summary.totalSlots !== 4) {
                throw new Error("Expected four staffing slots.");
            }

            if (overlapGenerationResult.summary.unfilledSlots !== 4) {
                throw new Error(
                    `Expected four unfilled slots, found ${overlapGenerationResult.summary.unfilledSlots}.`
                );
            }

            if (overlapGenerationResult.details.allocations.length !== 0) {
                throw new Error(
                    "An employee with an overlapping shift was allocated."
                );
            }
        });

        await test("Existing overlapping shifts are the reason for rejection", async () => {
            const unfilledSlots =
                overlapGenerationResult.details.allocationResult.unfilledSlots;

            const rejectedEmployee = unfilledSlots.every((item) =>
                item.rejectedEmployees.some((rejected) => {
                    const isCorrectEmployee =
                        rejected.employeeId.toString() === testEmployee._id.toString();

                    const hasOverlapReason =
                        JSON.stringify(rejected.reasons)
                            .toLowerCase()
                            .includes("overlap");

                    return isCorrectEmployee && hasOverlapReason;
                })
            );

            if (!rejectedEmployee) {
                throw new Error(
                    "The employee was not rejected for the expected overlap reason."
                );
            }
        });

        await test("No overlapping entries are created in the second roster", async () => {
            const entries = await RosterEntry.find({
                rosterId: overlapRoster._id
            });

            if (entries.length !== 0) {
                throw new Error(
                    `Expected zero entries, found ${entries.length}.`
                );
            }

            if (overlapGenerationResult.summary.createdEntries !== 0) {
                throw new Error("No entries should have been generated.");
            }
        });

        await test("Cross-roster overlap produces coverage gap conflicts", async () => {
            const savedConflicts = await RosterConflict.find({
                rosterId: overlapRoster._id
            });

            if (savedConflicts.length !== 4) {
                throw new Error(
                    `Expected 4 coverage gap conflicts, found ${savedConflicts.length}.`
                );
            }

            const allCoverageGaps = savedConflicts.every(
                (conflict) => conflict.conflictType === "coverage_gap"
            );

            if (!allCoverageGaps) {
                throw new Error(
                    "All conflicts should have type coverage_gap."
                );
            }
        });


        // ======================================
        // SCENARIO 3: DAILY WORKING-HOUR LIMIT
        // ======================================

        console.log("\n========== DAILY WORKING-HOUR LIMIT SCENARIO ==========\n");

        dailyLimitRoster = await Roster.create({
            rosterName: `Daily Limit Roster ${testId}`,
            month: testMonth,
            year: testYear,
            periodStart: new Date(`${testYear}-11-01T00:00:00.000Z`),
            periodEnd: new Date(`${testYear}-11-30T00:00:00.000Z`),
            version: rosterVersionBase + 3,
            generatedBy: testUser._id,
            status: "draft"
        });

        // The first roster already has 09:00–17:00 shifts.
        // The new shift is 17:00–21:00.
        // These shifts touch but do not overlap.
        // Together they would make 12 working hours on one day.

        await OperatingRule.updateOne(
            { _id: testOperatingRule._id },
            {
                $set: {
                    operatingDays: [1],
                    shifts: [
                        {
                            shiftName: "Evening",
                            startTime: "17:00",
                            endTime: "21:00",
                            crossesMidnight: false
                        }
                    ],
                    staffingRequirements: [
                        {
                            dayOfWeek: 1,
                            shiftName: "Evening",
                            minimumEmployees: 1
                        }
                    ]
                }
            }
        );

        let dailyLimitResult;

        await test("Engine 1 rejects shifts that exceed the daily working-hour limit", async () => {
            dailyLimitResult = await generateRosterWithEngine1(
                dailyLimitRoster._id
            );

            if (!dailyLimitResult) {
                throw new Error("Generation result was not returned.");
            }

            console.log(
                "DAILY LIMIT GENERATION SUMMARY:",
                JSON.stringify(dailyLimitResult.summary, null, 2)
            );

            if (dailyLimitResult.summary.totalSlots !== 4) {
                throw new Error("Expected four Monday staffing slots.");
            }

            if (dailyLimitResult.summary.unfilledSlots !== 4) {
                throw new Error(
                    `Expected 4 unfilled slots, found ${dailyLimitResult.summary.unfilledSlots}.`
                );
            }

            if (dailyLimitResult.summary.validAllocations !== 0) {
                throw new Error("No allocation should pass the daily limit.");
            }
        });

        await test("Daily working-hour limit is the reason for rejection", async () => {
            const unfilledSlots =
                dailyLimitResult.details.allocationResult.unfilledSlots;

            const allRejectedForDailyLimit = unfilledSlots.every((item) =>
                item.rejectedEmployees.some((rejected) => {
                    const isCorrectEmployee =
                        rejected.employeeId.toString() === testEmployee._id.toString();

                    const hasDailyLimitReason =
                        rejected.reasons.includes(
                            "Employee daily working-hour limit would be exceeded."
                        );

                    return isCorrectEmployee && hasDailyLimitReason;
                })
            );

            if (!allRejectedForDailyLimit) {
                throw new Error(
                    "The employee was not rejected for exceeding the daily working-hour limit."
                );
            }
        });

        await test("Daily limit rejection does not create roster entries", async () => {
            const entries = await RosterEntry.find({
                rosterId: dailyLimitRoster._id
            });

            if (entries.length !== 0) {
                throw new Error(
                    `Expected zero entries, found ${entries.length}.`
                );
            }
        });


        // ======================================
        // SCENARIO 4: WEEKLY WORKING-HOUR LIMIT
        // ======================================

        console.log("\n========== WEEKLY WORKING-HOUR LIMIT SCENARIO ==========\n");

        weeklyLimitRoster = await Roster.create({
            rosterName: `Weekly Limit Roster ${testId}`,
            month: testMonth,
            year: testYear,
            periodStart: new Date(`${testYear}-11-01T00:00:00.000Z`),
            periodEnd: new Date(`${testYear}-11-30T00:00:00.000Z`),
            version: rosterVersionBase + 4,
            generatedBy: testUser._id,
            status: "draft"
        });

        // November 5, 2091 is Monday.
        // Roster A already contains an 8-hour shift on November 5.
        // Add 8-hour shifts from Tuesday to Friday.
        // Total existing work for November 5–11 becomes 40 hours.
        // The Saturday November 10 shift must be rejected.

        const additionalWeeklyEntries = [];

        for (let day = 6; day <= 9; day++) {
            additionalWeeklyEntries.push({
                rosterId: testRoster._id,
                employeeId: testEmployee._id,
                brandId: testBrand._id,
                processId: testProcess._id,
                assignmentId: testAssignment._id,
                workDate: new Date(
                    `${testYear}-11-${String(day).padStart(2, "0")}T00:00:00.000Z`
                ),
                shiftName: "Existing Weekly Shift",
                startTime: "09:00",
                endTime: "17:00",
                allocatedHours: 8,
                allocationType: "primary",
                source: "manual",
                status: "scheduled"
            });
        }

        await RosterEntry.insertMany(additionalWeeklyEntries);

        await test("Forty existing working hours are stored for the target week", async () => {
            const entries = await RosterEntry.find({
                rosterId: testRoster._id,
                employeeId: testEmployee._id,
                workDate: {
                    $gte: new Date(`${testYear}-11-05T00:00:00.000Z`),
                    $lte: new Date(`${testYear}-11-09T23:59:59.999Z`)
                },
                status: "scheduled"
            });

            const totalHours = entries.reduce(
                (total, entry) => total + entry.allocatedHours,
                0
            );

            if (totalHours !== 40) {
                throw new Error(
                    `Expected 40 existing hours, found ${totalHours}.`
                );
            }
        });

        // Saturday is day 6.
        // The 4-hour shift would increase the weekly total from 40 to 44.

        await OperatingRule.updateOne(
            { _id: testOperatingRule._id },
            {
                $set: {
                    operatingDays: [6],
                    shifts: [
                        {
                            shiftName: "Saturday",
                            startTime: "09:00",
                            endTime: "13:00",
                            crossesMidnight: false
                        }
                    ],
                    staffingRequirements: [
                        {
                            dayOfWeek: 6,
                            shiftName: "Saturday",
                            minimumEmployees: 1
                        }
                    ]
                }
            }
        );

        let weeklyLimitResult;

        await test("Engine 1 rejects the shift that exceeds the weekly working-hour limit", async () => {
            weeklyLimitResult = await generateRosterWithEngine1(
                weeklyLimitRoster._id
            );

            if (!weeklyLimitResult) {
                throw new Error("Generation result was not returned.");
            }

            console.log(
                "WEEKLY LIMIT GENERATION SUMMARY:",
                JSON.stringify(weeklyLimitResult.summary, null, 2)
            );

            if (weeklyLimitResult.summary.totalSlots !== 4) {
                throw new Error("Expected four Saturday staffing slots.");
            }

            if (weeklyLimitResult.summary.unfilledSlots !== 1) {
                throw new Error(
                    `Expected one unfilled Saturday slot, found ${weeklyLimitResult.summary.unfilledSlots}.`
                );
            }

            if (weeklyLimitResult.summary.validAllocations !== 3) {
                throw new Error(
                    `Expected three valid allocations, found ${weeklyLimitResult.summary.validAllocations}.`
                );
            }
        });

        await test("Weekly working-hour limit is the reason for rejection", async () => {
            const unfilledSlots =
                weeklyLimitResult.details.allocationResult.unfilledSlots;

            if (unfilledSlots.length !== 1) {
                throw new Error("Expected exactly one rejected staffing slot.");
            }

            const rejectedEmployee = unfilledSlots[0].rejectedEmployees.some(
                (rejected) => {
                    const isCorrectEmployee =
                        rejected.employeeId.toString() === testEmployee._id.toString();

                    const hasWeeklyLimitReason =
                        rejected.reasons.includes(
                            "Employee weekly working-hour limit would be exceeded."
                        );

                    return isCorrectEmployee && hasWeeklyLimitReason;
                }
            );

            if (!rejectedEmployee) {
                throw new Error(
                    "The employee was not rejected for exceeding the weekly working-hour limit."
                );
            }
        });

        await test("Other Saturday slots are allocated and three entries are created", async () => {
            const entries = await RosterEntry.find({
                rosterId: weeklyLimitRoster._id
            });

            if (entries.length !== 3) {
                throw new Error(
                    `Expected 3 generated entries, found ${entries.length}.`
                );
            }

            if (weeklyLimitResult.summary.createdEntries !== 3) {
                throw new Error(
                    "Expected exactly three successfully created roster entries."
                );
            }
        });

        // Remove the original Monday morning shifts.
        // We will create one controlled Monday shift
        // separately in boundaryExistingRoster.

        await RosterEntry.deleteMany({
            rosterId: testRoster._id,
            shiftName: "Morning"
        });

        // ======================================
        // SCENARIO: MAXIMUM CONSECUTIVE WORKING DAYS
        // ======================================

        console.log("\n========== CONSECUTIVE WORKING DAYS SCENARIO ==========\n");

        // November 6–9 already have scheduled entries
        // from the weekly working-hour scenario.
        //
        // We will add November 10 and 11 to complete
        // a six-day working streak.

        consecutiveExistingRoster = await Roster.create({
            rosterName: `Consecutive Existing Roster ${testId}`,
            month: 11,
            year: testYear,
            periodStart: new Date(`${testYear}-11-01T00:00:00.000Z`),
            periodEnd: new Date(`${testYear}-11-30T00:00:00.000Z`),
            version: rosterVersionBase + 8,
            generatedBy: testUser._id,
            status: "draft"
        });

        consecutiveRoster = await Roster.create({
            rosterName: `Consecutive Days Roster ${testId}`,
            month: 11,
            year: testYear,
            periodStart: new Date(`${testYear}-11-01T00:00:00.000Z`),
            periodEnd: new Date(`${testYear}-11-30T00:00:00.000Z`),
            version: rosterVersionBase + 9,
            generatedBy: testUser._id,
            status: "draft"
        });

        // Add the final two days of the existing six-day streak.
        await RosterEntry.insertMany(
            [10, 11].map((day) => ({
                rosterId: consecutiveExistingRoster._id,
                employeeId: testEmployee._id,
                brandId: testBrand._id,
                processId: testProcess._id,
                assignmentId: testAssignment._id,
                workDate: new Date(
                    `${testYear}-11-${String(day).padStart(2, "0")}T00:00:00.000Z`
                ),
                shiftName: "Existing Consecutive Shift",
                startTime: "09:00",
                endTime: "17:00",
                allocatedHours: 8,
                allocationType: "primary",
                source: "manual",
                status: "scheduled"
            }))
        );

        // Increase weekly limit so this test isolates
        // the consecutive-working-days rule.
        await Employee.updateOne(
            { _id: testEmployee._id },
            { $set: { maxWeeklyHours: 100 } }
        );

        // Configure Monday shifts.
        await OperatingRule.updateOne(
            { _id: testOperatingRule._id },
            {
                $set: {
                    operatingDays: [1],
                    shifts: [
                        {
                            shiftName: "Consecutive Test",
                            startTime: "09:00",
                            endTime: "17:00",
                            crossesMidnight: false
                        }
                    ],
                    staffingRequirements: [
                        {
                            dayOfWeek: 1,
                            shiftName: "Consecutive Test",
                            minimumEmployees: 1
                        }
                    ]
                }
            }
        );

        let consecutiveGenerationResult;

        await test("Engine 1 rejects allocations that create a seventh consecutive working day", async () => {
            consecutiveGenerationResult = await generateRosterWithEngine1(
                consecutiveRoster._id
            );

            if (!consecutiveGenerationResult) {
                throw new Error("Generation result was not returned.");
            }

            console.log(
                "CONSECUTIVE DAYS GENERATION SUMMARY:",
                JSON.stringify(consecutiveGenerationResult.summary, null, 2)
            );

            if (consecutiveGenerationResult.summary.totalSlots !== 4) {
                throw new Error("Expected four Monday staffing slots.");
            }

            if (consecutiveGenerationResult.summary.unfilledSlots !== 2) {
                throw new Error(
                    `Expected 2 unfilled slots, found ${consecutiveGenerationResult.summary.unfilledSlots}.`
                );
            }

            if (consecutiveGenerationResult.summary.validAllocations !== 2) {
                throw new Error(
                    `Expected 2 valid allocations, found ${consecutiveGenerationResult.summary.validAllocations}.`
                );
            }

            if (consecutiveGenerationResult.summary.createdEntries !== 2) {
                throw new Error(
                    `Expected 2 created entries, found ${consecutiveGenerationResult.summary.createdEntries}.`
                );
            }
        });

        await test("Previous and future consecutive shifts are the rejection reasons", async () => {
            const unfilledSlots =
                consecutiveGenerationResult.details.allocationResult.unfilledSlots;

            const rejectedDates = unfilledSlots.map((item) =>
                new Date(item.slot.workDate).toISOString().slice(0, 10)
            );

            const expectedDates = [
                `${testYear}-11-05`,
                `${testYear}-11-12`
            ];

            for (const expectedDate of expectedDates) {
                if (!rejectedDates.includes(expectedDate)) {
                    throw new Error(
                        `Expected ${expectedDate} to be rejected.`
                    );
                }
            }

            const allRejectedForConsecutiveDays = unfilledSlots.every((item) =>
                item.rejectedEmployees.some((rejected) =>
                    rejected.reasons.some((reason) =>
                        reason.includes("6 consecutive days")
                    )
                )
            );

            if (!allRejectedForConsecutiveDays) {
                throw new Error(
                    "A rejected allocation did not contain the consecutive-days reason."
                );
            }
        });

        await test("Only November 19 and 26 receive generated roster entries", async () => {
            const entries = await RosterEntry.find({
                rosterId: consecutiveRoster._id
            });

            if (entries.length !== 2) {
                throw new Error(
                    `Expected 2 generated entries, found ${entries.length}.`
                );
            }

            const generatedDates = entries.map((entry) =>
                new Date(entry.workDate).toISOString().slice(0, 10)
            );

            const expectedDates = [
                `${testYear}-11-19`,
                `${testYear}-11-26`
            ];

            for (const expectedDate of expectedDates) {
                if (!generatedDates.includes(expectedDate)) {
                    throw new Error(
                        `Expected a generated entry for ${expectedDate}.`
                    );
                }
            }

            // Clean up shifts created by earlier scenarios.
            // These shifts must not affect the minimum-rest scenario.

            await RosterEntry.deleteMany({
                rosterId: {
                    $in: [
                        testRoster._id,
                        consecutiveRoster._id,
                        consecutiveExistingRoster._id
                    ]
                }
            });

            // Restore the employee's original weekly-hour limit.
            await Employee.updateOne(
                { _id: testEmployee._id },
                { $set: { maxWeeklyHours: 40 } }
            );

            console.log("Previous scenario entries cleaned up.\n");
        });

        // ======================================
        // SCENARIO 5: MINIMUM REST AT ROSTER BOUNDARY
        // ======================================

        console.log("\n========== MINIMUM REST BOUNDARY SCENARIO ==========\n");

        // Create a separate roster for the existing Monday shift.
        // Create a separate roster for the existing Monday shift.
        boundaryExistingRoster = await Roster.create({
            rosterName: `Boundary Existing Roster ${testId}`,
            month: 11,
            year: testYear,
            periodStart: new Date(`${testYear}-11-01T00:00:00.000Z`),
            periodEnd: new Date(`${testYear}-11-30T00:00:00.000Z`),
            version: rosterVersionBase + 6,
            generatedBy: testUser._id,
            status: "draft"
        });

        // Create the complete November roster.
        boundaryRoster = await Roster.create({
            rosterName: `Boundary Rest Roster ${testId}`,
            month: 11,
            year: testYear,
            periodStart: new Date(`${testYear}-11-01T00:00:00.000Z`),
            periodEnd: new Date(`${testYear}-11-30T00:00:00.000Z`),
            version: rosterVersionBase + 7,
            generatedBy: testUser._id,
            status: "draft"
        });

        // Existing shift on Monday, December 1.
        // This shift belongs to another roster.
        await RosterEntry.create({
            rosterId: boundaryExistingRoster._id,
            employeeId: testEmployee._id,
            brandId: testBrand._id,
            processId: testProcess._id,
            assignmentId: testAssignment._id,
            workDate: new Date(`${testYear}-11-26T00:00:00.000Z`),
            shiftName: "Monday Morning",
            startTime: "09:00",
            endTime: "17:00",
            allocatedHours: 8,
            allocationType: "primary",
            source: "manual",
            status: "scheduled"
        });

        // Configure a Sunday night shift.
        // Sunday shift: 20:00–23:00.
        // Monday shift starts at 09:00.
        // Rest period = 10 hours.
        await OperatingRule.updateOne(
            { _id: testOperatingRule._id },
            {
                $set: {
                    operatingDays: [0],
                    shifts: [
                        {
                            shiftName: "Sunday Night",
                            startTime: "20:00",
                            endTime: "23:00",
                            crossesMidnight: false
                        }
                    ],
                    staffingRequirements: [
                        {
                            dayOfWeek: 0,
                            shiftName: "Sunday Night",
                            minimumEmployees: 1
                        }
                    ]
                }
            }
        );

        let boundaryGenerationResult;

        await test("Engine 1 rejects an employee with insufficient rest across the roster boundary", async () => {
            boundaryGenerationResult = await generateRosterWithEngine1(
                boundaryRoster._id
            );

            if (!boundaryGenerationResult) {
                throw new Error("Generation result was not returned.");
            }

            console.log(
                "BOUNDARY GENERATION SUMMARY:",
                JSON.stringify(boundaryGenerationResult.summary, null, 2)
            );

            if (boundaryGenerationResult.summary.totalSlots !== 4) {
                throw new Error(
                    `Expected 4 Sunday staffing slots, found ${boundaryGenerationResult.summary.totalSlots}.`
                );
            }

            if (boundaryGenerationResult.summary.unfilledSlots !== 1) {
                throw new Error(
                    `Expected 1 unfilled slot, found ${boundaryGenerationResult.summary.unfilledSlots}.`
                );
            }

            if (boundaryGenerationResult.summary.validAllocations !== 3) {
                throw new Error(
                    `Expected 3 valid allocations, found ${boundaryGenerationResult.summary.validAllocations}.`
                );
            }

            if (boundaryGenerationResult.summary.createdEntries !== 3) {
                throw new Error(
                    `Expected 3 created entries, found ${boundaryGenerationResult.summary.createdEntries}.`
                );
            }
        });

        await test("Monday shift from another roster is detected as the rest-period conflict", async () => {
            const unfilledSlots =
                boundaryGenerationResult.details.allocationResult.unfilledSlots;

            if (unfilledSlots.length !== 1) {
                throw new Error("Expected exactly one unfilled slot.");
            }

            const rejectedEmployee = unfilledSlots[0].rejectedEmployees.some(
                (rejected) => {
                    const isCorrectEmployee =
                        rejected.employeeId.toString() === testEmployee._id.toString();

                    const hasRestReason = rejected.reasons.some(reason =>
                        reason.includes("11 hours of rest")
                    );

                    return isCorrectEmployee && hasRestReason;
                }
            );

            if (!rejectedEmployee) {
                throw new Error(
                    "The employee was not rejected for insufficient rest."
                );
            }
        });

        await test("Insufficient rest prevents the November 25 Sunday roster entry", async () => {
            const entries = await RosterEntry.find({
                rosterId: boundaryRoster._id
            });

            if (entries.length !== 3) {
                throw new Error(
                    `Expected 3 generated entries, found ${entries.length}.`
                );
            }

            const november25Entry = entries.some((entry) =>
                new Date(entry.workDate).toISOString().slice(0, 10) ===
                `${testYear}-11-25`
            );

            if (november25Entry) {
                throw new Error(
                    "An entry was incorrectly created for November 25."
                );
            }

            if (boundaryGenerationResult.summary.createdEntries !== 3) {
                throw new Error("Expected exactly three generated entries.");
            }
        });

        await test("Minimum rest violation produces a saved coverage gap conflict", async () => {
            const savedConflicts = await RosterConflict.find({
                rosterId: boundaryRoster._id
            });

            if (savedConflicts.length !== 1) {
                throw new Error(
                    `Expected one saved conflict, found ${savedConflicts.length}.`
                );
            }

            if (savedConflicts[0].conflictType !== "coverage_gap") {
                throw new Error(
                    "Expected the conflict type to be coverage_gap."
                );
            }
        });


        // ======================================
        // SCENARIO 5: STAFFING GAP
        // ======================================

        console.log("\n========== STAFFING GAP SCENARIO ==========\n");

        coverageGapRoster = await Roster.create({
            rosterName: `Coverage Gap Roster ${testId}`,
            month: testMonth,
            year: testYear,
            periodStart: new Date(`${testYear}-11-01T00:00:00.000Z`),
            periodEnd: new Date(`${testYear}-11-30T00:00:00.000Z`),
            version: rosterVersionBase + 5,
            generatedBy: testUser._id,
            status: "draft"
        });

        // Restore the original Monday morning rule.
        await OperatingRule.updateOne(
            { _id: testOperatingRule._id },
            {
                $set: {
                    operatingDays: [1],
                    shifts: [
                        {
                            shiftName: "Morning",
                            startTime: "09:00",
                            endTime: "17:00",
                            crossesMidnight: false
                        }
                    ],
                    staffingRequirements: [
                        {
                            dayOfWeek: 1,
                            shiftName: "Morning",
                            minimumEmployees: 1
                        }
                    ]
                }
            }
        );

        await Employee.updateOne(
            { _id: testEmployee._id },
            { $set: { employmentStatus: "inactive" } }
        );

        let gapGenerationResult;

        await test("Engine 1 detects unfilled staffing slots", async () => {
            gapGenerationResult = await generateRosterWithEngine1(
                coverageGapRoster._id
            );

            if (!gapGenerationResult) {
                throw new Error("Generation result was not returned.");
            }

            console.log(
                "GAP GENERATION SUMMARY:",
                JSON.stringify(gapGenerationResult.summary, null, 2)
            );

            if (gapGenerationResult.summary.totalSlots !== 4) {
                throw new Error("Expected four staffing slots.");
            }

            if (gapGenerationResult.summary.unfilledSlots !== 4) {
                throw new Error(
                    `Expected four unfilled slots, found ${gapGenerationResult.summary.unfilledSlots}.`
                );
            }
        });

        await test("No employee is incorrectly allocated to unavailable staffing slots", async () => {
            if (gapGenerationResult.details.allocations.length !== 0) {
                throw new Error(
                    "Inactive employee should not receive any allocations."
                );
            }

            if (gapGenerationResult.summary.createdEntries !== 0) {
                throw new Error(
                    "No roster entries should be created for unfilled slots."
                );
            }
        });

        await test("Coverage gap conflicts are saved in MongoDB", async () => {
            const savedConflicts = await RosterConflict.find({
                rosterId: coverageGapRoster._id
            });

            console.log(
                "SAVED COVERAGE GAP CONFLICTS:",
                JSON.stringify(savedConflicts, null, 2)
            );

            if (savedConflicts.length !== 4) {
                throw new Error(
                    `Expected 4 saved conflicts, found ${savedConflicts.length}.`
                );
            }

            const allCoverageGaps = savedConflicts.every(
                (conflict) => conflict.conflictType === "coverage_gap"
            );

            if (!allCoverageGaps) {
                throw new Error(
                    "All saved conflicts should have type coverage_gap."
                );
            }
        });

        await test("Saved conflicts belong to the correct roster", async () => {
            const savedConflicts = await RosterConflict.find({
                rosterId: coverageGapRoster._id
            });

            if (savedConflicts.length !== 4) {
                throw new Error("Expected four saved conflicts.");
            }

            const allCorrect = savedConflicts.every(
                (conflict) =>
                    conflict.rosterId.toString() === coverageGapRoster._id.toString()
            );

            if (!allCorrect) {
                throw new Error(
                    "A conflict is linked to the wrong roster."
                );
            }
        });

    } catch (error) {
        console.log("\nTEST SETUP ERROR:", error.message);
        failed++;

    } finally {
        console.log("\nCleaning temporary test records...");

        if (mongoose.connection.readyState !== 0) {
            try {
                await cleanupEngine1IntegrationFixture();
                console.log("Temporary test records cleaned up.");
            } catch (cleanupError) {
                failed++;
                console.error("Fixture cleanup failed:", cleanupError.message);
            } finally {
                await mongoose.disconnect();
                console.log("MongoDB connection closed.");
            }
        }

        console.log("\n========== TEST SUMMARY ==========");
        console.log(`Total Passed: ${passed}`);
        console.log(`Total Failed: ${failed}`);

        if (failed > 0) {
            console.log("Some integration tests failed.");
            process.exitCode = 1;
        } else {
            console.log("🎉 ALL ROSTER ENGINE 1 INTEGRATION TESTS PASSED!");
        }
    }
};

runTests();
