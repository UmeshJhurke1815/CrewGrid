
import mongoose from "mongoose";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

import app from "../app.js";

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

import { hashPassword } from "../services/authService.js";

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

const readResponse = async (response) => {
    const body = await response.json();

    return {
        status: response.status,
        body
    };
};

const runTests = async () => {

    let server;

    let leadUser;
    let ordinaryUser;

    let leadEmployee;
    let ordinaryEmployee;
    let originalEmployee;
    let replacementEmployee;

    let mainPod;

    let testBrand;
    let testProcess;
    let testAssignment;

    let testRoster;
    let originalEntry;
    let testRequest;
    let testPlan;

    let testDataCreated = false;

    const password = "TestPassword123!";

    try {

        // ==========================================
        // 1. CONNECT TO TEST DATABASE
        // ==========================================

        if (!process.env.MONGODB_TEST_URI) {
            throw new Error(
                "MONGODB_TEST_URI is missing from Backend/.env"
            );
        }

        if (!process.env.JWT_SECRET) {
            throw new Error(
                "JWT_SECRET is missing from Backend/.env"
            );
        }

        await mongoose.connect(
            process.env.MONGODB_TEST_URI
        );

        testDataCreated = true;

        console.log("Test MongoDB Connected Successfully!");

        // ==========================================
        // 2. CREATE UNIQUE TEST IDENTIFIERS
        // ==========================================

        const uniqueCode = `API_APPROVAL_${Date.now()}`;

        const periodStart = new Date(
            "2027-04-01T00:00:00.000Z"
        );

        const periodEnd = new Date(
            "2027-04-30T00:00:00.000Z"
        );

        const workDate = new Date(
            "2027-04-15T00:00:00.000Z"
        );

        const passwordHash = await hashPassword(password);

        // ==========================================
        // 3. CREATE USERS
        // ==========================================

        leadUser = await User.create({
            name: "API Test Pod Lead",
            email: `${uniqueCode.toLowerCase()}_lead@example.com`,
            passwordHash,
            role: "pod_lead",
            isActive: true
        });

        ordinaryUser = await User.create({
            name: "API Test Ordinary Employee",
            email: `${uniqueCode.toLowerCase()}_employee@example.com`,
            passwordHash,
            role: "employee",
            isActive: true
        });

        // ==========================================
        // 4. CREATE EMPLOYEE PROFILES
        // ==========================================

        leadEmployee = await Employee.create({
            employeeCode: `${uniqueCode}_LEAD`,
            fullName: "API Test Pod Lead",
            userId: leadUser._id,
            employmentStatus: "active"
        });

        ordinaryEmployee = await Employee.create({
            employeeCode: `${uniqueCode}_ORDINARY`,
            fullName: "API Test Ordinary Employee",
            userId: ordinaryUser._id,
            employmentStatus: "active"
        });

        // ==========================================
        // 5. CREATE POD
        // ==========================================

        mainPod = await Pod.create({
            podName: "API Approval Test Pod",
            podCode: `${uniqueCode}_POD`,
            podLeadId: leadEmployee._id,
            isActive: true
        });

        leadEmployee.podId = mainPod._id;
        await leadEmployee.save();

        ordinaryEmployee.podId = mainPod._id;
        await ordinaryEmployee.save();

        // ==========================================
        // 6. CREATE ORIGINAL AND REPLACEMENT EMPLOYEES
        // ==========================================

        originalEmployee = await Employee.create({
            employeeCode: `${uniqueCode}_ORIGINAL`,
            fullName: "Original Employee",
            podId: mainPod._id,
            employmentStatus: "active"
        });

        testProcess = await Process.create({
            processName: "API Approval Test Process",
            processCode: `${uniqueCode}_PROCESS`,
            isActive: true
        });

        testBrand = await Brand.create({
            brandName: "API Approval Test Brand",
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
        // 7. CREATE REPLACEMENT ASSIGNMENT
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
        // 8. CREATE ROSTER
        // ==========================================

        testRoster = await Roster.create({
            rosterName: "API Approval Test Roster",
            month: 4,
            year: 2027,
            periodStart,
            periodEnd,
            status: "draft",
            version: 1,
            generatedBy: leadUser._id
        });

        // ==========================================
        // 9. CREATE ORIGINAL ROSTER ENTRY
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
        // 10. CREATE CHANGE REQUEST
        // ==========================================

        testRequest = await RosterChangeRequest.create({
            rosterId: testRoster._id,
            changeType: "availability_approved",
            affectedEntryIds: [originalEntry._id],
            affectedEmployeeIds: [originalEmployee._id],
            triggeredBy: leadUser._id,
            triggerSource: "system",
            reason: "API integration test",
            status: "plans_generated",
            processedAt: new Date()
        });

        // ==========================================
        // 11. CREATE REPLACEMENT PLAN
        // ==========================================

        testPlan = await RosterChangePlan.create({
            changeRequestId: testRequest._id,
            rosterId: testRoster._id,
            planName: "API Integration Replacement Plan",
            description: "Testing approval and application through HTTP",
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

        console.log("\nTest data created successfully.");

        // ==========================================
        // 12. START TEMPORARY HTTP SERVER
        // ==========================================

        server = await new Promise((resolve, reject) => {

            const temporaryServer = app.listen(0, () => {
                resolve(temporaryServer);
            });

            temporaryServer.on("error", reject);
        });

        const port = server.address().port;

        const baseUrl = `http://127.0.0.1:${port}`;

        console.log("Temporary API server running on port:", port);

        // ==========================================
        // 13. TEST POD LEAD LOGIN
        // ==========================================

        console.log("\nTest 1: Pod Lead Login");

        const leadLoginResponse = await fetch(
            `${baseUrl}/api/auth/login`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    email: leadUser.email,
                    password
                })
            }
        );

        const leadLogin = await readResponse(
            leadLoginResponse
        );

        assert(
            leadLogin.status === 200,
            `Pod lead login failed: ${JSON.stringify(leadLogin.body)}`
        );

        assert(
            leadLogin.body.success === true,
            "Pod lead login was not successful."
        );

        const leadToken = leadLogin.body.data?.token;

        assert(
            Boolean(leadToken),
            "Pod lead JWT token was not returned."
        );

        console.log("PASSED: Pod lead login returned a JWT token.");

        // ==========================================
        // 14. TEST ORDINARY EMPLOYEE LOGIN
        // ==========================================

        console.log("\nTest 2: Ordinary Employee Login");

        const ordinaryLoginResponse = await fetch(
            `${baseUrl}/api/auth/login`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    email: ordinaryUser.email,
                    password
                })
            }
        );

        const ordinaryLogin = await readResponse(
            ordinaryLoginResponse
        );

        assert(
            ordinaryLogin.status === 200,
            "Ordinary employee login failed."
        );

        const ordinaryToken = ordinaryLogin.body.data?.token;

        assert(
            Boolean(ordinaryToken),
            "Ordinary employee JWT token was not returned."
        );

        console.log("PASSED: Ordinary employee login returned a JWT token.");

        // ==========================================
        // 15. TEST ORDINARY EMPLOYEE APPROVAL
        // ==========================================

        console.log("\nTest 3: Ordinary Employee Cannot Approve");

        const unauthorizedResponse = await fetch(
            `${baseUrl}/api/roster-changes/plans/${testPlan._id}/approve`,
            {
                method: "PATCH",
                headers: {
                    Authorization: `Bearer ${ordinaryToken}`,
                    "Content-Type": "application/json"
                }
            }
        );

        const unauthorizedResult = await readResponse(
            unauthorizedResponse
        );

        assert(
            unauthorizedResult.status === 403,
            `Expected HTTP 403, received ${unauthorizedResult.status}.`
        );

        console.log(
            "PASSED: Ordinary employee received HTTP 403."
        );

        // ==========================================
        // 16. TEST AUTHORIZED POD LEAD APPROVAL
        // ==========================================

        console.log("\nTest 4: Authorized Pod Lead Approval");

        const approvalResponse = await fetch(
            `${baseUrl}/api/roster-changes/plans/${testPlan._id}/approve`,
            {
                method: "PATCH",
                headers: {
                    Authorization: `Bearer ${leadToken}`,
                    "Content-Type": "application/json"
                }
            }
        );

        const approvalResult = await readResponse(
            approvalResponse
        );

        assert(
            approvalResult.status === 200,
            `Approval failed: ${JSON.stringify(approvalResult.body)}`
        );

        assert(
            approvalResult.body.success === true,
            "Approval API did not return success."
        );

        const approvedPlan = await RosterChangePlan.findById(
            testPlan._id
        );

        assert(
            approvedPlan.status === "approved",
            `Expected approved status, received ${approvedPlan.status}.`
        );

        assert(
            approvedPlan.approvedBy.toString() ===
                leadUser._id.toString(),
            "Approved user was not recorded correctly."
        );

        console.log(
            "PASSED: Pod lead successfully approved the replacement plan."
        );

        // ==========================================
        // 17. TEST APPLY APPROVED PLAN
        // ==========================================

        console.log("\nTest 5: Apply Approved Replacement Plan");

        const applyResponse = await fetch(
            `${baseUrl}/api/roster-changes/plans/${testPlan._id}/apply`,
            {
                method: "PATCH",
                headers: {
                    Authorization: `Bearer ${leadToken}`,
                    "Content-Type": "application/json"
                }
            }
        );

        const applyResult = await readResponse(
            applyResponse
        );

        assert(
            applyResult.status === 200,
            `Apply failed: ${JSON.stringify(applyResult.body)}`
        );

        assert(
            applyResult.body.success === true,
            "Apply API did not return success."
        );

        // ==========================================
        // 18. VERIFY DATABASE STATE
        // ==========================================

        console.log("\nTest 6: Verify Final Database State");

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
            `Expected 1 replacement entry, found ${replacementEntries.length}.`
        );

        assert(
            replacementEntries[0].allocationType === "replacement",
            "Replacement allocation type is incorrect."
        );

        const savedPlan = await RosterChangePlan.findById(
            testPlan._id
        );

        assert(
            savedPlan.status === "applied",
            `Expected applied plan, received ${savedPlan.status}.`
        );

        const savedRequest = await RosterChangeRequest.findById(
            testRequest._id
        );

        assert(
            savedRequest.status === "completed",
            "Change request was not marked completed."
        );

        console.log(
            "PASSED: Original entry cancelled."
        );

        console.log(
            "PASSED: Replacement roster entry created."
        );

        console.log(
            "PASSED: Plan marked as applied."
        );

        console.log(
            "PASSED: Change request marked as completed."
        );

        // ==========================================
        // 19. TEST DUPLICATE APPLICATION
        // ==========================================

        console.log("\nTest 7: Prevent Duplicate Application");

        const duplicateResponse = await fetch(
            `${baseUrl}/api/roster-changes/plans/${testPlan._id}/apply`,
            {
                method: "PATCH",
                headers: {
                    Authorization: `Bearer ${leadToken}`,
                    "Content-Type": "application/json"
                }
            }
        );

        const duplicateResult = await readResponse(
            duplicateResponse
        );

        assert(
            duplicateResponse.status >= 400,
            "Duplicate application should not succeed."
        );

        const finalReplacementCount = await RosterEntry.countDocuments({
            rosterId: testRoster._id,
            employeeId: replacementEmployee._id,
            status: "scheduled"
        });

        assert(
            finalReplacementCount === 1,
            "Duplicate application created an extra replacement entry."
        );

        console.log(
            "PASSED: Duplicate application was rejected."
        );

        // ==========================================
        // 20. FINAL RESULT
        // ==========================================

        console.log("\n======================================");
        console.log("ALL API INTEGRATION TESTS PASSED!");
        console.log("======================================");

    } catch (error) {

        console.error("\nAPI INTEGRATION TEST FAILED:");
        console.error(error);

        process.exitCode = 1;

    } finally {

        // ==========================================
        // STOP TEMPORARY SERVER
        // ==========================================

        if (server) {
            await new Promise((resolve) => {
                server.close(resolve);
            });

            console.log("\nTemporary API server stopped.");
        }

        // ==========================================
        // CLEANUP TEST DATA
        // ==========================================

        if (
            mongoose.connection.readyState === 1 &&
            testDataCreated
        ) {

            console.log("\nCleaning temporary test data...");

            if (testPlan) {
                await AuditLog.deleteMany({
                    entityId: testPlan._id
                });

                await RosterChangePlan.deleteOne({
                    _id: testPlan._id
                });
            }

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

            if (mainPod) {
                await Pod.deleteOne({
                    _id: mainPod._id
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

            if (leadUser) {
                await User.deleteOne({
                    _id: leadUser._id
                });
            }

            if (ordinaryUser) {
                await User.deleteOne({
                    _id: ordinaryUser._id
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
