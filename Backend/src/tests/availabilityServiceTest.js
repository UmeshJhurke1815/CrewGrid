
import mongoose from "mongoose";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, "../../.env") });

import {
    Availability,
    Employee,
    User
} from "../models/index.js";

import {
    createAvailability,
    getAllAvailability,
    getAvailabilityById,
    getEmployeeAvailability,
    updateAvailability,
    approveAvailability,
    rejectAvailability,
    cancelAvailability
} from "../services/availabilityService.js";

const runTests = async () => {

    let passed = 0;
    let failed = 0;

    const employeeIds = [];
    const userIds = [];

    const uniqueCode = `AVAIL${Date.now()}`;

    let employee;
    let inactiveEmployee;
    let approver;

    let firstAvailability;
    let approvalRequest;
    let rejectionRequest;
    let cancellationRequest;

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

        await Availability.init();

        console.log("\n========== AVAILABILITY SERVICE TESTS ==========\n");


        // ==========================================
        // CREATE TEMPORARY EMPLOYEES
        // ==========================================

        employee = await Employee.create({
            employeeCode: `${uniqueCode}E1`,
            fullName: "Availability Test Employee"
        });

        employeeIds.push(employee._id);

        inactiveEmployee = await Employee.create({
            employeeCode: `${uniqueCode}E2`,
            fullName: "Inactive Availability Employee",
            employmentStatus: "inactive"
        });

        employeeIds.push(inactiveEmployee._id);


        // ==========================================
        // CREATE TEMPORARY APPROVER
        // ==========================================

        approver = await User.create({
            name: "Availability Test Admin",
            email: `${uniqueCode.toLowerCase()}@example.com`,
            passwordHash: "temporary-test-password-hash",
            role: "admin"
        });

        userIds.push(approver._id);

        console.log("Temporary test data created.\n");


        // ==========================================
        // COMMON VALID AVAILABILITY DATA
        // ==========================================

        const validAvailability = {
            employeeId: employee._id,
            availabilityType: "leave",
            startDate: "2027-01-01",
            endDate: "2027-01-02",
            isFullDay: true,
            status: "pending",
            reason: "Personal work"
        };


        // ==========================================
        // TEST 1: CREATE VALID AVAILABILITY
        // ==========================================

        await test("Valid Availability created successfully", async () => {

            firstAvailability = await createAvailability(
                validAvailability
            );

            if (!firstAvailability._id) {
                throw new Error("Availability was not created.");
            }

            if (firstAvailability.status !== "pending") {
                throw new Error("Default status is incorrect.");
            }
        });


        // ==========================================
        // TEST 2: NON-EXISTENT EMPLOYEE
        // ==========================================

        await test("Non-existent Employee rejected", async () => {

            try {

                await createAvailability({
                    ...validAvailability,
                    employeeId: new mongoose.Types.ObjectId(),
                    startDate: "2027-01-05",
                    endDate: "2027-01-06"
                });

                throw new Error("Non-existent Employee was accepted.");

            } catch (error) {

                if (error.message !== "Employee does not exist.") {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 3: INACTIVE EMPLOYEE
        // ==========================================

        await test("Inactive Employee rejected", async () => {

            try {

                await createAvailability({
                    ...validAvailability,
                    employeeId: inactiveEmployee._id
                });

                throw new Error("Inactive Employee was accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "Cannot create availability for an inactive employee."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 4: INVALID AVAILABILITY TYPE
        // ==========================================

        await test("Invalid Availability Type rejected", async () => {

            try {

                await createAvailability({
                    ...validAvailability,
                    availabilityType: "holiday",
                    startDate: "2027-01-05",
                    endDate: "2027-01-06"
                });

                throw new Error("Invalid Availability Type was accepted.");

            } catch (error) {

                if (error.message !== "Invalid availability type.") {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 5: INVALID START DATE
        // ==========================================

        await test("Invalid start date rejected", async () => {

            try {

                await createAvailability({
                    ...validAvailability,
                    startDate: "invalid-date",
                    endDate: "2027-01-07"
                });

                throw new Error("Invalid start date was accepted.");

            } catch (error) {

                if (error.message !== "Invalid availability date.") {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 6: END DATE BEFORE START DATE
        // ==========================================

        await test("End date before start date rejected", async () => {

            try {

                await createAvailability({
                    ...validAvailability,
                    startDate: "2027-01-10",
                    endDate: "2027-01-08"
                });

                throw new Error("Invalid date range was accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "End date cannot be before start date."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 7: WEEKLY OFF WITHOUT DAYS
        // ==========================================

        await test("Weekly off without days rejected", async () => {

            try {

                await createAvailability({
                    employeeId: employee._id,
                    availabilityType: "weekly_off",
                    startDate: "2027-02-01",
                    endDate: "2027-12-31",
                    isFullDay: true,
                    daysOfWeek: []
                });

                throw new Error("Weekly off without days was accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "Weekly off must contain at least one day."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 8: DUPLICATE WEEKLY OFF DAYS
        // ==========================================

        await test("Duplicate weekly off days rejected", async () => {

            try {

                await createAvailability({
                    employeeId: employee._id,
                    availabilityType: "weekly_off",
                    startDate: "2027-02-01",
                    endDate: "2027-12-31",
                    isFullDay: true,
                    daysOfWeek: [0, 0, 6]
                });

                throw new Error("Duplicate weekly off days were accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "Duplicate weekly off days are not allowed."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 9: INVALID WEEKLY OFF DAY
        // ==========================================

        await test("Invalid weekly off day rejected", async () => {

            try {

                await createAvailability({
                    employeeId: employee._id,
                    availabilityType: "weekly_off",
                    startDate: "2027-02-01",
                    endDate: "2027-12-31",
                    isFullDay: true,
                    daysOfWeek: [1, 7]
                });

                throw new Error("Invalid weekly off day was accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "Weekly off days must be between 0 and 6."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 10: PARTIAL WEEKLY OFF
        // ==========================================

        await test("Partial-day weekly off rejected", async () => {

            try {

                await createAvailability({
                    employeeId: employee._id,
                    availabilityType: "weekly_off",
                    startDate: "2027-02-01",
                    endDate: "2027-12-31",
                    isFullDay: false,
                    daysOfWeek: [0]
                });

                throw new Error("Partial weekly off was accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "Weekly off must be configured as a full-day availability record."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 11: INVALID PARTIAL-DAY TIME FORMAT
        // ==========================================

        await test("Invalid partial-day time format rejected", async () => {

            try {

                await createAvailability({
                    ...validAvailability,
                    startDate: "2027-02-01",
                    endDate: "2027-02-01",
                    isFullDay: false,
                    startTime: "9AM",
                    endTime: "13:00"
                });

                throw new Error("Invalid partial-day time was accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "Invalid partial-day time format. Use HH:mm."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 12: PARTIAL-DAY END BEFORE START
        // ==========================================

        await test("Partial-day end time before start rejected", async () => {

            try {

                await createAvailability({
                    ...validAvailability,
                    startDate: "2027-02-02",
                    endDate: "2027-02-02",
                    isFullDay: false,
                    startTime: "15:00",
                    endTime: "12:00"
                });

                throw new Error("Invalid partial-day range was accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "Partial-day end time must be after start time."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 13: OVERLAPPING AVAILABILITY
        // ==========================================

        await test("Overlapping availability record rejected", async () => {

            try {

                await createAvailability({
                    ...validAvailability,
                    startDate: "2027-01-02",
                    endDate: "2027-01-04"
                });

                throw new Error("Overlapping availability was accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "An overlapping availability record already exists for this Employee."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 14: WEEKLY OFF CAN COEXIST WITH LEAVE
        // ==========================================

        await test("Weekly off can coexist with date-specific leave", async () => {

            const weeklyOff = await createAvailability({
                employeeId: employee._id,
                availabilityType: "weekly_off",
                startDate: "2027-01-01",
                endDate: "2027-12-31",
                daysOfWeek: [0],
                isFullDay: true,
                status: "approved"
            });

            if (!weeklyOff._id) {
                throw new Error("Weekly off was not created.");
            }
        });


        // ==========================================
        // TEST 15: INVALID APPROVER
        // ==========================================

        await test("Non-existent approver rejected", async () => {

            try {

                await createAvailability({
                    ...validAvailability,
                    startDate: "2027-02-05",
                    endDate: "2027-02-06",
                    approvedBy: new mongoose.Types.ObjectId()
                });

                throw new Error("Non-existent approver was accepted.");

            } catch (error) {

                if (error.message !== "Approving User does not exist.") {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 16: INVALID STATUS
        // ==========================================

        await test("Invalid availability status rejected", async () => {

            try {

                await createAvailability({
                    ...validAvailability,
                    startDate: "2027-02-07",
                    endDate: "2027-02-08",
                    status: "completed"
                });

                throw new Error("Invalid status was accepted.");

            } catch (error) {

                if (error.message !== "Invalid availability status.") {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 17: GET AVAILABILITY BY ID
        // ==========================================

        await test("Availability retrieved successfully by ID", async () => {

            const result = await getAvailabilityById(
                firstAvailability._id
            );

            if (
                result._id.toString() !==
                firstAvailability._id.toString()
            ) {
                throw new Error("Incorrect Availability returned.");
            }

            if (!result.employeeId.fullName) {
                throw new Error("Employee reference was not populated.");
            }
        });


        // ==========================================
        // TEST 18: GET ALL AVAILABILITY
        // ==========================================

        await test("All Availability records retrieved successfully", async () => {

            const records = await getAllAvailability();

            const found = records.some(
                (record) =>
                    record._id.toString() ===
                    firstAvailability._id.toString()
            );

            if (!found) {
                throw new Error("Test Availability was not found.");
            }
        });


        // ==========================================
        // TEST 19: GET EMPLOYEE AVAILABILITY
        // ==========================================

        await test("Employee Availability retrieved successfully", async () => {

            const records = await getEmployeeAvailability(employee._id);

            if (records.length === 0) {
                throw new Error("Employee Availability was not found.");
            }

            if (
                records.some(
                    (record) =>
                        record.employeeId.toString() !==
                        employee._id.toString()
                )
            ) {
                throw new Error("Incorrect employee records returned.");
            }
        });


        // ==========================================
        // TEST 20: NON-EXISTENT EMPLOYEE RETRIEVAL
        // ==========================================

        await test("Non-existent Employee availability retrieval rejected", async () => {

            try {

                await getEmployeeAvailability(
                    new mongoose.Types.ObjectId()
                );

                throw new Error("Non-existent Employee was accepted.");

            } catch (error) {

                if (error.message !== "Employee does not exist.") {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 21: UPDATE AVAILABILITY
        // ==========================================

        await test("Availability updated successfully", async () => {

            const result = await updateAvailability(
                firstAvailability._id,
                {
                    reason: "Updated personal work"
                }
            );

            if (result.reason !== "Updated personal work") {
                throw new Error("Availability reason was not updated.");
            }
        });


        // ==========================================
        // TEST 22: INVALID AVAILABILITY UPDATE
        // ==========================================

        await test("Invalid Availability update rejected", async () => {

            try {

                await updateAvailability(firstAvailability._id, {
                    startDate: "2027-01-10",
                    endDate: "2027-01-05"
                });

                throw new Error("Invalid update was accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "End date cannot be before start date."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 23: EMPLOYEE CHANGE REJECTED
        // ==========================================

        await test("Changing Employee through update rejected", async () => {

            try {

                await updateAvailability(firstAvailability._id, {
                    employeeId: inactiveEmployee._id
                });

                throw new Error("Employee change was accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "Employee cannot be changed in an availability record."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 24: DIRECT STATUS UPDATE REJECTED
        // ==========================================

        await test("Direct status update rejected", async () => {

            try {

                await updateAvailability(firstAvailability._id, {
                    status: "approved"
                });

                throw new Error("Direct status update was accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "Use the approval or rejection operation to change availability status."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 25: APPROVE AVAILABILITY
        // ==========================================

        await test("Pending Availability approved successfully", async () => {

            approvalRequest = await createAvailability({
                ...validAvailability,
                startDate: "2027-03-01",
                endDate: "2027-03-02"
            });

            const result = await approveAvailability(
                approvalRequest._id,
                approver._id
            );

            if (result.status !== "approved") {
                throw new Error("Availability was not approved.");
            }

            if (
                result.approvedBy.toString() !==
                approver._id.toString()
            ) {
                throw new Error("Approver was not recorded.");
            }
        });


        // ==========================================
        // TEST 26: APPROVE NON-PENDING AVAILABILITY
        // ==========================================

        await test("Already approved Availability cannot be approved again", async () => {

            try {

                await approveAvailability(
                    approvalRequest._id,
                    approver._id
                );

                throw new Error("Already approved record was approved again.");

            } catch (error) {

                if (
                    error.message !==
                    "Only pending availability requests can be approved."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 27: REJECT AVAILABILITY
        // ==========================================

        await test("Pending Availability rejected successfully", async () => {

            rejectionRequest = await createAvailability({
                ...validAvailability,
                startDate: "2027-03-05",
                endDate: "2027-03-06"
            });

            const result = await rejectAvailability(
                rejectionRequest._id,
                approver._id
            );

            if (result.status !== "rejected") {
                throw new Error("Availability was not rejected.");
            }
        });


        // ==========================================
        // TEST 28: INVALID APPROVAL USER
        // ==========================================

        await test("Non-existent approval User rejected", async () => {

            const pendingRequest = await createAvailability({
                ...validAvailability,
                startDate: "2027-03-09",
                endDate: "2027-03-10"
            });

            try {

                await approveAvailability(
                    pendingRequest._id,
                    new mongoose.Types.ObjectId()
                );

                throw new Error("Non-existent approver was accepted.");

            } catch (error) {

                if (error.message !== "Approving User does not exist.") {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 29: CANCEL AVAILABILITY
        // ==========================================

        await test("Availability cancelled successfully", async () => {

            cancellationRequest = await createAvailability({
                ...validAvailability,
                startDate: "2027-03-13",
                endDate: "2027-03-14"
            });

            const result = await cancelAvailability(
                cancellationRequest._id
            );

            if (result.status !== "cancelled") {
                throw new Error("Availability was not cancelled.");
            }
        });


        // ==========================================
        // TEST 30: CANCEL ALREADY CANCELLED
        // ==========================================

        await test("Already cancelled Availability cannot be cancelled again", async () => {

            try {

                await cancelAvailability(cancellationRequest._id);

                throw new Error("Already cancelled record was accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "This availability record cannot be cancelled."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 31: NON-EXISTENT AVAILABILITY
        // ==========================================

        await test("Non-existent Availability rejected", async () => {

            try {

                await getAvailabilityById(
                    new mongoose.Types.ObjectId()
                );

                throw new Error("Non-existent Availability was accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "Availability record not found."
                ) {
                    throw error;
                }
            }
        });


    } catch (error) {

        console.error("\nTest setup error:", error.message);
        failed++;

    } finally {

        // ==========================================
        // CLEANUP TEMPORARY TEST DATA
        // ==========================================

        console.log("\nCleaning temporary test records...");

        if (employeeIds.length > 0) {
            await Availability.deleteMany({
                employeeId: { $in: employeeIds }
            });

            await Employee.deleteMany({
                _id: { $in: employeeIds }
            });
        }

        if (userIds.length > 0) {
            await User.deleteMany({
                _id: { $in: userIds }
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

        if (failed > 0) {
            process.exitCode = 1;
        }
    }
};

runTests();
