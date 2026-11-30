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
    generateReplacementPlans
} from "../services/redistribution/replacementPlanService.js";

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
    let testRequest;

    let assignment1;
    let assignment2;

    let inactiveAssignment;

    try {

        // Connect to the dedicated test database
        if (!process.env.MONGODB_TEST_URI) {
            throw new Error("MONGODB_TEST_URI is missing from .env");
        }

        await mongoose.connect(process.env.MONGODB_TEST_URI);

        console.log("Test MongoDB Connected Successfully!");

        const testDate = new Date("2098-01-15T00:00:00.000Z");

        // 1. Create temporary User
        testUser = await User.create({
            name: "Replacement Plan Test User",
            email: `replacement_plan_${Date.now()}@example.com`,
            passwordHash: "temporary_test_hash",
            role: "admin"
        });

        // 2. Create two eligible replacement employees
        employee1 = await Employee.create({
            employeeCode: `RPTEST1_${Date.now()}`,
            fullName: "Replacement Candidate One",
            employmentStatus: "active"
        });

        employee2 = await Employee.create({
            employeeCode: `RPTEST2_${Date.now()}`,
            fullName: "Replacement Candidate Two",
            employmentStatus: "active"
        });

        employee3 = await Employee.create({
            employeeCode: `RPTEST3_${Date.now()}`,
            fullName: "Replacement Candidate Three",
            employmentStatus: "active"
        });

        // 3. Create a test roster
        testRoster = await Roster.create({
            rosterName: "Replacement Plan Test Roster",
            month: 1,
            year: 2098,
            periodStart: new Date("2098-01-01T00:00:00.000Z"),
            periodEnd: new Date("2098-01-31T00:00:00.000Z"),
            status: "draft",
            generatedBy: testUser._id
        });

        // 4. Create the original roster entry
        const brandId = new mongoose.Types.ObjectId();
        const processId = new mongoose.Types.ObjectId();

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

        inactiveAssignment = await Assignment.create({
            employeeId: employee1._id,
            brandId,
            processId,
            allocationPercentage: 100,
            assignmentType: "primary",
            effectiveFrom: new Date("2098-01-01T00:00:00.000Z"),
            effectiveUntil: new Date("2098-01-31T00:00:00.000Z"),
            isActive: false
        });

        // 5. Create a change request
        testRequest = await RosterChangeRequest.create({
            rosterId: testRoster._id,
            changeType: "availability_approved",
            affectedEntryIds: [testEntry._id],
            affectedEmployeeIds: [employee1._id],
            triggeredBy: testUser._id,
            triggerSource: "system",
            reason: "Testing replacement plan generation"
        });

        console.log("\nTest data created successfully.");

        // 6. Prepare eligible candidates
        const candidates = [
            {
                employee: employee2,
                workload: {
                    dailyHours: 0,
                    weeklyHours: 8
                }
            },
            {
                employee: employee3,
                workload: {
                    dailyHours: 0,
                    weeklyHours: 16
                }
            }
        ];

        // 7. Generate alternative replacement plans
        const generatedPlans = await generateReplacementPlans({
            changeRequest: testRequest,
            affectedEntry: testEntry,
            candidates,
            rosterVersion: testRoster.version,
            rosterRevision: testRoster.revision,
            assignments: [assignment1, assignment2]
        });

        // ==========================================
        // TEST 1: TWO PLANS GENERATED
        // ==========================================

        console.log("\nTest 1: Generate Alternative Plans");

        if (generatedPlans.length !== 2) {
            throw new Error(
                `Expected 2 plans, but received ${generatedPlans.length}.`
            );
        }

        console.log(
            "PASSED: Two alternative replacement plans generated."
        );

        // ==========================================
        // TEST 2: CORRECT CANDIDATES
        // ==========================================

        console.log("\nTest 2: Correct Replacement Employees");

        const plannedEmployeeIds = generatedPlans.map(
            plan =>
                plan.changes[0].newAllocation.employeeId.toString()
        );

        const bothCandidatesIncluded =
            plannedEmployeeIds.includes(employee2._id.toString()) &&
            plannedEmployeeIds.includes(employee3._id.toString());

        if (!bothCandidatesIncluded) {
            throw new Error(
                "One or more replacement candidates are missing."
            );
        }

        console.log(
            "PASSED: Both eligible employees were included in the plans."
        );

        // ==========================================
        // TEST 3: ORIGINAL SHIFT DETAILS PRESERVED
        // ==========================================

        console.log("\nTest 3: Preserve Original Shift Details");

        const firstAllocation =
            generatedPlans[0].changes[0].newAllocation;

        const shiftDetailsCorrect =
            firstAllocation.brandId.toString() === brandId.toString() &&
            firstAllocation.processId.toString() === processId.toString() &&
            firstAllocation.workDate.getTime() === testDate.getTime() &&
            firstAllocation.startTime === "09:00" &&
            firstAllocation.endTime === "17:00" &&
            firstAllocation.allocatedHours === 8;

        if (!shiftDetailsCorrect) {
            throw new Error(
                "Replacement plan did not preserve the original shift details."
            );
        }

        console.log(
            "PASSED: Original shift details were preserved."
        );

        const planForEmployee2 = generatedPlans.find(plan =>
            plan.changes[0].newAllocation.employeeId.toString() ===
            employee2._id.toString()
        );

        const planForEmployee3 = generatedPlans.find(plan =>
            plan.changes[0].newAllocation.employeeId.toString() ===
            employee3._id.toString()
        );

        if (
            !planForEmployee2 ||
            planForEmployee2.changes[0].newAllocation.assignmentId.toString() !==
            assignment1._id.toString()
        ) {
            throw new Error("Employee 2 has an incorrect assignment ID.");
        }

        if (
            !planForEmployee3 ||
            planForEmployee3.changes[0].newAllocation.assignmentId.toString() !==
            assignment2._id.toString()
        ) {
            throw new Error("Employee 3 has an incorrect assignment ID.");
        }

        console.log("PASSED: Correct assignment IDs were stored for both employees.");

        // ==========================================
        // TEST 4: PLAN STATUS
        // ==========================================

        console.log("\nTest 4: Generated Plan Status");

        const allPlansGenerated = generatedPlans.every(
            plan => plan.status === "generated"
        );

        if (!allPlansGenerated) {
            throw new Error(
                "One or more plans have an incorrect status."
            );
        }

        console.log(
            "PASSED: All plans have generated status."
        );

        // ==========================================
        // TEST 5: PLANS SAVED IN MONGODB
        // ==========================================

        console.log("\nTest 5: Save Plans in MongoDB");

        const savedPlanCount =
            await RosterChangePlan.countDocuments({
                changeRequestId: testRequest._id
            });

        if (savedPlanCount !== 2) {
            throw new Error(
                `Expected 2 saved plans, found ${savedPlanCount}.`
            );
        }

        console.log(
            "PASSED: Both replacement plans were saved in MongoDB."
        );

        // ==========================================
        // TEST 6: ORIGINAL ROSTER REMAINS UNCHANGED
        // ==========================================

        console.log("\nTest 6: Original Roster Remains Unchanged");

        // Test 7: Candidate Without a Primary Assignment
        console.log("\nTest 7: Reject Candidate Without Primary Assignment");

        const unassignedPlans = await generateReplacementPlans({
            changeRequest: testRequest,
            affectedEntry: testEntry,
            candidates: [
                {
                    employee: employee1
                }
            ],
            rosterVersion: testRoster.version,
            rosterRevision: testRoster.revision,
            assignments: [assignment1, assignment2]
        });

        if (unassignedPlans.length !== 0) {
            throw new Error(
                "Candidate without a primary assignment should not receive a plan."
            );
        }

        console.log(
            "PASSED: Candidate without a matching primary assignment was rejected."
        );

        // Test 8: Reject Candidate With Inactive Primary Assignment
        console.log("\nTest 8: Reject Inactive Primary Assignment");

        const inactivePlans = await generateReplacementPlans({
            changeRequest: testRequest,
            affectedEntry: testEntry,
            candidates: [
                {
                    employee: employee1
                }
            ],
            rosterVersion: testRoster.version,
            rosterRevision: testRoster.revision,
            assignments: [inactiveAssignment]
        });

        if (inactivePlans.length !== 0) {
            throw new Error(
                "Candidate with an inactive primary assignment should not receive a plan."
            );
        }

        console.log(
            "PASSED: Candidate with an inactive primary assignment was rejected."
        );

        const unchangedEntry = await RosterEntry.findById(
            testEntry._id
        );

        if (
            !unchangedEntry ||
            unchangedEntry.employeeId.toString() !== employee1._id.toString()
        ) {
            throw new Error(
                "Original roster entry was unexpectedly modified."
            );
        }

        console.log(
            "PASSED: Original roster entry remains unchanged."
        );

        console.log("\nAll replacement plan tests completed successfully!");

    } catch (error) {

        console.error("\nTEST FAILED:", error.message);

    } finally {

        // Delete only the temporary records created by this test
        if (testRequest) {
            await RosterChangePlan.deleteMany({
                changeRequestId: testRequest._id
            });

            await RosterChangeRequest.deleteOne({
                _id: testRequest._id
            });
        }

        if (testEntry) {
            await RosterEntry.deleteOne({
                _id: testEntry._id
            });
        }

        if (testRoster) {
            await Roster.deleteOne({
                _id: testRoster._id
            });
        }

        if (assignment1) await Assignment.deleteOne({ _id: assignment1._id });
        if (assignment2) await Assignment.deleteOne({ _id: assignment2._id });

        if (inactiveAssignment) {
            await Assignment.deleteOne({ _id: inactiveAssignment._id });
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

        await mongoose.disconnect();

        console.log("\nTemporary test data cleaned up.");
        console.log("MongoDB Disconnected.");
    }
};

runTests();