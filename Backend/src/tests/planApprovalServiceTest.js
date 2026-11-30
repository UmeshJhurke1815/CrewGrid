
import mongoose from "mongoose";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

import {
    User,
    Employee,
    Pod,
    Brand,
    Process,
    Assignment,
    Roster,
    RosterEntry,
    RosterChangeRequest,
    RosterChangePlan,
    AuditLog
} from "../models/index.js";

import {
    approveReplacementPlan,
    applyApprovedReplacementPlan
} from "../services/redistribution/planApprovalService.js";

// ==========================================
// LOAD ENVIRONMENT VARIABLES
// ==========================================

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({
    path: path.resolve(__dirname, "../../.env")
});

// ==========================================
// TEST HELPERS
// ==========================================

const assert = (condition, message) => {
    if (!condition) {
        throw new Error(message);
    }
};

const expectError = async (callback, expectedMessage) => {
    let receivedError = null;

    try {
        await callback();
    } catch (error) {
        receivedError = error;
    }

    assert(
        receivedError !== null,
        `Expected an error containing: ${expectedMessage}`
    );

    assert(
        receivedError.message.includes(expectedMessage),
        `Expected error "${expectedMessage}", received "${receivedError.message}".`
    );
};

const runTests = async () => {

    let testUser;
    let ordinaryUser;
    let wrongPodLeadUser;

    let leadEmployee;
    let ordinaryEmployee;
    let wrongPodLeadEmployee;

    let originalEmployee;
    let replacementEmployee;

    let mainPod;
    let otherPod;

    let testBrand;
    let testProcess;
    let testAssignment;

    let testRoster;
    let originalEntry;
    let testRequest;

    const createdPlanIds = [];

    let testDataCreated = false;

    try {

        // ==========================================
        // CONNECT TO TEST DATABASE
        // ==========================================

        if (!process.env.MONGODB_TEST_URI) {
            throw new Error(
                "MONGODB_TEST_URI is missing from Backend/.env"
            );
        }

        await mongoose.connect(
            process.env.MONGODB_TEST_URI
        );

        console.log("Test MongoDB Connected Successfully!");

        testDataCreated = true;

        // ==========================================
        // CREATE UNIQUE TEST IDENTIFIERS
        // ==========================================

        const uniqueCode = `PLANAPPROVAL_${Date.now()}`;

        const periodStart = new Date(
            "2027-04-01T00:00:00.000Z"
        );

        const periodEnd = new Date(
            "2027-04-30T00:00:00.000Z"
        );

        const workDate = new Date(
            "2027-04-15T00:00:00.000Z"
        );

        // ==========================================
        // CREATE USERS
        // ==========================================

        testUser = await User.create({
            name: "Test Pod Lead",
            email: `${uniqueCode.toLowerCase()}_lead@example.com`,
            passwordHash: "temporary_test_password",
            role: "pod_lead",
            isActive: true
        });

        ordinaryUser = await User.create({
            name: "Test Ordinary Employee",
            email: `${uniqueCode.toLowerCase()}_employee@example.com`,
            passwordHash: "temporary_test_password",
            role: "employee",
            isActive: true
        });

        wrongPodLeadUser = await User.create({
            name: "Wrong Pod Lead",
            email: `${uniqueCode.toLowerCase()}_wronglead@example.com`,
            passwordHash: "temporary_test_password",
            role: "pod_lead",
            isActive: true
        });

        // ==========================================
        // CREATE EMPLOYEE PROFILES
        // ==========================================

        leadEmployee = await Employee.create({
            employeeCode: `${uniqueCode}_LEAD`,
            fullName: "Test Pod Lead",
            userId: testUser._id,
            employmentStatus: "active"
        });

        ordinaryEmployee = await Employee.create({
            employeeCode: `${uniqueCode}_ORDINARY`,
            fullName: "Test Ordinary Employee",
            userId: ordinaryUser._id,
            employmentStatus: "active"
        });

        wrongPodLeadEmployee = await Employee.create({
            employeeCode: `${uniqueCode}_WRONGLEAD`,
            fullName: "Wrong Pod Lead",
            userId: wrongPodLeadUser._id,
            employmentStatus: "active"
        });

        // ==========================================
        // CREATE PODS
        // ==========================================

        mainPod = await Pod.create({
            podName: "Plan Approval Test Pod",
            podCode: `${uniqueCode}_POD`,
            podLeadId: leadEmployee._id,
            isActive: true
        });

        otherPod = await Pod.create({
            podName: "Other Test Pod",
            podCode: `${uniqueCode}_OTHER`,
            podLeadId: wrongPodLeadEmployee._id,
            isActive: true
        });

        // Link employees to their pods.
        leadEmployee.podId = mainPod._id;
        await leadEmployee.save();

        ordinaryEmployee.podId = mainPod._id;
        await ordinaryEmployee.save();

        wrongPodLeadEmployee.podId = otherPod._id;
        await wrongPodLeadEmployee.save();

        // ==========================================
        // CREATE ORIGINAL AND REPLACEMENT EMPLOYEES
        // ==========================================

        originalEmployee = await Employee.create({
            employeeCode: `${uniqueCode}_ORIGINAL`,
            fullName: "Original Employee",
            podId: mainPod._id,
            employmentStatus: "active"
        });

        testProcess = await Process.create({
            processName: "Plan Approval Test Process",
            processCode: `${uniqueCode}_PROCESS`,
            isActive: true
        });

        testBrand = await Brand.create({
            brandName: "Plan Approval Test Brand",
            brandCode: `${uniqueCode}_BRAND`,
            country: "IN",
            isActive: true
        });

        replacementEmployee = await Employee.create({
            employeeCode: `${uniqueCode}_REPLACEMENT`,
            fullName: "Replacement Employee",
            podId: mainPod._id,
            employmentStatus: "active",
            processCapabilities: [
                {
                    process: testProcess._id,
                    proficiency: "advanced"
                }
            ],
            maxDailyHours: 8,
            maxWeeklyHours: 40
        });

        // ==========================================
        // CREATE REPLACEMENT EMPLOYEE ASSIGNMENT
        // ==========================================

        testAssignment = await Assignment.create({
            employeeId: replacementEmployee._id,
            brandId: testBrand._id,
            processId: testProcess._id,
            allocationPercentage: 100,
            assignmentType: "primary",
            effectiveFrom: periodStart,
            effectiveUntil: periodEnd,
            isActive: true
        });

        // ==========================================
        // CREATE ROSTER
        // ==========================================

        testRoster = await Roster.create({
            rosterName: "Plan Approval Test Roster",
            month: 4,
            year: 2027,
            periodStart,
            periodEnd,
            status: "draft",
            version: 1,
            generatedBy: testUser._id
        });

        // ==========================================
        // CREATE ORIGINAL ROSTER ENTRY
        // ==========================================

        originalEntry = await RosterEntry.create({
            rosterId: testRoster._id,
            employeeId: originalEmployee._id,
            brandId: testBrand._id,
            processId: testProcess._id,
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
        // CREATE CHANGE REQUEST
        // ==========================================

        testRequest = await RosterChangeRequest.create({
            rosterId: testRoster._id,
            changeType: "availability_approved",
            affectedEntryIds: [originalEntry._id],
            affectedEmployeeIds: [originalEmployee._id],
            triggeredBy: testUser._id,
            triggerSource: "system",
            reason: "Test replacement plan approval",
            status: "plans_generated",
            processedAt: new Date()
        });

        testDataCreated = true;

        // ==========================================
        // HELPER: CREATE A REPLACEMENT PLAN
        // ==========================================

        const createTestPlan = async (planName) => {

            const plan = await RosterChangePlan.create({
                changeRequestId: testRequest._id,
                rosterId: testRoster._id,
                planName,
                description: "Plan approval service test",
                changes: [
                    {
                        action: "replace",
                        rosterEntryId: originalEntry._id,
                        newAllocation: {
                            employeeId: replacementEmployee._id,
                            brandId: testBrand._id,
                            processId: testProcess._id,
                            assignmentId: testAssignment._id,
                            workDate,
                            shiftName: "Morning Shift",
                            startTime: "09:00",
                            endTime: "17:00",
                            crossesMidnight: false,
                            allocatedHours: 8,
                            allocationType: "replacement"
                        },
                        reason: "Replace unavailable employee"
                    }
                ],
                conflicts: [],
                unfilledSlots: [],
                score: 80,
                rank: 1,
                isRecommended: true,
                rosterVersionAtGeneration: testRoster.version,
                rosterRevisionAtGeneration: testRoster.revision || 1,
                status: "recommended"
            });

            createdPlanIds.push(plan._id);

            return plan;
        };

        console.log("\nTest data created successfully.");
        console.log("Original Employee:", originalEmployee.fullName);
        console.log("Replacement Employee:", replacementEmployee.fullName);
        console.log("Authorized Pod Lead:", testUser.name);

        // ==========================================
        // TEST 1: ORDINARY EMPLOYEE CANNOT APPROVE
        // ==========================================

        console.log("\nTest 1: Ordinary Employee Authorization");

        const ordinaryPlan = await createTestPlan(
            "Ordinary Employee Authorization Plan"
        );

        await expectError(
            () => approveReplacementPlan({
                planId: ordinaryPlan._id,
                userId: ordinaryUser._id
            }),
            "Only a pod lead"
        );

        assert(
            ordinaryPlan.status === "recommended",
            "Unauthorized approval should not modify the plan."
        );

        console.log(
            "PASSED: Ordinary employee cannot approve a plan."
        );

        // ==========================================
        // TEST 2: WRONG POD LEAD CANNOT APPROVE
        // ==========================================

        console.log("\nTest 2: Wrong Pod Lead Authorization");

        const wrongLeadPlan = await createTestPlan(
            "Wrong Pod Lead Authorization Plan"
        );

        await expectError(
            () => approveReplacementPlan({
                planId: wrongLeadPlan._id,
                userId: wrongPodLeadUser._id
            }),
            "not the authorized pod lead"
        );

        assert(
            wrongLeadPlan.status === "recommended",
            "Wrong pod lead must not change the plan status."
        );

        console.log(
            "PASSED: Pod lead from another pod cannot approve."
        );

        // ==========================================
        // TEST 3: STALE ROSTER REVISION
        // ==========================================

        console.log("\nTest 3: Stale Plan Detection");

        const stalePlan = await createTestPlan(
            "Stale Plan Test"
        );

        testRoster.revision = (testRoster.revision || 1) + 1;
        await testRoster.save();

        const staleResult = await approveReplacementPlan({
            planId: stalePlan._id,
            userId: testUser._id
        });

        assert(
            staleResult.status === "stale",
            "Changed roster revision should make the plan stale."
        );

        const savedStalePlan = await RosterChangePlan.findById(
            stalePlan._id
        );

        assert(
            savedStalePlan.status === "stale",
            "Stale status was not saved."
        );

        testRoster.revision = 1;
        await testRoster.save();

        console.log(
            "PASSED: Plan is marked stale when roster revision changes."
        );

        // ==========================================
        // TEST 4: INVALID EMPLOYEE
        // ==========================================

        console.log("\nTest 4: Revalidation Rejects Inactive Employee");

        const invalidPlan = await createTestPlan(
            "Invalid Employee Test"
        );

        replacementEmployee.employmentStatus = "inactive";
        await replacementEmployee.save();

        const invalidResult = await approveReplacementPlan({
            planId: invalidPlan._id,
            userId: testUser._id
        });

        assert(
            invalidResult.status === "invalid",
            "Plan should be invalid when replacement employee is inactive."
        );

        const savedInvalidPlan = await RosterChangePlan.findById(
            invalidPlan._id
        );

        assert(
            savedInvalidPlan.status === "invalid",
            "Invalid plan status was not saved."
        );

        assert(
            savedInvalidPlan.conflicts.length > 0,
            "Invalid plan should contain validation conflicts."
        );

        replacementEmployee.employmentStatus = "active";
        await replacementEmployee.save();

        console.log(
            "PASSED: Inactive replacement employee causes plan rejection."
        );

        // ==========================================
        // TEST 5: AUTHORIZED POD LEAD APPROVAL
        // ==========================================

        console.log("\nTest 5: Authorized Pod Lead Approval");

        const mainPlan = await createTestPlan(
            "Main Replacement Plan"
        );
        const concurrentPlan = await createTestPlan(
            "Concurrent Alternative Plan"
        );

        // Two alternatives are approved at the same time. Database-level
        // protection must allow exactly one to become approved.
        const approvalAttempts = await Promise.allSettled([
            approveReplacementPlan({ planId: mainPlan._id, userId: testUser._id }),
            approveReplacementPlan({ planId: concurrentPlan._id, userId: testUser._id })
        ]);

        const successfulApprovalIndexes = approvalAttempts
            .map((attempt, index) => ({ attempt, index }))
            .filter(({ attempt }) =>
                attempt.status === "fulfilled" && attempt.value?.success === true
            );

        assert(
            successfulApprovalIndexes.length === 1,
            "Concurrent approval must approve exactly one alternative plan."
        );

        const approvedPlan = successfulApprovalIndexes[0].index === 0
            ? mainPlan
            : concurrentPlan;
        const approvalResult = successfulApprovalIndexes[0].attempt.value;

        assert(
            approvalResult.status === "approved",
            "Plan status should be approved."
        );

        const savedApprovedPlan = await RosterChangePlan.findById(
            approvedPlan._id
        );

        assert(
            savedApprovedPlan.status === "approved",
            "Approved status was not saved."
        );

        assert(
            savedApprovedPlan.approvedBy.toString() ===
                testUser._id.toString(),
            "Approving user was not recorded correctly."
        );

        assert(
            savedApprovedPlan.approvedAt,
            "Approval timestamp was not recorded."
        );

        console.log(
            "PASSED: Authorized pod lead approved one plan; concurrent alternative approval was prevented."
        );

        // ==========================================
        // TEST 6: APPLY APPROVED PLAN
        // ==========================================

        console.log("\nTest 6: Apply Approved Replacement Plan");

        const applyResult = await applyApprovedReplacementPlan({
            planId: approvedPlan._id,
            userId: testUser._id
        });

        assert(
            applyResult.success === true,
            "Approved plan could not be applied."
        );

        assert(
            applyResult.status === "applied",
            "Application result should be applied."
        );

        assert(
            applyResult.replacedEntries === 1,
            "Expected exactly one original entry to be replaced."
        );

        assert(
            applyResult.createdEntries === 1,
            "Expected exactly one replacement entry to be created."
        );

        const savedOriginalEntry = await RosterEntry.findById(
            originalEntry._id
        );

        assert(
            savedOriginalEntry.status === "cancelled",
            "Original roster entry was not cancelled."
        );

        const replacementEntries = await RosterEntry.find({
            rosterId: testRoster._id,
            employeeId: replacementEmployee._id,
            status: "scheduled"
        });

        assert(
            replacementEntries.length === 1,
            "Expected exactly one scheduled replacement entry."
        );

        assert(
            replacementEntries[0].allocationType === "replacement",
            "Replacement entry has the wrong allocation type."
        );

        assert(
            replacementEntries[0].source === "manual",
            "Replacement entry should have manual source."
        );

        const savedAppliedPlan = await RosterChangePlan.findById(
            approvedPlan._id
        );

        assert(
            savedAppliedPlan.status === "applied",
            "Plan status was not updated to applied."
        );

        assert(
            savedAppliedPlan.appliedBy.toString() ===
                testUser._id.toString(),
            "Applying user was not recorded."
        );

        assert(
            savedAppliedPlan.appliedAt,
            "Application timestamp was not recorded."
        );

        console.log(
            "PASSED: Original entry cancelled and replacement entry created."
        );

        // ==========================================
        // TEST 7: CHANGE REQUEST COMPLETION
        // ==========================================

        console.log("\nTest 7: Change Request Completion");

        const savedRequest = await RosterChangeRequest.findById(
            testRequest._id
        );

        assert(
            savedRequest.status === "completed",
            "Change request was not marked completed."
        );

        console.log(
            "PASSED: Change request status updated to completed."
        );

        // ==========================================
        // TEST 8: ALTERNATIVE PLANS REJECTED
        // ==========================================

        console.log("\nTest 8: Reject Other Alternative Plans");

        const savedAlternativePlan = await RosterChangePlan.findById(
            ordinaryPlan._id
        );

        assert(
            savedAlternativePlan.status === "rejected",
            "Other generated alternatives should be rejected after application."
        );

        console.log(
            "PASSED: Unselected alternative plan was rejected."
        );

        // ==========================================
        // TEST 9: AUDIT LOG
        // ==========================================

        console.log("\nTest 9: Audit Log Creation");

        const auditLog = await AuditLog.findOne({
            entityType: "RosterChangePlan",
            entityId: approvedPlan._id,
            performedBy: testUser._id,
            action: "roster_modified"
        });

        assert(
            auditLog !== null,
            "Roster modification audit log was not created."
        );

        assert(
            auditLog.oldValues.length === 1,
            "Audit log should contain one old roster entry."
        );

        assert(
            auditLog.newValues.length === 1,
            "Audit log should contain one new roster entry."
        );

        console.log(
            "PASSED: Roster modification audit log was recorded."
        );

        // ==========================================
        // TEST 10: PREVENT APPLYING TWICE
        // ==========================================

        console.log("\nTest 10: Prevent Duplicate Application");

        await expectError(
            () => applyApprovedReplacementPlan({
                planId: approvedPlan._id,
                userId: testUser._id
            }),
            "Only an approved replacement plan"
        );

        const finalReplacementEntries = await RosterEntry.countDocuments({
            rosterId: testRoster._id,
            employeeId: replacementEmployee._id,
            status: "scheduled"
        });

        assert(
            finalReplacementEntries === 1,
            "Duplicate application created an extra replacement entry."
        );

        console.log(
            "PASSED: The same plan cannot be applied twice."
        );

        // ==========================================
        // FINAL RESULT
        // ==========================================

        console.log("\n======================================");
        console.log("ALL PLAN APPROVAL TESTS PASSED!");
        console.log("======================================");

    } catch (error) {

        console.error("\nPLAN APPROVAL TEST FAILED:");
        console.error(error);

        process.exitCode = 1;

    } finally {

        // ==========================================
        // CLEANUP TEMPORARY TEST DATA
        // ==========================================

        if (mongoose.connection.readyState === 1 && testDataCreated) {

            console.log("\nCleaning temporary test data...");

            await AuditLog.deleteMany({
                entityId: { $in: createdPlanIds }
            });

            await RosterChangePlan.deleteMany({
                _id: { $in: createdPlanIds }
            });

            if (testRequest) {
                await RosterChangeRequest.deleteOne({
                    _id: testRequest._id
                });
            }

            if (testRoster) {
                await RosterEntry.deleteMany({
                    rosterId: testRoster._id
                });

                await Roster.deleteOne({
                    _id: testRoster._id
                });
            }

            if (testAssignment) {
                await Assignment.deleteOne({
                    _id: testAssignment._id
                });
            }

            if (replacementEmployee) {
                await Employee.deleteOne({
                    _id: replacementEmployee._id
                });
            }

            if (originalEmployee) {
                await Employee.deleteOne({
                    _id: originalEmployee._id
                });
            }

            if (mainPod) {
                await Pod.deleteOne({
                    _id: mainPod._id
                });
            }

            if (otherPod) {
                await Pod.deleteOne({
                    _id: otherPod._id
                });
            }

            if (leadEmployee) {
                await Employee.deleteOne({
                    _id: leadEmployee._id
                });
            }

            if (ordinaryEmployee) {
                await Employee.deleteOne({
                    _id: ordinaryEmployee._id
                });
            }

            if (wrongPodLeadEmployee) {
                await Employee.deleteOne({
                    _id: wrongPodLeadEmployee._id
                });
            }

            if (testBrand) {
                await Brand.deleteOne({
                    _id: testBrand._id
                });
            }

            if (testProcess) {
                await Process.deleteOne({
                    _id: testProcess._id
                });
            }

            if (testUser) {
                await User.deleteOne({
                    _id: testUser._id
                });
            }

            if (ordinaryUser) {
                await User.deleteOne({
                    _id: ordinaryUser._id
                });
            }

            if (wrongPodLeadUser) {
                await User.deleteOne({
                    _id: wrongPodLeadUser._id
                });
            }

            console.log("Temporary test data cleaned up.");
        }

        if (mongoose.connection.readyState !== 0) {
            await mongoose.disconnect();
            console.log("Test MongoDB disconnected.");
        }
    }
};

runTests();
