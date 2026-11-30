
import mongoose from "mongoose";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

import {
    Availability,
    Employee,
    User,
    Roster,
    RosterEntry,
    Assignment,
    RosterChangeRequest,
    RosterChangePlan
} from "../models/index.js";

import {
    approveAvailability
} from "../services/availabilityService.js";

// ==========================================
// LOAD ENVIRONMENT VARIABLES
// ==========================================

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({
    path: path.resolve(__dirname, "../../.env")
});

// ==========================================
// TEST FUNCTION
// ==========================================

const runTests = async () => {

    let testUser;
    let originalEmployee;
    let replacementEmployee1;
    let replacementEmployee2;

    let testRoster;
    let testRosterEntry;
    let testAvailability;

    let assignment1;
    let assignment2;

    let brandId;
    let processId;

    try {

        // ==========================================
        // CONNECT TO TEST DATABASE
        // ==========================================

        if (!process.env.MONGODB_TEST_URI) {
            throw new Error(
                "MONGODB_TEST_URI is missing from .env"
            );
        }

        await mongoose.connect(
            process.env.MONGODB_TEST_URI
        );

        console.log("Test MongoDB Connected Successfully!");

        // ==========================================
        // CREATE TEST IDENTIFIERS
        // ==========================================

        const uniqueCode = `E2INTEGRATION_${Date.now()}`;

        brandId = new mongoose.Types.ObjectId();
        processId = new mongoose.Types.ObjectId();

        const workDate = new Date(
            "2027-04-15T00:00:00.000Z"
        );

        const periodStart = new Date(
            "2027-04-01T00:00:00.000Z"
        );

        const periodEnd = new Date(
            "2027-04-30T00:00:00.000Z"
        );

        // ==========================================
        // CREATE ADMIN USER
        // ==========================================

        testUser = await User.create({
            name: "Engine 2 Integration Admin",
            email: `${uniqueCode.toLowerCase()}@example.com`,
            passwordHash: "temporary_test_password",
            role: "admin"
        });

        // ==========================================
        // CREATE ORIGINAL EMPLOYEE
        // ==========================================

        originalEmployee = await Employee.create({
            employeeCode: `${uniqueCode}_ORIGINAL`,
            fullName: "Original Employee",
            employmentStatus: "active"
        });

        // ==========================================
        // CREATE TWO REPLACEMENT EMPLOYEES
        // ==========================================

        replacementEmployee1 = await Employee.create({
            employeeCode: `${uniqueCode}_REPLACE1`,
            fullName: "Replacement Employee One",
            employmentStatus: "active",
            processCapabilities: [
                {
                    process: processId,
                    proficiency: "advanced"
                }
            ]
        });

        replacementEmployee2 = await Employee.create({
            employeeCode: `${uniqueCode}_REPLACE2`,
            fullName: "Replacement Employee Two",
            employmentStatus: "active",
            processCapabilities: [
                {
                    process: processId,
                    proficiency: "advanced"
                }
            ]
        });

        // ==========================================
        // CREATE PRIMARY ASSIGNMENTS
        // ==========================================

        assignment1 = await Assignment.create({
            employeeId: replacementEmployee1._id,
            brandId,
            processId,
            allocationPercentage: 100,
            assignmentType: "primary",
            effectiveFrom: periodStart,
            effectiveUntil: periodEnd,
            isActive: true
        });

        assignment2 = await Assignment.create({
            employeeId: replacementEmployee2._id,
            brandId,
            processId,
            allocationPercentage: 100,
            assignmentType: "primary",
            effectiveFrom: periodStart,
            effectiveUntil: periodEnd,
            isActive: true
        });

        // ==========================================
        // CREATE DRAFT ROSTER
        // ==========================================

        testRoster = await Roster.create({
            rosterName: "Engine 2 Integration Test Roster",
            month: 4,
            year: 2027,
            periodStart,
            periodEnd,
            status: "draft",
            version: 1,
            generatedBy: testUser._id
        });

        // ==========================================
        // CREATE ORIGINAL SCHEDULED SHIFT
        // ==========================================

        testRosterEntry = await RosterEntry.create({
            rosterId: testRoster._id,
            employeeId: originalEmployee._id,
            brandId,
            processId,
            workDate,
            shiftName: "Morning Shift",
            startTime: "09:00",
            endTime: "17:00",
            allocatedHours: 8,
            allocationType: "primary",
            source: "auto_generated",
            status: "scheduled"
        });

        // ==========================================
        // CREATE PENDING LEAVE REQUEST
        // ==========================================

        testAvailability = await Availability.create({
            employeeId: originalEmployee._id,
            availabilityType: "leave",
            startDate: workDate,
            endDate: workDate,
            isFullDay: true,
            status: "pending",
            reason: "Engine 2 integration test"
        });

        console.log("\nTest data created successfully.");

        console.log(
            "Original Employee:",
            originalEmployee.fullName
        );

        console.log(
            "Replacement Employees:",
            replacementEmployee1.fullName,
            "and",
            replacementEmployee2.fullName
        );

        // ==========================================
        // TEST 1: APPROVE AVAILABILITY
        // ==========================================

        console.log(
            "\nTest 1: Approving Employee Leave"
        );

        const approvedAvailability =
            await approveAvailability(
                testAvailability._id,
                testUser._id
            );

        if (approvedAvailability.status !== "approved") {
            throw new Error(
                "Availability was not approved."
            );
        }

        if (
            approvedAvailability.approvedBy.toString() !==
            testUser._id.toString()
        ) {
            throw new Error(
                "Approver was not recorded correctly."
            );
        }

        console.log(
            "PASSED: Employee leave approved successfully."
        );

        // ==========================================
        // TEST 2: AUTOMATIC CHANGE REQUEST CREATION
        // ==========================================

        console.log(
            "\nTest 2: Automatic Change Request Creation"
        );

        const changeRequest =
            await RosterChangeRequest.findOne({
                rosterId: testRoster._id,
                sourceAvailabilityId: testAvailability._id
            });

        if (!changeRequest) {
            throw new Error(
                "Engine 2 did not create a change request."
            );
        }

        if (
            changeRequest.changeType !==
            "availability_approved"
        ) {
            throw new Error(
                "Incorrect change request type."
            );
        }

        if (
            changeRequest.status !== "plans_generated"
        ) {
            throw new Error(
                `Expected plans_generated, received ${changeRequest.status}.`
            );
        }

        if (!changeRequest.processedAt) {
            throw new Error(
                "Change request was not marked as processed."
            );
        }

        console.log(
            "PASSED: Approval automatically created and processed a change request."
        );

        // ==========================================
        // TEST 3: VERIFY PROCESSING SUMMARY
        // ==========================================

        console.log(
            "\nTest 3: Verify Redistribution Summary"
        );

        const summary =
            changeRequest.metadata?.processingSummary;

        if (!summary) {
            throw new Error(
                "Processing summary was not saved."
            );
        }

        if (summary.affectedEntries !== 1) {
            throw new Error(
                `Expected 1 affected entry, received ${summary.affectedEntries}.`
            );
        }

        if (summary.plansGenerated !== 2) {
            throw new Error(
                `Expected 2 plans, received ${summary.plansGenerated}.`
            );
        }

        if (summary.validPlans !== 2) {
            throw new Error(
                `Expected 2 valid plans, received ${summary.validPlans}.`
            );
        }

        console.log(
            "PASSED: One affected shift and two valid plans were reported."
        );

        // ==========================================
        // TEST 4: VERIFY GENERATED PLANS
        // ==========================================

        console.log(
            "\nTest 4: Verify Replacement Plans"
        );

        const generatedPlans =
            await RosterChangePlan.find({
                changeRequestId: changeRequest._id
            });

        if (generatedPlans.length !== 2) {
            throw new Error(
                `Expected 2 replacement plans, received ${generatedPlans.length}.`
            );
        }

        const replacementIds = [
            replacementEmployee1._id.toString(),
            replacementEmployee2._id.toString()
        ];

        for (const plan of generatedPlans) {

            const allocation =
                plan.changes[0]?.newAllocation;

            if (!allocation) {
                throw new Error(
                    "A replacement plan has no proposed allocation."
                );
            }

            if (
                !replacementIds.includes(
                    allocation.employeeId.toString()
                )
            ) {
                throw new Error(
                    "Plan contains an unexpected replacement employee."
                );
            }

            if (
                plan.changes[0].rosterEntryId.toString() !==
                testRosterEntry._id.toString()
            ) {
                throw new Error(
                    "Plan references the wrong roster entry."
                );
            }

            if (plan.status === "invalid") {
                throw new Error(
                    "An invalid replacement plan was generated."
                );
            }

            if (plan.conflicts.length !== 0) {
                throw new Error(
                    "A valid replacement plan contains conflicts."
                );
            }
        }

        console.log(
            "PASSED: Both replacement plans contain valid candidate allocations."
        );

        // ==========================================
        // TEST 5: VERIFY PLAN RANKING
        // ==========================================

        console.log(
            "\nTest 5: Verify Plan Ranking"
        );

        const recommendedPlans =
            generatedPlans.filter(
                plan => plan.isRecommended === true
            );

        if (recommendedPlans.length !== 1) {
            throw new Error(
                `Expected exactly 1 recommended plan, received ${recommendedPlans.length}.`
            );
        }

        if (recommendedPlans[0].rank !== 1) {
            throw new Error(
                "Recommended plan does not have rank 1."
            );
        }

        if (
            !generatedPlans.every(
                plan =>
                    plan.rank !== null &&
                    plan.rank >= 1
            )
        ) {
            throw new Error(
                "One or more valid plans were not ranked."
            );
        }

        console.log(
            "PASSED: Two plans ranked and exactly one plan recommended."
        );

        // ==========================================
        // TEST 6: ORIGINAL ROSTER MUST NOT CHANGE
        // ==========================================

        console.log(
            "\nTest 6: Verify Original Roster Remains Unchanged"
        );

        const originalEntryAfterProcessing =
            await RosterEntry.findById(
                testRosterEntry._id
            );

        if (!originalEntryAfterProcessing) {
            throw new Error(
                "Original roster entry was deleted."
            );
        }

        if (
            originalEntryAfterProcessing.employeeId.toString() !==
            originalEmployee._id.toString()
        ) {
            throw new Error(
                "Original roster employee was unexpectedly changed."
            );
        }

        if (
            originalEntryAfterProcessing.status !== "scheduled"
        ) {
            throw new Error(
                "Original roster entry status was unexpectedly changed."
            );
        }

        console.log(
            "PASSED: Original roster entry remains unchanged."
        );

        // ==========================================
        // TEST 7: PLANS MUST NOT BE AUTO-APPLIED
        // ==========================================

        console.log(
            "\nTest 7: Verify Plans Await Approval"
        );

        const appliedPlans =
            await RosterChangePlan.countDocuments({
                changeRequestId: changeRequest._id,
                status: "applied"
            });

        if (appliedPlans !== 0) {
            throw new Error(
                "A replacement plan was applied automatically."
            );
        }

        console.log(
            "PASSED: Generated plans await approval before application."
        );

        // ==========================================
        // FINAL RESULT
        // ==========================================

        console.log(
            "\n======================================"
        );

        console.log(
            "ALL ENGINE 2 INTEGRATION TESTS PASSED!"
        );

        console.log(
            "======================================"
        );

    } catch (error) {

        console.error(
            "\nINTEGRATION TEST FAILED:",
            error.message
        );

        console.error(error.stack);

    } finally {

        // ==========================================
        // CLEANUP TEST DATA
        // ==========================================

        console.log(
            "\nCleaning temporary test data..."
        );

        if (testRoster) {

            await RosterChangePlan.deleteMany({
                rosterId: testRoster._id
            });

            await RosterChangeRequest.deleteMany({
                rosterId: testRoster._id
            });

            await RosterEntry.deleteMany({
                rosterId: testRoster._id
            });

            await Roster.deleteOne({
                _id: testRoster._id
            });
        }

        if (testAvailability) {
            await Availability.deleteOne({
                _id: testAvailability._id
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

        const employeeIds = [
            originalEmployee?._id,
            replacementEmployee1?._id,
            replacementEmployee2?._id
        ].filter(Boolean);

        if (employeeIds.length > 0) {
            await Employee.deleteMany({
                _id: { $in: employeeIds }
            });
        }

        if (testUser) {
            await User.deleteOne({
                _id: testUser._id
            });
        }

        console.log(
            "Temporary test data cleaned up."
        );

        if (mongoose.connection.readyState !== 0) {
            await mongoose.disconnect();

            console.log(
                "Test MongoDB disconnected."
            );
        }
    }
};

runTests();
