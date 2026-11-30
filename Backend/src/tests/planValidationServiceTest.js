
import mongoose from "mongoose";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

import {
    Employee,
    Brand,
    Process,
    Assignment
} from "../models/index.js";

import {
    validateReplacementAllocation
} from "../services/redistribution/planValidationService.js";

// ==========================================
// ENVIRONMENT CONFIGURATION
// ==========================================

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({
    path: path.resolve(__dirname, "../../.env")
});

// ==========================================
// TEST RESULT TRACKING
// ==========================================

const testResults = [];

const runTest = (testName, testFunction) => {

    console.log(`\n${testName}`);

    try {

        testFunction();

        testResults.push({
            name: testName,
            passed: true
        });

        console.log("PASSED");

    } catch (error) {

        testResults.push({
            name: testName,
            passed: false,
            error: error.message
        });

        console.log("FAILED:", error.message);
    }
};

// Check whether a validation result contains
// the expected rejection reason.

const hasReason = (result, expectedReason) => {

    return result.reasons.some(
        reason => reason.toLowerCase().includes(
            expectedReason.toLowerCase()
        )
    );
};

// ==========================================
// MAIN TEST FUNCTION
// ==========================================

const runTests = async () => {

    let brand;
    let testProcess;
    let eligibleEmployee;
    let inactiveEmployee;
    let assignment;

    let setupFailed = false;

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

        const testDate = new Date(
            "2098-01-15T00:00:00.000Z"
        );

        // ==========================================
        // CREATE TEST DATA
        // ==========================================

        // 1. Create Brand

        brand = await Brand.create({
            brandName: "Plan Validation Test Brand",
            brandCode: `PVTEST_${Date.now()}`
        });

        // 2. Create Process

        testProcess = await Process.create({
            processName: "Plan Validation Test Process",
            processCode: `PVTEST_${Date.now()}`
        });

        // 3. Create eligible employee

        eligibleEmployee = await Employee.create({
            employeeCode: `PVEMP1_${Date.now()}`,
            fullName: "Eligible Test Employee",
            employmentStatus: "active",

            processCapabilities: [
                {
                    process: testProcess._id,
                    proficiency: "intermediate"
                }
            ],

            maxDailyHours: 8,
            maxWeeklyHours: 40
        });

        // 4. Create inactive employee

        inactiveEmployee = await Employee.create({
            employeeCode: `PVEMP2_${Date.now()}`,
            fullName: "Inactive Test Employee",
            employmentStatus: "inactive",

            processCapabilities: [
                {
                    process: testProcess._id,
                    proficiency: "intermediate"
                }
            ],

            maxDailyHours: 8,
            maxWeeklyHours: 40
        });

        // 5. Create primary assignment

        assignment = await Assignment.create({
            employeeId: eligibleEmployee._id,
            brandId: brand._id,
            processId: testProcess._id,

            allocationPercentage: 100,
            assignmentType: "primary",

            effectiveFrom: new Date(
                "2098-01-01T00:00:00.000Z"
            ),

            effectiveUntil: new Date(
                "2098-01-31T00:00:00.000Z"
            ),

            isActive: true
        });

        // 6. Proposed replacement allocation

        const allocation = {
            employeeId: eligibleEmployee._id,
            brandId: brand._id,
            processId: testProcess._id,

            workDate: testDate,
            shiftName: "Morning Shift",

            startTime: "09:00",
            endTime: "17:00",

            allocatedHours: 8
        };

        // ==========================================
        // COMMON VALIDATION FUNCTION
        // ==========================================

        const validate = ({
            employee = eligibleEmployee,
            proposedAllocation = allocation,
            employees = [employee],
            assignments = [assignment],
            availability = [],
            existingEntries = []
        } = {}) => {

            return validateReplacementAllocation({
                allocation: proposedAllocation,
                employees,
                assignments,
                availability,
                existingEntries
            });
        };

        console.log("\nTest data created successfully.");

        // ==========================================
        // TEST 1: ELIGIBLE EMPLOYEE
        // ==========================================

        runTest(
            "Test 1: Eligible employee accepted",
            () => {

                const result = validate();

                if (!result.valid) {
                    throw new Error(
                        result.reasons.join(", ")
                    );
                }
            }
        );

        // ==========================================
        // TEST 2: INACTIVE EMPLOYEE
        // ==========================================

        runTest(
            "Test 2: Inactive employee rejected",
            () => {

                const result = validate({
                    employee: inactiveEmployee,

                    proposedAllocation: {
                        ...allocation,
                        employeeId: inactiveEmployee._id
                    },

                    assignments: []
                });

                if (result.valid) {
                    throw new Error(
                        "Inactive employee was accepted."
                    );
                }

                if (!hasReason(result, "Employee is not active")) {
                    throw new Error(
                        "Inactive employee rejection reason missing."
                    );
                }
            }
        );

        // ==========================================
        // TEST 3: EMPLOYEE NOT FOUND
        // ==========================================

        runTest(
            "Test 3: Missing employee rejected",
            () => {

                const result = validate({
                    employees: []
                });

                if (result.valid) {
                    throw new Error(
                        "Missing employee was accepted."
                    );
                }

                if (!hasReason(result, "Replacement employee not found")) {
                    throw new Error(
                        "Employee-not-found reason missing."
                    );
                }
            }
        );

        // ==========================================
        // TEST 4: MISSING PROCESS CAPABILITY
        // ==========================================

        runTest(
            "Test 4: Missing process capability rejected",
            () => {

                const employeeWithoutCapability = {
                    ...eligibleEmployee.toObject(),
                    processCapabilities: []
                };

                const result = validate({
                    employee: employeeWithoutCapability
                });

                if (result.valid) {
                    throw new Error(
                        "Employee without process capability was accepted."
                    );
                }

                if (!hasReason(result, "required process capability")) {
                    throw new Error(
                        "Process capability rejection reason missing."
                    );
                }
            }
        );

        // ==========================================
        // TEST 5: MISSING PRIMARY ASSIGNMENT
        // ==========================================

        runTest(
            "Test 5: Missing primary assignment rejected",
            () => {

                const result = validate({
                    assignments: []
                });

                if (result.valid) {
                    throw new Error(
                        "Employee without primary assignment was accepted."
                    );
                }

                if (!hasReason(result, "No valid primary assignment")) {
                    throw new Error(
                        "Primary assignment rejection reason missing."
                    );
                }
            }
        );

        // ==========================================
        // TEST 6: APPROVED LEAVE
        // ==========================================

        runTest(
            "Test 6: Approved leave rejected",
            () => {

                const approvedLeave = {
                    employeeId: eligibleEmployee._id,

                    availabilityType: "leave",

                    startDate: testDate,
                    endDate: testDate,

                    isFullDay: true,
                    status: "approved"
                };

                const result = validate({
                    availability: [approvedLeave]
                });

                if (result.valid) {
                    throw new Error(
                        "Employee on approved leave was accepted."
                    );
                }

                if (!hasReason(result, "approved unavailability")) {
                    throw new Error(
                        "Approved leave rejection reason missing."
                    );
                }
            }
        );

        // ==========================================
        // TEST 7: OVERLAPPING SHIFT
        // ==========================================

        runTest(
            "Test 7: Overlapping shift rejected",
            () => {

                const existingEntries = [
                    {
                        employeeId: eligibleEmployee._id,
                        workDate: testDate,

                        startTime: "12:00",
                        endTime: "16:00",

                        allocatedHours: 4,
                        status: "scheduled"
                    }
                ];

                const result = validate({
                    existingEntries
                });

                if (result.valid) {
                    throw new Error(
                        "Overlapping shift was accepted."
                    );
                }

                if (!hasReason(result, "overlapping shift")) {
                    throw new Error(
                        "Overlap rejection reason missing."
                    );
                }
            }
        );

        // ==========================================
        // TEST 8: LESS THAN 11 HOURS REST
        // ==========================================

        runTest(
            "Test 8: Insufficient 11-hour rest rejected",
            () => {

                const existingEntries = [
                    {
                        employeeId: eligibleEmployee._id,

                        workDate: new Date(
                            "2098-01-14T00:00:00.000Z"
                        ),

                        startTime: "22:00",
                        endTime: "23:00",

                        allocatedHours: 1,
                        status: "scheduled"
                    }
                ];

                const result = validate({
                    existingEntries
                });

                if (result.valid) {
                    throw new Error(
                        "Insufficient rest period was accepted."
                    );
                }

                if (!hasReason(result, "at least 11 hours of rest")) {
                    throw new Error(
                        "Minimum rest rejection reason missing."
                    );
                }
            }
        );

        // ==========================================
        // TEST 9: DAILY HOURS LIMIT
        // ==========================================

        runTest(
            "Test 9: Daily working-hour limit exceeded",
            () => {

                const existingEntries = [
                    {
                        employeeId: eligibleEmployee._id,
                        workDate: testDate,

                        startTime: "00:00",
                        endTime: "04:00",

                        allocatedHours: 4,
                        status: "scheduled"
                    }
                ];

                const result = validate({
                    existingEntries
                });

                if (!hasReason(result, "daily working-hour limit")) {
                    throw new Error(
                        "Daily working-hour rejection reason missing."
                    );
                }
            }
        );

        // ==========================================
        // TEST 10: WEEKLY HOURS LIMIT
        // ==========================================

        runTest(
            "Test 10: Weekly working-hour limit exceeded",
            () => {

                const existingEntries = [];

                // Five previous shifts.
                // Only January 12, 13 and 14 belong
                // to the same Monday-Sunday week as January 15.

                for (let day = 10; day <= 14; day++) {

                    const formattedDay = String(day).padStart(2, "0");

                    existingEntries.push({
                        employeeId: eligibleEmployee._id,

                        workDate: new Date(
                            `2098-01-${formattedDay}T00:00:00.000Z`
                        ),

                        startTime: "09:00",
                        endTime: "17:00",

                        allocatedHours: 8,
                        status: "scheduled"
                    });
                }

                // Create an employee with a 24-hour
                // weekly limit for this test only.

                const employeeWithWeeklyLimit = {
                    ...eligibleEmployee.toObject(),
                    maxWeeklyHours: 20
                };

                const result = validate({
                    employee: employeeWithWeeklyLimit,
                    existingEntries
                });

                console.log(
                    "Test 10 actual reasons:",
                    result.reasons
                );

                console.log(
                    "Weekly limit:",
                    employeeWithWeeklyLimit.maxWeeklyHours
                );

                if (!hasReason(result, "weekly working-hour limit")) {
                    throw new Error(
                        "Weekly working-hour rejection reason missing."
                    );
                }
            }
        );

        // ==========================================
        // TEST 11: CONSECUTIVE WORKING DAYS
        // ==========================================

        runTest(
            "Test 11: More than six consecutive working days rejected",
            () => {

                // Higher weekly limit prevents the weekly
                // limit from interfering with this test.

                const employeeWithHigherWeeklyLimit = {
                    ...eligibleEmployee.toObject(),
                    maxWeeklyHours: 100
                };

                const existingEntries = [];

                // Six consecutive previous working days:
                // January 9, 10, 11, 12, 13 and 14.

                for (let day = 9; day <= 14; day++) {

                    const formattedDay = String(day).padStart(2, "0");

                    existingEntries.push({
                        employeeId: eligibleEmployee._id,

                        workDate: new Date(
                            `2098-01-${formattedDay}T00:00:00.000Z`
                        ),

                        startTime: "09:00",
                        endTime: "17:00",

                        allocatedHours: 8,
                        status: "scheduled"
                    });
                }

                const result = validate({
                    employee: employeeWithHigherWeeklyLimit,
                    existingEntries
                });

                if (!hasReason(result, "more than 6 consecutive days")) {
                    throw new Error(
                        "Consecutive working-day rejection reason missing."
                    );
                }
            }
        );

    } catch (error) {

        setupFailed = true;

        console.error(
            "\nTEST SETUP ERROR:",
            error.message
        );

    } finally {

        // ==========================================
        // CLEANUP TEMPORARY TEST DATA
        // ==========================================

        try {

            if (assignment) {
                await Assignment.deleteOne({
                    _id: assignment._id
                });
            }

            if (eligibleEmployee) {
                await Employee.deleteOne({
                    _id: eligibleEmployee._id
                });
            }

            if (inactiveEmployee) {
                await Employee.deleteOne({
                    _id: inactiveEmployee._id
                });
            }

            if (brand) {
                await Brand.deleteOne({
                    _id: brand._id
                });
            }

            if (testProcess) {
                await Process.deleteOne({
                    _id: testProcess._id
                });
            }

            console.log("\nTemporary test data cleaned up.");

        } catch (cleanupError) {

            console.error(
                "Cleanup error:",
                cleanupError.message
            );
        }

        if (mongoose.connection.readyState !== 0) {

            await mongoose.disconnect();

            console.log("MongoDB Disconnected.");
        }

        // ==========================================
        // FINAL SUMMARY
        // ==========================================

        const passed = testResults.filter(
            result => result.passed
        ).length;

        const failed = testResults.length - passed;

        console.log("\n========================================");
        console.log("PLAN VALIDATION TEST SUMMARY");
        console.log("========================================");

        console.log(`Total Tests: ${testResults.length}`);
        console.log(`Passed: ${passed}`);
        console.log(`Failed: ${failed}`);

        if (failed > 0) {

            console.log("\nFailed test details:");

            testResults
                .filter(result => !result.passed)
                .forEach(result => {
                    console.log(
                        `- ${result.name}: ${result.error}`
                    );
                });

        } else if (testResults.length === 11 && !setupFailed) {

            console.log("\nALL TESTS PASSED!");

        }

        console.log("========================================");

        // Make the command return a failure code
        // if any test or setup step failed.

        if (failed > 0 || setupFailed || testResults.length !== 11) {
            process.exitCode = 1;
        }
    }
};

runTests();
