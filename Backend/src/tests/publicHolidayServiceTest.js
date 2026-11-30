
import dotenv from "dotenv";
dotenv.config({ path: new URL("../../.env", import.meta.url) });

import mongoose from "mongoose";
import { PublicHoliday } from "../models/index.js";

import {
    createPublicHoliday,
    getAllPublicHolidays,
    getPublicHolidayById,
    getHolidaysByCountry,
    getHolidaysByDateRange,
    updatePublicHoliday,
    deactivatePublicHoliday,
    activatePublicHoliday
} from "../services/publicHolidayService.js";

const testId = Date.now();

const createdHolidayIds = [];

let passed = 0;
let failed = 0;

const test = async (name, callback) => {
    try {
        await callback();
        console.log(`✅ PASSED: ${name}`);
        passed++;
    } catch (error) {
        console.log(`❌ FAILED: ${name}`);
        console.log("Reason:", error.message);
        failed++;
    }
};

const expectError = async (callback, expectedMessage) => {
    let errorOccurred = false;

    try {
        await callback();
    } catch (error) {
        errorOccurred = true;

        if (
            expectedMessage &&
            !error.message.includes(expectedMessage)
        ) {
            throw new Error(
                `Expected "${expectedMessage}", received "${error.message}"`
            );
        }
    }

    if (!errorOccurred) {
        throw new Error("Expected an error, but no error occurred.");
    }
};

