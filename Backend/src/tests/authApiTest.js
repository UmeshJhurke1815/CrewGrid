
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

import mongoose from "mongoose";
import assert from "assert";

// Load app after environment variables are configured.
const { default: app } = await import("../app.js");

const { User } = await import("../models/index.js");
const { hashPassword } = await import("../services/authService.js");

let passed = 0;
let failed = 0;

const testEmailPrefix = `authapi${Date.now()}`;

let activeUser;
let inactiveUser;
let server;
let baseUrl;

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

// Send login request to actual Express API.
const loginRequest = async (body) => {
  return await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });
};

const runTests = async () => {
  try {
    if (!process.env.MONGODB_TEST_URI) {
      throw new Error("MONGODB_TEST_URI is required for API integration tests.");
    }
    await mongoose.connect(process.env.MONGODB_TEST_URI);

    console.log("\n========== AUTH API INTEGRATION TESTS ==========\n");
    console.log("MongoDB Connected Successfully!");

    // Start Express on an available local port.
    server = app.listen(0);

    await new Promise((resolve) => {
      server.once("listening", resolve);
    });

    const port = server.address().port;
    baseUrl = `http://127.0.0.1:${port}`;

    console.log(`Test server running on port ${port}`);

    // Create temporary test users.
    const password = "TestPassword123";
    const passwordHash = await hashPassword(password);

    activeUser = await User.create({
      name: "Auth API Active User",
      email: `${testEmailPrefix}_active@test.com`,
      passwordHash,
      role: "admin",
      isActive: true
    });

    inactiveUser = await User.create({
      name: "Auth API Inactive User",
      email: `${testEmailPrefix}_inactive@test.com`,
      passwordHash,
      role: "employee",
      isActive: false
    });

    // 1. Successful login
    await test("Valid credentials return JWT and user details", async () => {
      const response = await loginRequest({
        email: activeUser.email,
        password
      });

      const data = await response.json();

      assert.strictEqual(response.status, 200);
      assert.strictEqual(data.success, true);
      assert.ok(data.data.token);
      assert.strictEqual(data.data.user.email, activeUser.email);
      assert.strictEqual(data.data.user.role, "admin");
      assert.strictEqual(data.data.user.passwordHash, undefined);
    });

    // 2. Missing email
    await test("Missing email is rejected", async () => {
      const response = await loginRequest({
        password
      });

      const data = await response.json();

      assert.strictEqual(response.status, 400);
      assert.strictEqual(data.success, false);
    });

    // 3. Missing password
    await test("Missing password is rejected", async () => {
      const response = await loginRequest({
        email: activeUser.email
      });

      const data = await response.json();

      assert.strictEqual(response.status, 400);
      assert.strictEqual(data.success, false);
    });

    // 4. Incorrect password
    await test("Incorrect password is rejected", async () => {
      const response = await loginRequest({
        email: activeUser.email,
        password: "WrongPassword123"
      });

      const data = await response.json();

      assert.strictEqual(response.status, 401);
      assert.strictEqual(data.success, false);
      assert.strictEqual(
        data.message,
        "Invalid email or password."
      );
    });

    // 5. Non-existent email
    await test("Non-existent email is rejected", async () => {
      const response = await loginRequest({
        email: "unknown@test.com",
        password
      });

      assert.strictEqual(response.status, 401);
    });

    // 6. Inactive user
    await test("Inactive user cannot log in", async () => {
      const response = await loginRequest({
        email: inactiveUser.email,
        password
      });

      const data = await response.json();

      assert.strictEqual(response.status, 403);
      assert.strictEqual(data.success, false);
      assert.strictEqual(
        data.message,
        "User account is inactive."
      );
    });

    // 7. Email normalization
    await test("Login accepts uppercase email", async () => {
      const response = await loginRequest({
        email: activeUser.email.toUpperCase(),
        password
      });

      const data = await response.json();

      assert.strictEqual(response.status, 200);
      assert.ok(data.data.token);
    });

    // 8. Login updates lastLoginAt
    await test("Successful login updates lastLoginAt", async () => {
      const updatedUser = await User.findById(activeUser._id);

      assert.ok(updatedUser.lastLoginAt);
      assert.ok(updatedUser.lastLoginAt instanceof Date);
    });

  } catch (error) {
    console.error("\nTest setup error:", error);
    process.exitCode = 1;

  } finally {
    // Remove temporary test users.
    await User.deleteMany({
      email: {
        $in: [
          `${testEmailPrefix}_active@test.com`,
          `${testEmailPrefix}_inactive@test.com`
        ]
      }
    });

    // Stop Express test server.
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) reject(error);
          else resolve();
        });
      });
    }

    // Close MongoDB connection.
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }

    console.log("\n========== TEST SUMMARY ==========");
    console.log(`Total Passed: ${passed}`);
    console.log(`Total Failed: ${failed}`);

    if (failed === 0) {
      console.log("\n🎉 ALL AUTH API TESTS PASSED!");
    } else {
      console.log("\n⚠️ SOME TESTS FAILED. Check the errors above.");
      process.exitCode = 1;
    }
  }
};

runTests();
