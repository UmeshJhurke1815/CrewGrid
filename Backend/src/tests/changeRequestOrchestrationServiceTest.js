
import mongoose from "mongoose";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

import {
    User,
    Employee,
    Assignment,
    Roster,
    RosterEntry,
    RosterChangeRequest,
    RosterChangePlan
} from "../models/index.js";

import {
    processChangeRequest
} from "../services/redistribution/changeRequestOrchestrationService.js";


// Load .env from Backend folder
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({
    path: path.resolve(__dirname, "../../.env")
});


const runTests = async () => {

    let testUser;
    let employee1;
    let employee2;
    let employee3;

    let testRoster;
    let testEntry;
    let secondTestEntry;
    let testRequest;

    let assignment1;
    let assignment2;

    try {

        // ==========================================
        // DATABASE CONNECTION
        // ==========================================

        if (!process.env.MONGODB_TEST_URI) {
            throw new Error("MONGODB_TEST_URI is missing from .env");
        }

        await mongoose.connect(process.env.MONGODB_TEST_URI);

        console.log("Test MongoDB Connected Successfully!");

        const testDate = new Date("2098-01-15T00:00:00.000Z");

        const brandId = new mongoose.Types.ObjectId();
        const processId = new mongoose.Types.ObjectId();

        // ==========================================
        // TEST DATA CREATION
        // ==========================================

        // 1. Create temporary User
        testUser = await User.create({
            name: "Orchestration Test User",
            email: `orchestration_${Date.now()}@example.com`,
            passwordHash: "temporary_test_hash",
            role: "admin"
        });

        // 2. Create original employee
        employee1 = await Employee.create({
            employeeCode: `ORTEST1_${Date.now()}`,
            fullName: "Original Employee",
            employmentStatus: "active"
        });

        // 3. Create eligible replacement employee 1
        employee2 = await Employee.create({
            employeeCode: `ORTEST2_${Date.now()}`,
            fullName: "Replacement Employee One",
            employmentStatus: "active",
            maxDailyHours: 8,
            maxWeeklyHours: 40,
            processCapabilities: [
                {
                    process: processId,
                    proficiency: "intermediate"
                }
            ]
        });

        // 4. Create eligible replacement employee 2
        employee3 = await Employee.create({
            employeeCode: `ORTEST3_${Date.now()}`,
            fullName: "Replacement Employee Two",
            employmentStatus: "active",
            maxDailyHours: 8,
            maxWeeklyHours: 40,
            processCapabilities: [
                {
                    process: processId,
                    proficiency: "advanced"
                }
            ]
        });

        // 5. Create test roster
        testRoster = await Roster.create({
            rosterName: "Orchestration Test Roster",
            month: 1,
            year: 2098,
            periodStart: new Date("2098-01-01T00:00:00.000Z"),
            periodEnd: new Date("2098-01-31T00:00:00.000Z"),
            status: "draft",
            generatedBy: testUser._id
        });

        // 6. Create original roster entry
        testEntry = await RosterEntry.create({
            rosterId: testRoster._id,
            employeeId: employee1._id,
            brandId,
            processId,
            workDate: testDate,
            shiftName: "Morning Shift",
            startTime: "09:00",
            endTime: "17:00",
            allocatedHours: 8,
            status: "scheduled"
        });

        // A second affected shift verifies that each generated plan
        // replaces the complete request, not only one roster entry.
        secondTestEntry = await RosterEntry.create({
            rosterId: testRoster._id,
            employeeId: employee1._id,
            brandId,
            processId,
            workDate: new Date("2098-01-16T00:00:00.000Z"),
            shiftName: "Morning Shift",
            startTime: "09:00",
            endTime: "17:00",
            allocatedHours: 8,
            status: "scheduled"
        });

        // 7. Create primary assignment for replacement employee 1
        assignment1 = await Assignment.create({
            employeeId: employee2._id,
            brandId,
            processId,
            allocationPercentage: 100,
            assignmentType: "primary",
            effectiveFrom: new Date("2098-01-01T00:00:00.000Z"),
            effectiveUntil: new Date("2098-01-31T00:00:00.000Z"),
            isActive: true
        });

        // 8. Create primary assignment for replacement employee 2
        assignment2 = await Assignment.create({
            employeeId: employee3._id,
            brandId,
            processId,
            allocationPercentage: 100,
            assignmentType: "primary",
            effectiveFrom: new Date("2098-01-01T00:00:00.000Z"),
            effectiveUntil: new Date("2098-01-31T00:00:00.000Z"),
            isActive: true
        });

        // 9. Create pending change request
        testRequest = await RosterChangeRequest.create({
            rosterId: testRoster._id,
            changeType: "availability_approved",
            affectedEntryIds: [testEntry._id, secondTestEntry._id],
            affectedEmployeeIds: [employee1._id],
            triggeredBy: testUser._id,
            triggerSource: "system",
            reason: "Testing change request orchestration"
        });

        console.log("\nTest data created successfully.");

        // ==========================================
        // TEST 1: PROCESS CHANGE REQUEST
        // ==========================================

        console.log("\nTest 1: Process Change Request");

        const concurrentResults = await Promise.allSettled([
            processChangeRequest(testRequest._id),
            processChangeRequest(testRequest._id)
        ]);

        const successfulRuns = concurrentResults.filter(
            (result) => result.status === "fulfilled"
        );
        const rejectedRuns = concurrentResults.filter(
            (result) => result.status === "rejected"
        );

        if (successfulRuns.length !== 1 || rejectedRuns.length !== 1) {
            throw new Error("Concurrent processing was not safely limited to one worker.");
        }

        const processedRequest = successfulRuns[0].value;

        if (processedRequest.status !== "plans_generated") {
            throw new Error(
                `Expected plans_generated, received ${processedRequest.status}.`
            );
        }

        console.log(
            "PASSED: Change request was processed once; concurrent duplicate processing was rejected."
        );

        // ==========================================
        // TEST 2: VERIFY PROCESSING SUMMARY
        // ==========================================

        console.log("\nTest 2: Verify Processing Summary");

        const summary = processedRequest.metadata.processingSummary;

        if (
            !summary ||
            summary.affectedEntries !== 2 ||
            summary.plansGenerated !== 4 ||
            summary.validPlans !== 4 ||
            summary.invalidPlans !== 0
        ) {
            throw new Error(
                "Processing summary contains unexpected values."
            );
        }

        console.log(
            "PASSED: Processing summary contains the expected counts."
        );

        // ==========================================
        // TEST 3: VERIFY PLANS SAVED IN MONGODB
        // ==========================================

        console.log("\nTest 3: Verify Generated Plans");

        const savedPlans = await RosterChangePlan.find({
            changeRequestId: testRequest._id
        });

        if (savedPlans.length !== 4) {
            throw new Error(
                `Expected 4 complete plans, found ${savedPlans.length}.`
            );
        }

        if (savedPlans.some((plan) => plan.changes.length !== 2)) {
            throw new Error("Every generated plan must replace both affected entries.");
        }

        console.log(
            "PASSED: Both replacement plans were saved in MongoDB."
        );

        // ==========================================
        // TEST 4: VERIFY REPLACEMENT EMPLOYEES
        // ==========================================

        console.log("\nTest 4: Verify Replacement Employees");

        const plannedEmployeeIds = savedPlans.map(
            plan => plan.changes[0].newAllocation.employeeId.toString()
        );

        const correctEmployees =
            plannedEmployeeIds.includes(employee2._id.toString()) &&
            plannedEmployeeIds.includes(employee3._id.toString());

        if (!correctEmployees) {
            throw new Error(
                "Generated plans do not contain both expected employees."
            );
        }

        console.log(
            "PASSED: Both eligible replacement employees received plans."
        );

        // ==========================================
        // TEST 5: VERIFY PLAN RANKING
        // ==========================================

        console.log("\nTest 5: Verify Plan Ranking");

        const recommendedPlans = savedPlans.filter(
            plan => plan.isRecommended === true
        );

        const rankedPlans = savedPlans.filter(
            plan => Number.isInteger(plan.rank)
        );

        if (
            recommendedPlans.length !== 1 ||
            rankedPlans.length !== 4
        ) {
            throw new Error(
                "Expected four ranked complete plans and exactly one recommendation."
            );
        }

        const recommendedPlan = recommendedPlans[0];

        if (
            recommendedPlan.rank !== 1 ||
            recommendedPlan.status !== "recommended"
        ) {
            throw new Error(
                "The recommended plan does not have the correct rank or status."
            );
        }

        console.log(
            "PASSED: Four complete plans were ranked and exactly one was recommended."
        );

        // ==========================================
        // TEST 6: VERIFY PLAN VALIDATION
        // ==========================================

        console.log("\nTest 6: Verify Plan Validation");

        const allPlansValid = savedPlans.every(
            plan =>
                plan.status === "recommended" ||
                plan.status === "generated"
        );

        const noPlanConflicts = savedPlans.every(
            plan => plan.conflicts.length === 0
        );

        if (!allPlansValid || !noPlanConflicts) {
            throw new Error(
                "One or more generated plans failed validation."
            );
        }

        console.log(
            "PASSED: All four complete replacement plans passed validation."
        );

        // ==========================================
        // TEST 7: ORIGINAL ROSTER ENTRY UNCHANGED
        // ==========================================

        console.log("\nTest 7: Original Roster Entry Unchanged");

        const unchangedEntry = await RosterEntry.findById(
            testEntry._id
        );

        if (
            !unchangedEntry ||
            unchangedEntry.employeeId.toString() !==
                employee1._id.toString()
        ) {
            throw new Error(
                "Original roster entry was unexpectedly modified."
            );
        }

        const unchangedSecondEntry = await RosterEntry.findById(
            secondTestEntry._id
        );

        if (
            !unchangedSecondEntry ||
            unchangedSecondEntry.employeeId.toString() !== employee1._id.toString()
        ) {
            throw new Error("Second original roster entry was unexpectedly modified.");
        }

        console.log(
            "PASSED: Original roster entry remains unchanged."
        );

        // ==========================================
        // TEST 8: REQUEST STATUS PERSISTED
        // ==========================================

        console.log("\nTest 8: Verify Request Status in MongoDB");

        const savedRequest = await RosterChangeRequest.findById(
            testRequest._id
        );

        if (
            !savedRequest ||
            savedRequest.status !== "plans_generated" ||
            !savedRequest.processedAt
        ) {
            throw new Error(
                "Final change request status was not saved correctly."
            );
        }

        console.log(
            "PASSED: Final request status was saved in MongoDB."
        );

        console.log(
            "\nALL ORCHESTRATION TESTS PASSED!"
        );

    } catch (error) {

        console.error("\nTEST FAILED:", error);

        process.exitCode = 1;

    } finally {

        // ==========================================
        // CLEANUP TEMPORARY TEST DATA
        // ==========================================

        if (testRequest) {

            await RosterChangePlan.deleteMany({
                changeRequestId: testRequest._id
            });

            await RosterChangeRequest.deleteOne({
                _id: testRequest._id
            });
        }

        if (testEntry) {
            await RosterEntry.deleteOne({ _id: testEntry._id });
        }

        if (secondTestEntry) {
            await RosterEntry.deleteOne({ _id: secondTestEntry._id });
        }

        if (testRoster) {
            await Roster.deleteOne({
                _id: testRoster._id
            });
        }

        if (assignment1) {
            await Assignment.deleteOne({
                _id: assignment1._id
            });
        }

        if (assignment2) {
            await Assignment.deleteOne({
                _id: assignment2._id
            });
        }

        if (employee1) {
            await Employee.deleteOne({
                _id: employee1._id
            });
        }

        if (employee2) {
            await Employee.deleteOne({
                _id: employee2._id
            });
        }

        if (employee3) {
            await Employee.deleteOne({
                _id: employee3._id
            });
        }

        if (testUser) {
            await User.deleteOne({
                _id: testUser._id
            });
        }

        if (mongoose.connection.readyState !== 0) {
            await mongoose.disconnect();
        }

        console.log("\nTemporary test data cleaned up.");
        console.log("MongoDB Disconnected.");
    }
};

runTests();
