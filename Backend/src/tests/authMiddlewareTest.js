
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import assert from "assert";

import { User } from "../models/index.js";
import { authenticateUser } from "../middleware/authMiddleware.js";

// Test counters
let passed = 0;
let failed = 0;

// Temporary test users
const testEmailPrefix = `authmiddleware${Date.now()}`;

let activeUser;
let inactiveUser;

// Run middleware with a fake Express request and response.
const runMiddleware = async (authorization) => {
  const req = {
    headers: {}
  };

  if (authorization !== undefined) {
    req.headers.authorization = authorization;
  }

  let statusCode = 200;
  let responseBody = null;
  let nextCalled = false;

  const res = {
    status(code) {
      statusCode = code;
      return this;
    },

    json(data) {
      responseBody = data;
      return this;
    }
  };

  await authenticateUser(req, res, () => {
    nextCalled = true;
  });

  return {
    statusCode,
    responseBody,
    nextCalled,
    req
  };
};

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

const createToken = (user) => {
  return jwt.sign(
    { role: user.role },
    process.env.JWT_SECRET,
    {
      subject: user._id.toString(),
      expiresIn: "1d"
    }
  );
};

const runTests = async () => {
  try {
    if (!process.env.MONGODB_TEST_URI) {
      throw new Error("MONGODB_TEST_URI is required for middleware integration tests.");
    }
    await mongoose.connect(process.env.MONGODB_TEST_URI);

    console.log("\n========== AUTH MIDDLEWARE TESTS ==========\n");
    console.log("MongoDB Connected Successfully!");

    // Create temporary test users.
    activeUser = await User.create({
      name: "Auth Middleware Active User",
      email: `${testEmailPrefix}_active@test.com`,
      passwordHash: "temporary-test-hash",
      role: "employee",
      isActive: true
    });

    inactiveUser = await User.create({
      name: "Auth Middleware Inactive User",
      email: `${testEmailPrefix}_inactive@test.com`,
      passwordHash: "temporary-test-hash",
      role: "employee",
      isActive: false
    });

    const validToken = createToken(activeUser);

    // 1. Missing authorization header
    await test("Missing authorization header rejected", async () => {
      const result = await runMiddleware();

      assert.strictEqual(result.statusCode, 401);
      assert.strictEqual(result.nextCalled, false);
    });

    // 2. Incorrect authorization format
    await test("Incorrect authorization format rejected", async () => {
      const result = await runMiddleware(`Basic ${validToken}`);

      assert.strictEqual(result.statusCode, 401);
      assert.strictEqual(result.nextCalled, false);
    });

    // 3. Missing token after Bearer
    await test("Empty Bearer token rejected", async () => {
      const result = await runMiddleware("Bearer");

      assert.strictEqual(result.statusCode, 401);
      assert.strictEqual(result.nextCalled, false);
    });

    // 4. Invalid JWT
    await test("Invalid JWT rejected", async () => {
      const result = await runMiddleware("Bearer invalid.token.value");

      assert.strictEqual(result.statusCode, 401);
      assert.strictEqual(result.nextCalled, false);
    });

    // 5. Expired JWT
    await test("Expired JWT rejected", async () => {
      const expiredToken = jwt.sign(
        { role: "employee" },
        process.env.JWT_SECRET,
        {
          subject: activeUser._id.toString(),
          expiresIn: "-1s"
        }
      );

      const result = await runMiddleware(`Bearer ${expiredToken}`);

      assert.strictEqual(result.statusCode, 401);
      assert.strictEqual(
        result.responseBody.message,
        "Authentication token has expired."
      );
    });

    // 6. Valid JWT
    await test("Valid JWT authenticates active user", async () => {
      const result = await runMiddleware(`Bearer ${validToken}`);

      assert.strictEqual(result.statusCode, 200);
      assert.strictEqual(result.nextCalled, true);

      assert.strictEqual(
        result.req.user._id.toString(),
        activeUser._id.toString()
      );

      assert.strictEqual(result.req.user.role, "employee");
      assert.strictEqual(result.req.user.email, activeUser.email);

      // Password hash must never be attached to req.user.
      assert.strictEqual(
        result.req.user.passwordHash,
        undefined
      );
    });

    // 7. Inactive user
    await test("Inactive user cannot authenticate", async () => {
      const inactiveToken = createToken(inactiveUser);

      const result = await runMiddleware(`Bearer ${inactiveToken}`);

      assert.strictEqual(result.statusCode, 403);
      assert.strictEqual(result.nextCalled, false);
    });

    // 8. User no longer exists
    await test("Deleted user cannot authenticate", async () => {
      const deletedUserId = new mongoose.Types.ObjectId();

      const deletedUserToken = jwt.sign(
        { role: "employee" },
        process.env.JWT_SECRET,
        {
          subject: deletedUserId.toString(),
          expiresIn: "1d"
        }
      );

      const result = await runMiddleware(
        `Bearer ${deletedUserToken}`
      );

      assert.strictEqual(result.statusCode, 401);
      assert.strictEqual(result.nextCalled, false);
    });

    // 9. Missing JWT secret
    await test("Missing JWT secret handled safely", async () => {
      const originalSecret = process.env.JWT_SECRET;

      try {
        delete process.env.JWT_SECRET;

        const result = await runMiddleware(`Bearer ${validToken}`);

        assert.strictEqual(result.statusCode, 500);
        assert.strictEqual(result.nextCalled, false);
      } finally {
        process.env.JWT_SECRET = originalSecret;
      }
    });

  } catch (error) {
    console.error("\nTest setup error:", error);
  } finally {
    // Remove temporary users.
    await User.deleteMany({
      email: {
        $in: [
          `${testEmailPrefix}_active@test.com`,
          `${testEmailPrefix}_inactive@test.com`
        ]
      }
    });

    console.log("\n========== TEST SUMMARY ==========");
    console.log(`Total Passed: ${passed}`);
    console.log(`Total Failed: ${failed}`);

    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }

    if (failed === 0) {
      console.log("\n🎉 ALL AUTH MIDDLEWARE TESTS PASSED!");
    } else {
      console.log("\n⚠️ SOME TESTS FAILED. Check the errors above.");
      process.exitCode = 1;
    }
  }
};

runTests();
