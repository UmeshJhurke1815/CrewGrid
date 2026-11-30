
import mongoose from "mongoose";
import dotenv from "dotenv";

dotenv.config({ path: new URL("../../.env", import.meta.url) });

import {
    Assignment,
    Employee,
    Brand,
    Process
} from "../models/index.js";

import {
    createAssignment,
    getAllAssignments,
    getAssignmentById,
    deactivateAssignment
} from "../services/assignmentService.js";

const runTests = async () => {

    let passed = 0;
    let failed = 0;

    const assignmentIds = [];
    const employeeIds = [];
    const brandIds = [];
    const processIds = [];

    const uniqueCode = `TEST${Date.now()}`;

    let employee;
    let inactiveEmployee;

    let brand;
    let secondBrand;
    let inactiveBrand;

    let createdProcess;
    let secondProcess;
    let inactiveProcess;
    let unassignedProcess;

    let firstAssignment;

    const test = async (description, callback) => {
        try {
            await callback();
            passed++;
            console.log(`✅ PASSED: ${description}`);
        } catch (error) {
            failed++;
            console.log(`❌ FAILED: ${description}`);
            console.log("Reason:", error.message);
        }
    };

    try {

        await mongoose.connect(process.env.MONGODB_TEST_URI);

        console.log("MongoDB Connected Successfully!");

        await Assignment.init();

        console.log("\n========== ASSIGNMENT SERVICE TESTS ==========\n");

        // ==========================================
        // CREATE TEMPORARY PROCESSES
        // ==========================================

        createdProcess = await Process.create({
            processName: "Test Customer Support",
            processCode: `${uniqueCode}P1`
        });

        secondProcess = await Process.create({
            processName: "Test Order Management",
            processCode: `${uniqueCode}P2`
        });

        inactiveProcess = await Process.create({
            processName: "Inactive Test Process",
            processCode: `${uniqueCode}P3`,
            isActive: false
        });

        // Active Process not assigned as Employee capability
        unassignedProcess = await Process.create({
            processName: "Test Unassigned Process",
            processCode: `${uniqueCode}P4`
        });

        processIds.push(
            createdProcess._id,
            secondProcess._id,
            inactiveProcess._id,
            unassignedProcess._id
        );


        // ==========================================
        // CREATE TEMPORARY BRANDS
        // ==========================================

        brand = await Brand.create({
            brandName: "Test Brand One",
            brandCode: `${uniqueCode}B1`
        });

        secondBrand = await Brand.create({
            brandName: "Test Brand Two",
            brandCode: `${uniqueCode}B2`
        });

        inactiveBrand = await Brand.create({
            brandName: "Inactive Test Brand",
            brandCode: `${uniqueCode}B3`,
            isActive: false
        });

        brandIds.push(
            brand._id,
            secondBrand._id,
            inactiveBrand._id
        );


        // ==========================================
        // CREATE TEMPORARY EMPLOYEES
        // ==========================================

        // Active Employee with two Process capabilities
        employee = await Employee.create({
            employeeCode: `${uniqueCode}E1`,
            fullName: "Assignment Test Employee",
            processCapabilities: [
                {
                    process: createdProcess._id,
                    proficiency: "advanced"
                },
                {
                    process: secondProcess._id,
                    proficiency: "intermediate"
                }
            ]
        });

        employeeIds.push(employee._id);


        // Inactive Employee
        inactiveEmployee = await Employee.create({
            employeeCode: `${uniqueCode}E2`,
            fullName: "Inactive Test Employee",
            employmentStatus: "inactive",
            processCapabilities: [
                {
                    process: createdProcess._id
                }
            ]
        });

        employeeIds.push(inactiveEmployee._id);

        console.log("Temporary test data created.\n");


        // ==========================================
        // COMMON VALID ASSIGNMENT DATA
        // ==========================================

        const validAssignment = {
            employeeId: employee._id,
            brandId: brand._id,
            processId: createdProcess._id,
            allocationPercentage: 60,
            assignmentType: "primary",
            effectiveFrom: "2026-12-01",
            effectiveUntil: "2026-12-31"
        };


        // ==========================================
        // TEST 1: CREATE ASSIGNMENT
        // ==========================================

        await test("Valid Assignment created successfully", async () => {

            firstAssignment = await createAssignment(validAssignment);

            assignmentIds.push(firstAssignment._id);

            if (!firstAssignment._id) {
                throw new Error("Assignment was not created.");
            }

            if (firstAssignment.allocationPercentage !== 60) {
                throw new Error("Incorrect allocation percentage.");
            }
        });


        // ==========================================
        // TEST 2: OVERLAPPING ASSIGNMENT
        // ==========================================

        await test("Overlapping Assignment rejected", async () => {

            try {

                await createAssignment({
                    ...validAssignment,
                    effectiveFrom: "2026-12-15",
                    effectiveUntil: "2027-01-15"
                });

                throw new Error("Overlapping Assignment was accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "Employee already has an overlapping assignment for this Brand and Process."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 3: NON-EXISTENT EMPLOYEE
        // ==========================================

        await test("Non-existent Employee rejected", async () => {

            try {

                await createAssignment({
                    ...validAssignment,
                    employeeId: new mongoose.Types.ObjectId()
                });

                throw new Error("Non-existent Employee was accepted.");

            } catch (error) {

                if (error.message !== "Employee does not exist.") {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 4: INACTIVE EMPLOYEE
        // ==========================================

        await test("Inactive Employee rejected", async () => {

            try {

                await createAssignment({
                    ...validAssignment,
                    employeeId: inactiveEmployee._id
                });

                throw new Error("Inactive Employee was accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "Cannot assign work to an inactive employee."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 5: NON-EXISTENT BRAND
        // ==========================================

        await test("Non-existent Brand rejected", async () => {

            try {

                await createAssignment({
                    ...validAssignment,
                    brandId: new mongoose.Types.ObjectId()
                });

                throw new Error("Non-existent Brand was accepted.");

            } catch (error) {

                if (error.message !== "Brand does not exist.") {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 6: INACTIVE BRAND
        // ==========================================

        await test("Inactive Brand rejected", async () => {

            try {

                await createAssignment({
                    ...validAssignment,
                    brandId: inactiveBrand._id
                });

                throw new Error("Inactive Brand was accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "Cannot assign work to an inactive brand."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 7: NON-EXISTENT PROCESS
        // ==========================================

        await test("Non-existent Process rejected", async () => {

            try {

                await createAssignment({
                    ...validAssignment,
                    processId: new mongoose.Types.ObjectId()
                });

                throw new Error("Non-existent Process was accepted.");

            } catch (error) {

                if (error.message !== "Process does not exist.") {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 8: INACTIVE PROCESS
        // ==========================================

        await test("Inactive Process rejected", async () => {

            try {

                await createAssignment({
                    ...validAssignment,
                    processId: inactiveProcess._id
                });

                throw new Error("Inactive Process was accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "Cannot assign an inactive process."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 9: MISSING EMPLOYEE CAPABILITY
        // ==========================================

        await test("Missing Employee capability rejected", async () => {

            try {

                await createAssignment({
                    ...validAssignment,
                    brandId: secondBrand._id,
                    processId: unassignedProcess._id
                });

                throw new Error("Missing capability was accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "Employee does not have the required process capability."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 10: INVALID START DATE
        // ==========================================

        await test("Invalid assignment start date rejected", async () => {

            try {

                await createAssignment({
                    ...validAssignment,
                    brandId: secondBrand._id,
                    effectiveFrom: "invalid-date"
                });

                throw new Error("Invalid start date was accepted.");

            } catch (error) {

                if (error.message !== "Invalid assignment start date.") {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 11: END DATE BEFORE START DATE
        // ==========================================

        await test("End date before start date rejected", async () => {

            try {

                await createAssignment({
                    ...validAssignment,
                    brandId: secondBrand._id,
                    effectiveFrom: "2026-12-31",
                    effectiveUntil: "2026-12-01"
                });

                throw new Error("Invalid date range was accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "Assignment end date cannot be before start date."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 12: PRIMARY ALLOCATION ABOVE 100%
        // ==========================================

        await test("Primary allocation exceeding 100% rejected", async () => {

            try {

                await createAssignment({
                    ...validAssignment,
                    brandId: secondBrand._id,
                    processId: secondProcess._id,
                    allocationPercentage: 50
                });

                throw new Error("Allocation exceeding 100% was accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "Total primary allocation cannot exceed 100%."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 13: DEFAULT ASSIGNMENT TYPE
        // ==========================================

        await test("Default Assignment Type applies primary allocation rule", async () => {

            try {

                await createAssignment({
                    employeeId: employee._id,
                    brandId: secondBrand._id,
                    processId: secondProcess._id,
                    allocationPercentage: 50,
                    effectiveFrom: "2026-12-01",
                    effectiveUntil: "2026-12-31"
                });

                throw new Error("Allocation rule was bypassed.");

            } catch (error) {

                if (
                    error.message !==
                    "Total primary allocation cannot exceed 100%."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 14: BACKUP ASSIGNMENT
        // ==========================================

        await test("Backup Assignment does not count toward primary allocation", async () => {

            const backupAssignment = await createAssignment({
                employeeId: employee._id,
                brandId: secondBrand._id,
                processId: secondProcess._id,
                allocationPercentage: 40,
                assignmentType: "backup",
                effectiveFrom: "2026-12-01",
                effectiveUntil: "2026-12-31"
            });

            assignmentIds.push(backupAssignment._id);

            if (backupAssignment.assignmentType !== "backup") {
                throw new Error("Backup Assignment type is incorrect.");
            }
        });


        // ==========================================
        // TEST 15: GET ASSIGNMENT BY ID
        // ==========================================

        await test("Assignment retrieved successfully by ID", async () => {

            const result = await getAssignmentById(firstAssignment._id);

            if (
                result._id.toString() !== firstAssignment._id.toString()
            ) {
                throw new Error("Incorrect Assignment returned.");
            }

            if (!result.employeeId.fullName) {
                throw new Error("Employee reference was not populated.");
            }

            if (!result.brandId.brandName) {
                throw new Error("Brand reference was not populated.");
            }

            if (!result.processId.processName) {
                throw new Error("Process reference was not populated.");
            }
        });


        // ==========================================
        // TEST 16: GET ALL ASSIGNMENTS
        // ==========================================

        await test("All Assignments retrieved successfully", async () => {

            const assignments = await getAllAssignments();

            const found = assignments.some(
                (item) =>
                    item._id.toString() === firstAssignment._id.toString()
            );

            if (!found) {
                throw new Error("Test Assignment was not found.");
            }
        });


        // ==========================================
        // TEST 17: DEACTIVATE ASSIGNMENT
        // ==========================================

        await test("Assignment deactivated successfully", async () => {

            const result = await deactivateAssignment(firstAssignment._id);

            if (result.isActive !== false) {
                throw new Error("Assignment was not deactivated.");
            }
        });


        // ==========================================
        // TEST 18: NON-EXISTENT ASSIGNMENT
        // ==========================================

        await test("Non-existent Assignment rejected", async () => {

            try {

                await getAssignmentById(new mongoose.Types.ObjectId());

                throw new Error("Non-existent Assignment was accepted.");

            } catch (error) {

                if (error.message !== "Assignment not found.") {
                    throw error;
                }
            }
        });


    } catch (error) {

        console.error("\nTest setup error:", error.message);

    } finally {

        // ==========================================
        // CLEANUP TEMPORARY TEST RECORDS
        // ==========================================

        console.log("\nCleaning temporary test records...");

        if (assignmentIds.length > 0) {
            await Assignment.deleteMany({
                _id: { $in: assignmentIds }
            });
        }

        if (employeeIds.length > 0) {
            await Employee.deleteMany({
                _id: { $in: employeeIds }
            });
        }

        if (brandIds.length > 0) {
            await Brand.deleteMany({
                _id: { $in: brandIds }
            });
        }

        if (processIds.length > 0) {
            await Process.deleteMany({
                _id: { $in: processIds }
            });
        }

        console.log("Temporary test records cleaned up.");

        if (mongoose.connection.readyState !== 0) {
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
