
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

import mongoose from "mongoose";
import assert from "assert";

import {
    Roster,
    User
} from "../models/index.js";

import {
    loadRosterGenerationData
} from "../services/roster/rosterGenerationService.js";

let passed = 0;
let failed = 0;

const testPrefix = `generationdata${Date.now()}`;

let testUser;
let testRoster;

// Test helper
const test = async (testName, callback) => {
    try {
        await callback();
        passed++;
        console.log(`✅ PASSED: ${testName}`);
    } catch (error) {
        failed++;
        console.log(`❌ FAILED: ${testName}`);
        console.log("Reason:", error.message);
    }
};

const runTests = async () => {
    try {
        if (!process.env.MONGODB_TEST_URI || process.env.MONGODB_TEST_URI === process.env.MONGODB_URI) {
            throw new Error("Roster generation data tests require a dedicated MONGODB_TEST_URI.");
        }

        await mongoose.connect(process.env.MONGODB_TEST_URI);

        console.log("\n========== ROSTER GENERATION DATA TESTS ==========\n");
        console.log("MongoDB Connected Successfully!");

        // Create temporary test User.
        testUser = await User.create({
            name: "Roster Generation Test Admin",
            email: `${testPrefix}@test.com`,
            passwordHash: "temporary-test-hash",
            role: "admin",
            isActive: true
        });

        // Create a temporary draft roster.
        testRoster = await Roster.create({
            rosterName: `${testPrefix} Roster`,
            month: 12,
            year: 2099,
            periodStart: new Date("2099-12-01T00:00:00.000Z"),
            periodEnd: new Date("2099-12-31T23:59:59.999Z"),
            status: "draft",
            generatedBy: testUser._id
        });

        // 1. Missing roster ID
        await test("Missing roster ID is rejected", async () => {
            await assert.rejects(
                () => loadRosterGenerationData(),
                /Roster ID is required/
            );
        });

        // 2. Non-existent roster
        await test("Non-existent roster is rejected", async () => {
            const missingId = new mongoose.Types.ObjectId();

            await assert.rejects(
                () => loadRosterGenerationData(missingId),
                /Roster not found/
            );
        });

        // 3. Valid draft roster
        await test("Valid draft roster loads successfully", async () => {
            const result = await loadRosterGenerationData(
                testRoster._id
            );

            assert.ok(result.roster);
            assert.strictEqual(
                result.roster._id.toString(),
                testRoster._id.toString()
            );
            assert.strictEqual(result.roster.status, "draft");
        });

        // 4. Returned data structure
        await test("All seven generation data categories are returned", async () => {
            const result = await loadRosterGenerationData(
                testRoster._id
            );

            assert.ok(result.roster);

            assert.ok(Array.isArray(result.employees));
            assert.ok(Array.isArray(result.assignments));
            assert.ok(Array.isArray(result.operatingRules));
            assert.ok(Array.isArray(result.availability));
            assert.ok(Array.isArray(result.brands));
            assert.ok(Array.isArray(result.publicHolidays));
        });

        // 5. Published roster rejected
        await test("Published roster cannot be used for generation", async () => {
            testRoster.status = "published";
            await testRoster.save();

            await assert.rejects(
                () => loadRosterGenerationData(testRoster._id),
                /Only draft rosters can be generated/
            );

            // Restore draft status for cleanup.
            testRoster.status = "draft";
            await testRoster.save();
        });

    } catch (error) {
        console.error("\nTest setup error:", error);
        process.exitCode = 1;

    } finally {
        // Clean temporary records.
        if (testRoster) {
            await Roster.deleteOne({ _id: testRoster._id });
        }

        if (testUser) {
            await User.deleteOne({ _id: testUser._id });
        }

        console.log("\n========== TEST SUMMARY ==========");
        console.log(`Total Passed: ${passed}`);
        console.log(`Total Failed: ${failed}`);

        if (mongoose.connection.readyState !== 0) {
            await mongoose.disconnect();
        }

        if (failed === 0) {
            console.log("\n🎉 ALL ROSTER GENERATION DATA TESTS PASSED!");
        } else {
            console.log("\n⚠️ SOME TESTS FAILED. Check the errors above.");
            process.exitCode = 1;
        }
    }
};

runTests();