const runTests = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_TEST_URI);
        console.log("MongoDB Connected Successfully!");

        await PublicHoliday.init();

        console.log("\n========== PUBLIC HOLIDAY SERVICE TESTS ==========\n");

        // Create temporary test holidays
        const baseDate = new Date("2027-01-01T00:00:00.000Z");

        const createTestHoliday = async (data) => {
            const holiday = await createPublicHoliday(data);
            createdHolidayIds.push(holiday._id);
            return holiday;
        };

        const firstHoliday = await createTestHoliday({
            holidayName: `Test Republic Day ${testId}`,
            holidayDate: baseDate,
            country: "IN",
            region: null,
            description: "Test country-wide holiday"
        });

        const regionalHoliday = await createTestHoliday({
            holidayName: `Test Maharashtra Day ${testId}`,
            holidayDate: new Date("2027-05-01T00:00:00.000Z"),
            country: "IN",
            region: "MAHARASHTRA",
            description: "Test regional holiday"
        });

        const karnatakaHoliday = await createTestHoliday({
            holidayName: `Test Karnataka Day ${testId}`,
            holidayDate: new Date("2027-11-01T00:00:00.000Z"),
            country: "IN",
            region: "KARNATAKA",
            description: "Test Karnataka holiday"
        });

        console.log("Temporary test holidays created.\n");

        // 1. Valid holiday creation
        await test("Valid Public Holiday created successfully", async () => {
            if (!firstHoliday._id) {
                throw new Error("Holiday was not created.");
            }
        });

        // 2. Missing holiday name
        await test("Missing holiday name rejected", async () => {
            await expectError(
                () => createPublicHoliday({
                    holidayDate: new Date("2027-02-01"),
                    country: "IN"
                }),
                "Holiday name is required."
            );
        });

        // 3. Missing country
        await test("Missing country rejected", async () => {
            await expectError(
                () => createPublicHoliday({
                    holidayName: "Test Holiday",
                    holidayDate: new Date("2027-02-02")
                }),
                "Country is required."
            );
        });

        // 4. Invalid date
        await test("Invalid holiday date rejected", async () => {
            await expectError(
                () => createPublicHoliday({
                    holidayName: "Invalid Date Holiday",
                    holidayDate: "invalid-date",
                    country: "IN"
                }),
                "Invalid holiday date."
            );
        });

        // 5. Duplicate holiday
        await test("Duplicate holiday rejected", async () => {
            await expectError(
                () => createPublicHoliday({
                    holidayName: "Duplicate Republic Day",
                    holidayDate: baseDate,
                    country: "IN",
                    region: null
                }),
                "already exists"
            );
        });

        // 6. Country normalization
        await test("Country code normalized to uppercase", async () => {
            const holiday = await createTestHoliday({
                holidayName: `Country Case Test ${testId}`,
                holidayDate: new Date("2027-02-10"),
                country: "in"
            });

            if (holiday.country !== "IN") {
                throw new Error("Country was not normalized.");
            }
        });

        // 7. Region normalization
        await test("Region normalized to uppercase", async () => {
            const holiday = await createTestHoliday({
                holidayName: `Region Case Test ${testId}`,
                holidayDate: new Date("2027-02-11"),
                country: "IN",
                region: "maharashtra"
            });

            if (holiday.region !== "MAHARASHTRA") {
                throw new Error("Region was not normalized.");
            }
        });

        // 8. Get by ID
        await test("Public Holiday retrieved by ID", async () => {
            const holiday = await getPublicHolidayById(firstHoliday._id);

            if (holiday._id.toString() !== firstHoliday._id.toString()) {
                throw new Error("Incorrect holiday returned.");
            }
        });

        // 9. Missing ID
        await test("Non-existent Public Holiday rejected", async () => {
            await expectError(
                () => getPublicHolidayById(
                    new mongoose.Types.ObjectId()
                ),
                "not found"
            );
        });

        // 10. Get all
        await test("All Public Holidays retrieved successfully", async () => {
            const holidays = await getAllPublicHolidays();

            const found = holidays.some(
                (holiday) =>
                    holiday._id.toString() === firstHoliday._id.toString()
            );

            if (!found) {
                throw new Error("Created holiday not found in results.");
            }
        });

        // 11. Get by country
        await test("Holidays retrieved by country", async () => {
            const holidays = await getHolidaysByCountry("IN");

            if (
                !holidays.some(
                    (holiday) =>
                        holiday._id.toString() === firstHoliday._id.toString()
                )
            ) {
                throw new Error("Country holiday not found.");
            }
        });

        // 12. Invalid country query
        await test("Empty country query rejected", async () => {
            await expectError(
                () => getHolidaysByCountry(""),
                "Country is required."
            );
        });

        // 13. Date range with matching region
        await test("Date range returns country and matching regional holidays", async () => {
            const holidays = await getHolidaysByDateRange(
                "2027-01-01",
                "2027-12-31",
                "IN",
                "MAHARASHTRA"
            );

            const ids = holidays.map(
                (holiday) => holiday._id.toString()
            );

            if (!ids.includes(firstHoliday._id.toString())) {
                throw new Error("Country-wide holiday was not included.");
            }

            if (!ids.includes(regionalHoliday._id.toString())) {
                throw new Error("Matching regional holiday was not included.");
            }

            if (ids.includes(karnatakaHoliday._id.toString())) {
                throw new Error("Unrelated regional holiday was included.");
            }
        });

        // 14. Country-wide only query
        await test("Date range without region returns country-wide holidays only", async () => {
            const holidays = await getHolidaysByDateRange(
                "2027-01-01",
                "2027-12-31",
                "IN"
            );

            const ids = holidays.map(
                (holiday) => holiday._id.toString()
            );

            if (!ids.includes(firstHoliday._id.toString())) {
                throw new Error("Country-wide holiday was not included.");
            }

            if (ids.includes(regionalHoliday._id.toString())) {
                throw new Error("Regional holiday should not be included.");
            }
        });

        // 15. Invalid date range
        await test("Invalid date range rejected", async () => {
            await expectError(
                () => getHolidaysByDateRange(
                    "invalid",
                    "2027-12-31",
                    "IN"
                ),
                "Invalid holiday date range."
            );
        });

        // 16. End before start
        await test("End date before start rejected", async () => {
            await expectError(
                () => getHolidaysByDateRange(
                    "2027-12-31",
                    "2027-01-01",
                    "IN"
                ),
                "End date cannot be before start date."
            );
        });

        // 17. Update holiday name
        await test("Public Holiday updated successfully", async () => {
            const updated = await updatePublicHoliday(
                firstHoliday._id,
                {
                    holidayName: `Updated Republic Day ${testId}`
                }
            );

            if (
                updated.holidayName !==
                `Updated Republic Day ${testId}`
            ) {
                throw new Error("Holiday name was not updated.");
            }
        });

        // 18. Update duplicate
        await test("Duplicate holiday update rejected", async () => {
            await expectError(
                () => updatePublicHoliday(
                    regionalHoliday._id,
                    {
                        holidayDate: firstHoliday.holidayDate,
                        region: null
                    }
                ),
                "already exists"
            );
        });

        // 19. Invalid name update
        await test("Empty holiday name update rejected", async () => {
            await expectError(
                () => updatePublicHoliday(
                    firstHoliday._id,
                    { holidayName: "   " }
                ),
                "Holiday name is required."
            );
        });

        // 20. Invalid date update
        await test("Invalid holiday date update rejected", async () => {
            await expectError(
                () => updatePublicHoliday(
                    firstHoliday._id,
                    { holidayDate: "invalid-date" }
                ),
                "Invalid holiday date."
            );
        });

        // 21. Update missing holiday
        await test("Updating non-existent holiday rejected", async () => {
            await expectError(
                () => updatePublicHoliday(
                    new mongoose.Types.ObjectId(),
                    { holidayName: "Updated" }
                ),
                "not found"
            );
        });

        // 22. Deactivate
        await test("Public Holiday deactivated successfully", async () => {
            const updated = await deactivatePublicHoliday(
                firstHoliday._id
            );

            if (updated.isActive !== false) {
                throw new Error("Holiday was not deactivated.");
            }
        });

        // 23. Deactivated holiday excluded from country query
        await test("Deactivated holiday excluded from country results", async () => {
            const holidays = await getHolidaysByCountry("IN");

            const found = holidays.some(
                (holiday) =>
                    holiday._id.toString() === firstHoliday._id.toString()
            );

            if (found) {
                throw new Error("Deactivated holiday was returned.");
            }
        });

        // 24. Activate
        await test("Public Holiday activated successfully", async () => {
            const updated = await activatePublicHoliday(
                firstHoliday._id
            );

            if (updated.isActive !== true) {
                throw new Error("Holiday was not activated.");
            }
        });

        // 25. Activated holiday included again
        await test("Activated holiday included in country results", async () => {
            const holidays = await getHolidaysByCountry("IN");

            const found = holidays.some(
                (holiday) =>
                    holiday._id.toString() === firstHoliday._id.toString()
            );

            if (!found) {
                throw new Error("Activated holiday was not returned.");
            }
        });

        // 26. Deactivate missing holiday
        await test("Deactivating non-existent holiday rejected", async () => {
            await expectError(
                () => deactivatePublicHoliday(
                    new mongoose.Types.ObjectId()
                ),
                "not found"
            );
        });

        // 27. Activate missing holiday
        await test("Activating non-existent holiday rejected", async () => {
            await expectError(
                () => activatePublicHoliday(
                    new mongoose.Types.ObjectId()
                ),
                "not found"
            );
        });

    } catch (error) {
        console.log("\nTEST SETUP ERROR:", error.message);

    } finally {
        console.log("\nCleaning temporary test records...");

        if (mongoose.connection.readyState !== 0) {
            await PublicHoliday.deleteMany({
                _id: { $in: createdHolidayIds }
            });

            console.log("Temporary test records cleaned up.");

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
