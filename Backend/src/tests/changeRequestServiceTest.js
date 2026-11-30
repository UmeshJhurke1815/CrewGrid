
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
    RosterChangeRequest
} from "../models/index.js";

import {
    findAffectedRosterEntries,
    createChangeRequestsForApprovedAvailability
} from "../services/redistribution/changeRequestService.js";

// Load .env from Backend folder
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({
    path: path.resolve(__dirname, "../../.env")
});

const runTests = async () => {

    let testUser;
    let testEmployee;
    let testRoster;
    let testRosterEntry;
    let testAvailability;

    try {
        // Connect only to test database
        if (!process.env.MONGODB_TEST_URI) {
            throw new Error("MONGODB_TEST_URI is missing from .env");
        }

        await mongoose.connect(process.env.MONGODB_TEST_URI);

        console.log("Test MongoDB Connected Successfully!");

        // Test date: December 15, 2026
        const testDate = new Date("2026-12-15T00:00:00.000Z");

        // 1. Create temporary User
        testUser = await User.create({
            name: "Engine 2 Test User",
            email: `engine2_test_${Date.now()}@example.com`,
            passwordHash: "temporary_test_hash",
            role: "admin"
        });

        // 2. Create temporary Employee
        testEmployee = await Employee.create({
            employeeCode: `E2TEST_${Date.now()}`,
            fullName: "Engine 2 Test Employee",
            employmentStatus: "active"
        });

        // 3. Create temporary December 2026 Roster
        testRoster = await Roster.create({
            rosterName: "Engine 2 Test Roster",
            month: 12,
            year: 2026,
            periodStart: new Date("2026-12-01T00:00:00.000Z"),
            periodEnd: new Date("2026-12-31T00:00:00.000Z"),
            status: "draft",
            generatedBy: testUser._id
        });

        // 4. Create a scheduled shift for the employee
        testRosterEntry = await RosterEntry.create({
            rosterId: testRoster._id,
            employeeId: testEmployee._id,
            brandId: new mongoose.Types.ObjectId(),
            processId: new mongoose.Types.ObjectId(),
            workDate: testDate,
            shiftName: "Morning Shift",
            startTime: "09:00",
            endTime: "17:00",
            allocatedHours: 8,
            status: "scheduled"
        });

        // 5. Create approved full-day leave
        testAvailability = await Availability.create({
            employeeId: testEmployee._id,
            availabilityType: "leave",
            startDate: testDate,
            endDate: testDate,
            isFullDay: true,
            status: "approved",
            reason: "Engine 2 automated test",
            approvedBy: testUser._id
        });

        console.log("\nTest data created successfully.");

        // 6. Find affected roster entries
        const affectedEntries =
            await findAffectedRosterEntries(testAvailability);

        // 7. Verify the expected shift was found
        const isEntryFound = affectedEntries.some(
            entry =>
                entry._id.toString() === testRosterEntry._id.toString()
        );

        if (!isEntryFound) {
            throw new Error(
                "FAILED: The scheduled shift was not identified as affected."
            );
        }

        console.log(
            "PASSED: Approved full-day leave identified the affected shift."
        );

        console.log("\nFirst test completed successfully!");


        // ==========================================
        // TEST 2: PARTIAL-DAY LEAVE
        // ==========================================

        console.log("\nRunning Test 2: Partial-Day Leave");

        const partialDayAvailability = await Availability.create({
            employeeId: testEmployee._id,
            availabilityType: "leave",
            startDate: testDate,
            endDate: testDate,
            isFullDay: false,
            startTime: "13:00",
            endTime: "17:00",
            status: "approved",
            reason: "Partial-day leave test",
            approvedBy: testUser._id
        });

        const partialDayAffectedEntries =
            await findAffectedRosterEntries(partialDayAvailability);

        const partialDayEntryFound = partialDayAffectedEntries.some(
            entry =>
                entry._id.toString() === testRosterEntry._id.toString()
        );

        if (!partialDayEntryFound) {
            throw new Error(
                "FAILED: Partial-day leave did not identify the affected shift."
            );
        }

        console.log(
            "PASSED: Partial-day leave identified the overlapping shift."
        );

        // Clean up Test 2 availability
        await Availability.deleteOne({
            _id: partialDayAvailability._id
        });


        // ==========================================
        // TEST 3: WEEKLY-OFF DETECTION
        // ==========================================

        console.log("\nRunning Test 3: Weekly-Off Detection");

        // December 14, 2026 is a Monday.
        const mondayDate = new Date("2026-12-14T00:00:00.000Z");

        const weeklyOffAvailability = await Availability.create({
            employeeId: testEmployee._id,
            availabilityType: "weekly_off",
            daysOfWeek: [1], // Monday: Sunday = 0, Monday = 1
            startDate: mondayDate,
            endDate: mondayDate,
            isFullDay: true,
            status: "approved",
            reason: "Weekly-off test",
            approvedBy: testUser._id
        });

        // Create a scheduled shift on Monday
        const mondayRosterEntry = await RosterEntry.create({
            rosterId: testRoster._id,
            employeeId: testEmployee._id,
            brandId: new mongoose.Types.ObjectId(),
            processId: new mongoose.Types.ObjectId(),
            workDate: mondayDate,
            shiftName: "Monday Shift",
            startTime: "09:00",
            endTime: "17:00",
            allocatedHours: 8,
            status: "scheduled"
        });

        const weeklyOffAffectedEntries =
            await findAffectedRosterEntries(weeklyOffAvailability);

        const mondayEntryFound = weeklyOffAffectedEntries.some(
            entry =>
                entry._id.toString() === mondayRosterEntry._id.toString()
        );

        if (!mondayEntryFound) {
            throw new Error(
                "FAILED: Weekly off did not identify the Monday shift."
            );
        }

        console.log(
            "PASSED: Weekly off identified the Monday shift."
        );

        // Clean up Test 3 records
        await Availability.deleteOne({
            _id: weeklyOffAvailability._id
        });

        await RosterEntry.deleteOne({
            _id: mondayRosterEntry._id
        });


        // ==========================================
        // TEST 4: OVERNIGHT SHIFT DETECTION
        // ==========================================

        console.log("\nRunning Test 4: Overnight Shift Detection");

        // The shift starts on December 14 and ends on December 15.
        const previousDay = new Date("2026-12-14T00:00:00.000Z");

        const overnightRosterEntry = await RosterEntry.create({
            rosterId: testRoster._id,
            employeeId: testEmployee._id,
            brandId: new mongoose.Types.ObjectId(),
            processId: new mongoose.Types.ObjectId(),
            workDate: previousDay,
            shiftName: "Night Shift",
            startTime: "22:00",
            endTime: "06:00",
            allocatedHours: 8,
            status: "scheduled"
        });

        // Employee has approved full-day leave on December 15.
        const overnightAvailability = await Availability.create({
            employeeId: testEmployee._id,
            availabilityType: "leave",
            startDate: testDate,
            endDate: testDate,
            isFullDay: true,
            status: "approved",
            reason: "Overnight shift test",
            approvedBy: testUser._id
        });

        const overnightAffectedEntries =
            await findAffectedRosterEntries(overnightAvailability);

        const overnightEntryFound = overnightAffectedEntries.some(
            entry =>
                entry._id.toString() === overnightRosterEntry._id.toString()
        );

        if (!overnightEntryFound) {
            throw new Error(
                "FAILED: Overnight shift was not identified as affected."
            );
        }

        console.log(
            "PASSED: Overnight shift was identified as affected."
        );

        // Clean up Test 4 records
        await Availability.deleteOne({
            _id: overnightAvailability._id
        });

        await RosterEntry.deleteOne({
            _id: overnightRosterEntry._id
        });


        // ==========================================
        // TEST 5: EXCLUDE COMPLETED AND CANCELLED SHIFTS
        // ==========================================

        console.log("\nRunning Test 5: Completed and Cancelled Shifts");

        // Create a completed shift
        const completedEntry = await RosterEntry.create({
            rosterId: testRoster._id,
            employeeId: testEmployee._id,
            brandId: new mongoose.Types.ObjectId(),
            processId: new mongoose.Types.ObjectId(),
            workDate: testDate,
            shiftName: "Completed Shift",
            startTime: "09:00",
            endTime: "17:00",
            allocatedHours: 8,
            status: "completed"
        });

        // Create a cancelled shift
        const cancelledEntry = await RosterEntry.create({
            rosterId: testRoster._id,
            employeeId: testEmployee._id,
            brandId: new mongoose.Types.ObjectId(),
            processId: new mongoose.Types.ObjectId(),
            workDate: testDate,
            shiftName: "Cancelled Shift",
            startTime: "09:00",
            endTime: "17:00",
            allocatedHours: 8,
            status: "cancelled"
        });

        // Create approved full-day leave
        const statusTestAvailability = await Availability.create({
            employeeId: testEmployee._id,
            availabilityType: "leave",
            startDate: testDate,
            endDate: testDate,
            isFullDay: true,
            status: "approved",
            reason: "Completed and cancelled shift test",
            approvedBy: testUser._id
        });

        const statusAffectedEntries =
            await findAffectedRosterEntries(statusTestAvailability);

        const completedWasFound = statusAffectedEntries.some(
            entry => entry._id.toString() === completedEntry._id.toString()
        );

        const cancelledWasFound = statusAffectedEntries.some(
            entry => entry._id.toString() === cancelledEntry._id.toString()
        );

        if (completedWasFound || cancelledWasFound) {
            throw new Error(
                "FAILED: Completed or cancelled shift was incorrectly identified."
            );
        }

        console.log(
            "PASSED: Completed and cancelled shifts were excluded."
        );

        // Clean up Test 5 records
        await Availability.deleteOne({
            _id: statusTestAvailability._id
        });

        await RosterEntry.deleteMany({
            _id: {
                $in: [completedEntry._id, cancelledEntry._id]
            }
        });


        // ==========================================
        // TEST 6: ARCHIVED ROSTER EXCLUSION
        // ==========================================

        console.log("\nRunning Test 6: Archived Roster Exclusion");

        let archivedTestEmployee;
        let archivedTestRoster;
        let archivedTestEntry;
        let archivedTestAvailability;

        try {
            // Create a separate employee
            archivedTestEmployee = await Employee.create({
                employeeCode: `E2ARCHIVE_${Date.now()}`,
                fullName: "Archived Roster Test Employee",
                employmentStatus: "active"
            });

            // Create an archived January 2027 roster
            archivedTestRoster = await Roster.create({
                rosterName: "Archived Engine 2 Test Roster",
                month: 1,
                year: 2027,
                periodStart: new Date("2027-01-01T00:00:00.000Z"),
                periodEnd: new Date("2027-01-31T00:00:00.000Z"),
                status: "archived",
                generatedBy: testUser._id
            });

            const archivedTestDate =
                new Date("2027-01-15T00:00:00.000Z");

            // Create a scheduled shift in the archived roster
            archivedTestEntry = await RosterEntry.create({
                rosterId: archivedTestRoster._id,
                employeeId: archivedTestEmployee._id,
                brandId: new mongoose.Types.ObjectId(),
                processId: new mongoose.Types.ObjectId(),
                workDate: archivedTestDate,
                shiftName: "Archived Roster Shift",
                startTime: "09:00",
                endTime: "17:00",
                allocatedHours: 8,
                status: "scheduled"
            });

            // Create approved full-day leave
            archivedTestAvailability = await Availability.create({
                employeeId: archivedTestEmployee._id,
                availabilityType: "leave",
                startDate: archivedTestDate,
                endDate: archivedTestDate,
                isFullDay: true,
                status: "approved",
                reason: "Archived roster exclusion test",
                approvedBy: testUser._id
            });

            // Trigger Engine 2 change request creation
            await createChangeRequestsForApprovedAvailability(
                archivedTestAvailability._id
            );

            // Check whether a request was created for the archived roster
            const archivedRequest = await RosterChangeRequest.findOne({
                rosterId: archivedTestRoster._id,
                sourceAvailabilityId: archivedTestAvailability._id
            });

            if (archivedRequest) {
                throw new Error(
                    "FAILED: A change request was created for an archived roster."
                );
            }

            console.log(
                "PASSED: No change request was created for the archived roster."
            );

        } finally {
            // Clean up Test 6 records
            if (archivedTestAvailability) {
                await Availability.deleteOne({
                    _id: archivedTestAvailability._id
                });
            }

            if (archivedTestEntry) {
                await RosterEntry.deleteOne({
                    _id: archivedTestEntry._id
                });
            }

            if (archivedTestRoster) {
                await Roster.deleteOne({
                    _id: archivedTestRoster._id
                });
            }

            if (archivedTestEmployee) {
                await Employee.deleteOne({
                    _id: archivedTestEmployee._id
                });
            }
        }


        // ==========================================
        // TEST 7: PENDING AVAILABILITY
        // ==========================================

        console.log("\nRunning Test 7: Pending Availability");

        let pendingTestAvailability;

        try {
            // Create a pending leave request
            pendingTestAvailability = await Availability.create({
                employeeId: testEmployee._id,
                availabilityType: "leave",
                startDate: testDate,
                endDate: testDate,
                isFullDay: true,
                status: "pending",
                reason: "Pending availability test"
            });

            // Try to trigger Engine 2
            let errorOccurred = false;

            try {
                await createChangeRequestsForApprovedAvailability(
                    pendingTestAvailability._id
                );
            } catch (error) {
                errorOccurred = true;
            }

            if (!errorOccurred) {
                throw new Error(
                    "FAILED: Pending availability was not rejected."
                );
            }

            // Confirm no change request was created
            const pendingRequest = await RosterChangeRequest.findOne({
                sourceAvailabilityId: pendingTestAvailability._id
            });

            if (pendingRequest) {
                throw new Error(
                    "FAILED: A change request was created for pending availability."
                );
            }

            console.log(
                "PASSED: Pending availability was rejected and no change request was created."
            );

        } finally {
            if (pendingTestAvailability) {
                await Availability.deleteOne({
                    _id: pendingTestAvailability._id
                });
            }
        }


        // ==========================================
        // TEST 8: NON-EXISTENT AVAILABILITY ID
        // ==========================================

        console.log("\nRunning Test 8: Non-existent Availability ID");

        const nonExistentAvailabilityId =
            new mongoose.Types.ObjectId();

        let nonExistentErrorOccurred = false;

        try {
            await createChangeRequestsForApprovedAvailability(
                nonExistentAvailabilityId
            );
        } catch (error) {
            nonExistentErrorOccurred = true;
        }

        if (!nonExistentErrorOccurred) {
            throw new Error(
                "FAILED: Non-existent availability ID was not rejected."
            );
        }

        const nonExistentRequest = await RosterChangeRequest.findOne({
            sourceAvailabilityId: nonExistentAvailabilityId
        });

        if (nonExistentRequest) {
            throw new Error(
                "FAILED: A change request was created for a non-existent availability."
            );
        }

        console.log(
            "PASSED: Non-existent availability ID was rejected."
        );


       
        // ==========================================
        // TEST 9: AUTOMATIC CHANGE REQUEST PROCESSING
        // ==========================================

        console.log("\nRunning Test 9: Automatic Change Request Processing");

        // Trigger Engine 2 using the approved availability from Test 1
        const processedRequests =
            await createChangeRequestsForApprovedAvailability(
                testAvailability._id
            );

        // Find the generated change request
        const generatedRequest = await RosterChangeRequest.findOne({
            rosterId: testRoster._id,
            sourceAvailabilityId: testAvailability._id
        });

        if (!generatedRequest) {
            throw new Error(
                "FAILED: No change request was created for the active roster."
            );
        }

        // The service should have automatically processed the request.
        // This fixture has no eligible replacement employees or assignments,
        // so no valid replacement plan is expected.
        if (generatedRequest.status !== "no_valid_plan") {
            throw new Error(
                `FAILED: Expected no_valid_plan status, received ${generatedRequest.status}.`
            );
        }

        if (generatedRequest.changeType !== "availability_approved") {
            throw new Error(
                "FAILED: Incorrect change request type."
            );
        }

        if (!generatedRequest.processedAt) {
            throw new Error(
                "FAILED: Change request processing timestamp was not saved."
            );
        }

        if (!generatedRequest.metadata?.processingSummary) {
            throw new Error(
                "FAILED: Processing summary was not saved."
            );
        }

        if (processedRequests.length !== 1) {
            throw new Error(
                `FAILED: Expected 1 processed request, received ${processedRequests.length}.`
            );
        }

        console.log(
            "PASSED: Approved absence created and automatically processed a change request."
        );

        console.log(
            "PASSED: Request correctly reported no valid replacement plan."
        );

        console.log(
            "Generated Request ID:",
            generatedRequest._id.toString()
        );


        // ==========================================
        // TEST 10: DUPLICATE CHANGE REQUEST PREVENTION
        // ==========================================

        console.log("\nRunning Test 10: Duplicate Change Request Prevention");

        const duplicateRequestFilter = {
            rosterId: testRoster._id,
            sourceAvailabilityId: testAvailability._id
        };

        try {

            // Process the same approved availability twice more
            await createChangeRequestsForApprovedAvailability(
                testAvailability._id
            );

            await createChangeRequestsForApprovedAvailability(
                testAvailability._id
            );

            // Count the generated change requests
            const requestCount =
                await RosterChangeRequest.countDocuments(
                    duplicateRequestFilter
                );

            if (requestCount !== 1) {
                throw new Error(
                    `FAILED: Expected 1 change request, but found ${requestCount}.`
                );
            }

            // Confirm the existing request was not reset or duplicated
            const existingRequest =
                await RosterChangeRequest.findOne(
                    duplicateRequestFilter
                );

            if (!existingRequest) {
                throw new Error(
                    "FAILED: Existing change request was not found."
                );
            }

            if (
                existingRequest._id.toString() !==
                generatedRequest._id.toString()
            ) {
                throw new Error(
                    "FAILED: A different change request was created."
                );
            }

            if (existingRequest.status !== "no_valid_plan") {
                throw new Error(
                    "FAILED: Existing request status was unexpectedly changed."
                );
            }

            console.log(
                "PASSED: Repeated processing did not create duplicate change requests."
            );

        } finally {

            // Remove test change requests
            await RosterChangeRequest.deleteMany(
                duplicateRequestFilter
            );
        }



    } catch (error) {
        console.error("\nTEST FAILED:", error.message);

    } finally {

        // Remove only the temporary records created by this test
        if (testAvailability) {
            await Availability.deleteOne({ _id: testAvailability._id });
        }

        if (testRosterEntry) {
            await RosterEntry.deleteOne({ _id: testRosterEntry._id });
        }

        if (testRoster) {
            await Roster.deleteOne({ _id: testRoster._id });
        }

        if (testEmployee) {
            await Employee.deleteOne({ _id: testEmployee._id });
        }

        if (testUser) {
            await User.deleteOne({ _id: testUser._id });
        }

        await mongoose.disconnect();

        console.log("\nTemporary test data cleaned up.");
        console.log("MongoDB Disconnected.");
    }
};

runTests();
