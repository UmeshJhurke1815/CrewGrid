
import mongoose from "mongoose";
import dotenv from "dotenv";
import { User, Roster } from "../models/index.js";

dotenv.config({ path: new URL("../../.env", import.meta.url) });

const runTest = async () => {
  let userId = null;
  let firstRosterId = null;
  let secondRosterId = null;

  try {
    console.log("\n========== ROSTER UNIQUE INDEX TEST ==========\n");

    await mongoose.connect(process.env.MONGODB_TEST_URI);
    console.log("MongoDB Connected Successfully!");

    await User.init();
    await Roster.init();

    console.log("Required indexes are ready.");

    const uniqueId = Date.now();

    // Step 1: Create a temporary Admin User
    const user = await User.create({
      name: "Roster Test Admin",
      email: `rosteradmin${uniqueId}@example.com`,
      passwordHash: "temporary-test-hash",
      role: "admin"
    });

    userId = user._id;

    console.log("✅ Temporary Admin User created.");

    // Step 2: Create the first Roster
    const firstRoster = await Roster.create({
      rosterName: "December 2098 Test Roster",
      month: 12,
      year: 2098,
      periodStart: new Date("2098-12-01T00:00:00.000Z"),
      periodEnd: new Date("2098-12-31T00:00:00.000Z"),
      generatedBy: userId,
      version: 1
    });

    firstRosterId = firstRoster._id;

    console.log("✅ First Roster created successfully.");

    // Step 3: Try creating a duplicate Roster
    try {
      const secondRoster = await Roster.create({
        rosterName: "Duplicate December 2098 Test Roster",
        month: 12,
        year: 2098,
        periodStart: new Date("2098-12-01T00:00:00.000Z"),
        periodEnd: new Date("2098-12-31T00:00:00.000Z"),
        generatedBy: userId,
        version: 1
      });

      secondRosterId = secondRoster._id;

      console.log("❌ FAILED: Duplicate Roster was accepted.");

    } catch (error) {
      if (error.code === 11000) {
        console.log(
          "✅ PASSED: MongoDB rejected the duplicate Month-Year-Version combination."
        );
      } else {
        throw error;
      }
    }

  } catch (error) {
    console.error("⚠️ TEST ERROR:", error.message);

  } finally {
    const rosterIds = [firstRosterId, secondRosterId].filter(Boolean);

    if (rosterIds.length > 0) {
      await Roster.deleteMany({ _id: { $in: rosterIds } });
    }

    if (userId) {
      await User.deleteOne({ _id: userId });
    }

    console.log("Temporary records cleaned up.");

    await mongoose.disconnect();
    console.log("MongoDB connection closed.");

    console.log("\n========== TEST COMPLETED ==========\n");
  }
};

runTest();
