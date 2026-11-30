
import dotenv from "dotenv";
import path from "path";
import mongoose from "mongoose";
import { fileURLToPath } from "url";

import connectDB from "../config/db.js";
import { User } from "../models/index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({
  path: path.resolve(__dirname, "../../.env")
});

// Unique email so it doesn't conflict with existing users
const testEmail = `crud-test-${Date.now()}@example.com`;

const testCRUD = async () => {
  try {
    await connectDB(true);

    // 1. CREATE
    const newUser = await User.create({
      name: "CRUD Test User",
      email: testEmail,
      passwordHash: "test-only-dummy-hash",
      role: "employee"
    });

    console.log("✅ CREATE: User created successfully");
    console.log("User ID:", newUser._id);

    // 2. READ
    const foundUser = await User.findOne({
      email: testEmail
    });

    if (!foundUser) {
      throw new Error("User could not be found");
    }

    console.log("✅ READ: User retrieved successfully");
    console.log("User Name:", foundUser.name);

    // 3. UPDATE
    const updatedUser = await User.findOneAndUpdate(
      { email: testEmail },
      { name: "Updated CRUD Test User" },
      { returnDocument: "after", runValidators: true }
    );

    if (!updatedUser) {
      throw new Error("User could not be updated");
    }

    console.log("✅ UPDATE: User updated successfully");
    console.log("Updated Name:", updatedUser.name);

    // 4. DELETE
    const deletedUser = await User.findOneAndDelete({
      email: testEmail
    });

    if (!deletedUser) {
      throw new Error("User could not be deleted");
    }

    console.log("✅ DELETE: User deleted successfully");

    console.log("\n========== CRUD TEST PASSED ==========");

  } catch (error) {
    console.error("❌ CRUD TEST FAILED:", error.message);
    process.exitCode = 1;

  } finally {
    // Clean up the temporary test user if it still exists
    if (mongoose.connection.readyState === 1) {
      await User.deleteOne({ email: testEmail });
      await mongoose.disconnect();
      console.log("MongoDB connection closed.");
    }
  }
};

testCRUD();
