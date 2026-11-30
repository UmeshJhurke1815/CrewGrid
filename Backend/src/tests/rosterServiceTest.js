
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

import mongoose from "mongoose";
import { Roster, User } from "../models/index.js";

import {
    createRoster,
    getAllRosters,
    getRosterById,
    getRostersByMonth,
    updateRoster,
    publishRoster,
    archiveRoster
} from "../services/rosterService.js";

const testId = Date.now();

let passed = 0;
let failed = 0;

let testUser = null;
let inactiveUser = null;

const createdRosterIds = [];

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

const createTestRoster = async (data = {}) => {
    const roster = await createRoster({
        rosterName: `Test Roster ${testId}`,
        month: 11,
        year: 2027,
        generatedBy: testUser._id,
        ...data
    });

    createdRosterIds.push(roster._id);

    return roster;
};

const runTests = async () => {
    try {
        if (!process.env.MONGODB_TEST_URI || process.env.MONGODB_TEST_URI === process.env.MONGODB_URI) {
            throw new Error("Roster service tests require a dedicated MONGODB_TEST_URI.");
        }

        await mongoose.connect(process.env.MONGODB_TEST_URI);

        console.log("MongoDB Connected Successfully!");

        await Roster.init();
        await User.init();

        console.log("\n========== ROSTER SERVICE TESTS ==========\n");

        // Create temporary Users
        testUser = await User.create({
            name: `Roster Test Admin ${testId}`,
            email: `roster_admin_${testId}@test.com`,
            passwordHash: "test_password_hash",
            role: "admin",
            isActive: true
        });

        inactiveUser = await User.create({
            name: `Inactive Roster Admin ${testId}`,
            email: `roster_inactive_${testId}@test.com`,
            passwordHash: "test_password_hash",
            role: "admin",
            isActive: false
        });

        console.log("Temporary test Users created.\n");

        // 1. Valid roster creation
        let firstRoster;

        await test("Valid monthly Roster created successfully", async () => {
            firstRoster = await createTestRoster();

            if (!firstRoster._id) {
                throw new Error("Roster was not created.");
            }
        });

        // 2. Roster name validation
        await test("Missing roster name rejected", async () => {
            await expectError(
                () => createRoster({
                    month: 11,
                    year: 2027,
                    generatedBy: testUser._id
                }),
                "Roster name is required."
            );
        });

        // 3. Empty roster name
        await test("Empty roster name rejected", async () => {
            await expectError(
                () => createRoster({
                    rosterName: "   ",
                    month: 11,
                    year: 2027,
                    generatedBy: testUser._id
                }),
                "Roster name is required."
            );
        });

        // 4. Invalid month
        await test("Invalid month rejected", async () => {
            await expectError(
                () => createRoster({
                    rosterName: "Invalid Month",
                    month: 13,
                    year: 2027,
                    generatedBy: testUser._id
                }),
                "Month must be between 1 and 12."
            );
        });

        // 5. Invalid year
        await test("Invalid year rejected", async () => {
            await expectError(
                () => createRoster({
                    rosterName: "Invalid Year",
                    month: 11,
                    year: 1999,
                    generatedBy: testUser._id
                }),
                "Invalid roster year."
            );
        });

        // 6. Non-existent generating User
        await test("Non-existent generating User rejected", async () => {
            await expectError(
                () => createRoster({
                    rosterName: "Invalid User Roster",
                    month: 11,
                    year: 2027,
                    generatedBy: new mongoose.Types.ObjectId()
                }),
                "does not exist"
            );
        });

        // 7. Inactive generating User
        await test("Inactive generating User rejected", async () => {
            await expectError(
                () => createRoster({
                    rosterName: "Inactive User Roster",
                    month: 11,
                    year: 2027,
                    generatedBy: inactiveUser._id
                }),
                "Inactive User"
            );
        });

        // 8. Full month period dates
        await test("Roster period dates cover the full month", async () => {
            const roster = firstRoster;

            const expectedStart = new Date(
                Date.UTC(2027, 10, 1)
            );

            const expectedEnd = new Date(
                Date.UTC(2027, 11, 0)
            );

            if (
                roster.periodStart.getTime() !== expectedStart.getTime()
            ) {
                throw new Error("Incorrect period start date.");
            }

            if (
                roster.periodEnd.getTime() !== expectedEnd.getTime()
            ) {
                throw new Error("Incorrect period end date.");
            }
        });

        // 9. Default draft status
        await test("New Roster has draft status and version 1", async () => {
            if (firstRoster.status !== "draft") {
                throw new Error("Default status is not draft.");
            }

            if (firstRoster.version !== 1) {
                throw new Error("First roster version should be 1.");
            }
        });

        // 10. Automatic version increment
        let secondRoster;

        await test("New Roster receives the next version number", async () => {
            secondRoster = await createTestRoster();

            if (secondRoster.version !== 2) {
                throw new Error(
                    `Expected version 2, received ${secondRoster.version}`
                );
            }
        });

        // 11. Different month starts at version 1
        await test("Different month starts a separate version sequence", async () => {
            const roster = await createTestRoster({
                rosterName: `December Test ${testId}`,
                month: 12
            });

            if (roster.version !== 1) {
                throw new Error("Different month should start at version 1.");
            }
        });

        // 12. Get by ID
        await test("Roster retrieved successfully by ID", async () => {
            const roster = await getRosterById(firstRoster._id);

            if (
                roster._id.toString() !== firstRoster._id.toString()
            ) {
                throw new Error("Incorrect roster returned.");
            }

            if (!roster.generatedBy.name) {
                throw new Error("Generating User was not populated.");
            }
        });

        // 13. Missing roster
        await test("Non-existent Roster retrieval rejected", async () => {
            await expectError(
                () => getRosterById(new mongoose.Types.ObjectId()),
                "not found"
            );
        });

        // 14. Get all rosters
        await test("All Rosters retrieved successfully", async () => {
            const rosters = await getAllRosters();

            const found = rosters.some(
                (roster) =>
                    roster._id.toString() === firstRoster._id.toString()
            );

            if (!found) {
                throw new Error("Created roster not found.");
            }
        });

        // 15. Get rosters by month
        await test("Rosters retrieved by month and year", async () => {
            const rosters = await getRostersByMonth(11, 2027);

            if (rosters.length < 2) {
                throw new Error("Expected at least two roster versions.");
            }

            if (rosters[0].version < rosters[1].version) {
                throw new Error("Rosters are not sorted by version.");
            }
        });

        // 16. Invalid month query
        await test("Invalid month query rejected", async () => {
            await expectError(
                () => getRostersByMonth(13, 2027),
                "Month must be between 1 and 12."
            );
        });

        // 17. Invalid year query
        await test("Invalid year query rejected", async () => {
            await expectError(
                () => getRostersByMonth(11, 1999),
                "Invalid roster year."
            );
        });

        // 18. Update roster name
        await test("Draft Roster updated successfully", async () => {
            const updated = await updateRoster(
                firstRoster._id,
                {
                    rosterName: `Updated Roster ${testId}`
                }
            );

            if (
                updated.rosterName !== `Updated Roster ${testId}`
            ) {
                throw new Error("Roster name was not updated.");
            }
        });

        // 19. Empty name update
        await test("Empty roster name update rejected", async () => {
            await expectError(
                () => updateRoster(
                    firstRoster._id,
                    { rosterName: "   " }
                ),
                "Roster name is required."
            );
        });

        // 20. Prevent system field changes
        await test("Changing roster month directly rejected", async () => {
            await expectError(
                () => updateRoster(
                    firstRoster._id,
                    { month: 12 }
                ),
                "cannot be updated"
            );
        });

        // 21. Missing roster update
        await test("Updating non-existent Roster rejected", async () => {
            await expectError(
                () => updateRoster(
                    new mongoose.Types.ObjectId(),
                    { rosterName: "Updated" }
                ),
                "not found"
            );
        });

        // 22. Publish roster
        await test("Draft Roster published successfully", async () => {
            const published = await publishRoster(secondRoster._id);

            if (published.status !== "published") {
                throw new Error("Roster was not published.");
            }

            if (!published.publishedAt) {
                throw new Error("Published date was not recorded.");
            }
        });

        // 23. Cannot update published roster
        await test("Published Roster cannot be updated", async () => {
            await expectError(
                () => updateRoster(
                    secondRoster._id,
                    { rosterName: "Changed Published Roster" }
                ),
                "Only draft rosters"
            );
        });

        // 24. Cannot publish published roster again
        await test("Already published Roster cannot be published again", async () => {
            await expectError(
                () => publishRoster(secondRoster._id),
                "Only draft rosters"
            );
        });

        // 25. Archive published roster
        await test("Published Roster archived successfully", async () => {
            const archived = await archiveRoster(secondRoster._id);

            if (archived.status !== "archived") {
                throw new Error("Roster was not archived.");
            }
        });

        // 26. Already archived
        await test("Already archived Roster cannot be archived again", async () => {
            await expectError(
                () => archiveRoster(secondRoster._id),
                "already archived"
            );
        });

        // 27. Archive missing roster
        await test("Archiving non-existent Roster rejected", async () => {
            await expectError(
                () => archiveRoster(new mongoose.Types.ObjectId()),
                "not found"
            );
        });

        // 28. Publish missing roster
        await test("Publishing non-existent Roster rejected", async () => {
            await expectError(
                () => publishRoster(new mongoose.Types.ObjectId()),
                "not found"
            );
        });

    } catch (error) {
        console.log("\nTEST SETUP ERROR:", error.message);

    } finally {
        console.log("\nCleaning temporary test records...");

        if (mongoose.connection.readyState !== 0) {
            if (createdRosterIds.length > 0) {
                await Roster.deleteMany({
                    _id: { $in: createdRosterIds }
                });
            }

            if (testUser?._id) {
                await User.deleteOne({ _id: testUser._id });
            }

            if (inactiveUser?._id) {
                await User.deleteOne({ _id: inactiveUser._id });
            }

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
