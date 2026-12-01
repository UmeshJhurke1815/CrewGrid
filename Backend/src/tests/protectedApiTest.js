
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

import mongoose from "mongoose";
import assert from "assert";

// Import Express application after loading environment variables.
const { default: app } = await import("../app.js");

const { Availability, Employee, User } = await import("../models/index.js");
const { hashPassword } = await import("../services/authService.js");

let passed = 0;
let failed = 0;

const emailPrefix = `protectedapi${Date.now()}`;
const testPassword = "TestPassword123";

let adminUser;
let podLeadUser;
let employeeUser;
let employeeProfile;

let adminToken;
let podLeadToken;
let employeeToken;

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

// Make HTTP request.
const apiRequest = async (endpoint, token) => {
  const headers = {};

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return await fetch(`${baseUrl}${endpoint}`, {
    method: "GET",
    headers
  });
};

// Login and obtain JWT.
const login = async (email) => {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      email,
      password: testPassword
    })
  });

  const data = await response.json();

  assert.strictEqual(response.status, 200);
  assert.ok(data.data.token);

  return data.data.token;
};

const runTests = async () => {
  try {
    if (!process.env.MONGODB_TEST_URI) {
      throw new Error("MONGODB_TEST_URI is required for API integration tests.");
    }
    await mongoose.connect(process.env.MONGODB_TEST_URI);

    console.log("\n========== PROTECTED API TESTS ==========\n");
    console.log("MongoDB Connected Successfully!");

    // Start temporary Express server.
    server = app.listen(0);

    await new Promise((resolve) => {
      server.once("listening", resolve);
    });

    baseUrl = `http://127.0.0.1:${server.address().port}`;

    console.log("Test server started.");

    // Create common password hash.
    const passwordHash = await hashPassword(testPassword);

    // Create Admin.
    adminUser = await User.create({
      name: "Protected API Admin",
      email: `${emailPrefix}_admin@test.com`,
      passwordHash,
      role: "admin",
      isActive: true
    });

    // Create Pod Lead.
    podLeadUser = await User.create({
      name: "Protected API Pod Lead",
      email: `${emailPrefix}_podlead@test.com`,
      passwordHash,
      role: "pod_lead",
      isActive: true
    });

    // Create Employee.
    employeeUser = await User.create({
      name: "Protected API Employee",
      email: `${emailPrefix}_employee@test.com`,
      passwordHash,
      role: "employee",
      isActive: true
    });
    employeeProfile = await Employee.create({
      employeeCode: `${emailPrefix}_employee`,
      fullName: "Protected API Employee",
      userId: employeeUser._id
    });
    await Availability.create({
      employeeId: employeeProfile._id,
      availabilityType: "leave",
      startDate: new Date("2026-01-10T00:00:00.000Z"),
      endDate: new Date("2026-01-11T00:00:00.000Z")
    });

    // Login all three users.
    adminToken = await login(adminUser.email);
    podLeadToken = await login(podLeadUser.email);
    employeeToken = await login(employeeUser.email);

    console.log("All three test users logged in successfully.\n");

    // 1. Unauthenticated access
    await test("Unauthenticated user cannot access /me", async () => {
      const response = await apiRequest("/api/users/me");

      assert.strictEqual(response.status, 401);
    });

    // 2. Invalid JWT
    await test("Invalid JWT cannot access protected API", async () => {
      const response = await apiRequest(
        "/api/users/me",
        "invalid.token.value"
      );

      assert.strictEqual(response.status, 401);
    });

    // 3. Employee can access own profile
    await test("Employee can access /me", async () => {
      const response = await apiRequest(
        "/api/users/me",
        employeeToken
      );

      const data = await response.json();

      assert.strictEqual(response.status, 200);
      assert.strictEqual(data.data.user.role, "employee");
      assert.strictEqual(data.data.user.email, employeeUser.email);
    });

    // 4. Pod Lead can access own profile
    await test("Pod Lead can access /me", async () => {
      const response = await apiRequest(
        "/api/users/me",
        podLeadToken
      );

      const data = await response.json();

      assert.strictEqual(response.status, 200);
      assert.strictEqual(data.data.user.role, "pod_lead");
    });

    // 5. Admin can access own profile
    await test("Admin can access /me", async () => {
      const response = await apiRequest(
        "/api/users/me",
        adminToken
      );

      const data = await response.json();

      assert.strictEqual(response.status, 200);
      assert.strictEqual(data.data.user.role, "admin");
    });

    // 6. Admin dashboard
    await test("Admin can access Admin dashboard", async () => {
      const response = await apiRequest(
        "/api/users/admin-dashboard",
        adminToken
      );

      assert.strictEqual(response.status, 200);
    });

    await test("Admin dashboard summary returns counts without full lists", async () => {
      const response = await apiRequest("/api/dashboard/summary", adminToken);
      const data = await response.json();

      assert.strictEqual(response.status, 200);
      assert.deepStrictEqual(Object.keys(data.data).sort(), ["assignments", "brands", "pods", "processes"]);
      assert.ok(Object.values(data.data).every(Number.isInteger));
    });

    await test("Employee dashboard summary returns only its overview data", async () => {
      const response = await apiRequest("/api/dashboard/summary", employeeToken);
      const data = await response.json();

      assert.strictEqual(response.status, 200);
      assert.strictEqual(data.data.nextEntry, null);
      assert.strictEqual(data.data.latestAvailability.status, "pending");
      assert.strictEqual(data.data.latestAvailability.employeeId, undefined);
    });

    await test("Pod Lead cannot access Admin or Employee dashboard summary", async () => {
      const response = await apiRequest("/api/dashboard/summary", podLeadToken);

      assert.strictEqual(response.status, 403);
    });

    // 7. Employee blocked from Admin dashboard
    await test("Employee cannot access Admin dashboard", async () => {
      const response = await apiRequest(
        "/api/users/admin-dashboard",
        employeeToken
      );

      assert.strictEqual(response.status, 403);
    });

    // 8. Pod Lead blocked from Admin dashboard
    await test("Pod Lead cannot access Admin dashboard", async () => {
      const response = await apiRequest(
        "/api/users/admin-dashboard",
        podLeadToken
      );

      assert.strictEqual(response.status, 403);
    });

    // 9. Pod Lead dashboard
    await test("Pod Lead can access Pod Lead dashboard", async () => {
      const response = await apiRequest(
        "/api/users/pod-lead-dashboard",
        podLeadToken
      );

      assert.strictEqual(response.status, 200);
    });

    // 10. Employee blocked from Pod Lead dashboard
    await test("Employee cannot access Pod Lead dashboard", async () => {
      const response = await apiRequest(
        "/api/users/pod-lead-dashboard",
        employeeToken
      );

      assert.strictEqual(response.status, 403);
    });

    // 11. Admin blocked from Pod Lead-only dashboard
    await test("Admin cannot access Pod Lead-only dashboard", async () => {
      const response = await apiRequest(
        "/api/users/pod-lead-dashboard",
        adminToken
      );

      assert.strictEqual(response.status, 403);
    });

  } catch (error) {
    console.error("\nTest setup error:", error);
    process.exitCode = 1;

  } finally {
    // Remove temporary users.
    await User.deleteMany({
      email: {
        $in: [
          `${emailPrefix}_admin@test.com`,
          `${emailPrefix}_podlead@test.com`,
          `${emailPrefix}_employee@test.com`
        ]
      }
    });
    if (employeeProfile) {
      await Availability.deleteMany({ employeeId: employeeProfile._id });
      await Employee.deleteOne({ _id: employeeProfile._id });
    }

    // Close temporary server.
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) reject(error);
          else resolve();
        });
      });
    }

    // Disconnect MongoDB.
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }

    console.log("\n========== TEST SUMMARY ==========");
    console.log(`Total Passed: ${passed}`);
    console.log(`Total Failed: ${failed}`);

    if (failed === 0) {
      console.log("\n🎉 ALL PROTECTED API TESTS PASSED!");
    } else {
      console.log("\n⚠️ SOME TESTS FAILED. Check the errors above.");
      process.exitCode = 1;
    }
  }
};

runTests();
