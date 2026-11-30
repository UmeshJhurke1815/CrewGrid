
import mongoose from "mongoose";
import dotenv from "dotenv";
dotenv.config({ path: new URL("../../.env", import.meta.url) });
import { User } from "../models/index.js";

const runTest = async () => {
  let firstUserId = null;
  let secondUserId = null;

  // Use a unique email for this test run
  const testEmail = `unique_test_${Date.now()}@example.com`;

  try {
    console.log("\n========== USER UNIQUE INDEX TEST ==========\n");

    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_TEST_URI);
    console.log("MongoDB Connected Successfully!");

    // Make sure the User indexes exist in MongoDB
    await User.init();
    console.log("User indexes are ready.");

    // Create first user
    const firstUser = await User.create({
      name: "First Test User",
      email: testEmail,
      passwordHash: "test_hash_123",
      role: "employee"
    });

    firstUserId = firstUser._id;

    console.log("✅ First user created successfully.");

    // Try creating another user with the same email
    try {
      const secondUser = await User.create({
        name: "Second Test User",
        email: testEmail,
        passwordHash: "test_hash_456",
        role: "admin"
      });

      secondUserId = secondUser._id;

      console.log("❌ FAILED: Duplicate email was accepted.");
    } catch (error) {
      if (error.code === 11000) {
        console.log("✅ PASSED: MongoDB rejected the duplicate email.");
      } else {
        throw error;
      }
    }

  } catch (error) {
    console.error("⚠️ TEST ERROR:", error.message);

  } finally {
    // Remove test records
    if (firstUserId || secondUserId) {
      await User.deleteMany({
        _id: { $in: [firstUserId, secondUserId].filter(Boolean) }
      });

      console.log("Temporary test records cleaned up.");
    }

    await mongoose.disconnect();
    console.log("MongoDB connection closed.");

    console.log("\n========== TEST COMPLETED ==========\n");
  }
};

runTest();
