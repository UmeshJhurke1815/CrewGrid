
import dotenv from "dotenv";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";

dotenv.config({ path: new URL("../../.env", import.meta.url) });

import { User } from "../models/index.js";

import {
  hashPassword,
  verifyPassword,
  generateToken,
  loginUser
} from "../services/authService.js";

const timestamp = Date.now();

let testUser;
let passed = 0;
let failed = 0;

const test = async (description, callback) => {
  try {
    await callback();
    passed++;
    console.log(`✅ PASSED: ${description}`);
  } catch (error) {
    failed++;
    console.error(`❌ FAILED: ${description}`);
    console.error("   Reason:", error.message);
  }
};

const expectError = async (callback, expectedMessage) => {
  let errorReceived = false;

  try {
    await callback();
  } catch (error) {
    errorReceived = true;

    if (
      expectedMessage &&
      !error.message.includes(expectedMessage)
    ) {
      throw new Error(
        `Expected "${expectedMessage}", received "${error.message}"`
      );
    }
  }

  if (!errorReceived) {
    throw new Error("Expected an error, but no error was thrown.");
  }
};

const runTests = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_TEST_URI);

    console.log("MongoDB Connected Successfully!");
    console.log("\n========== AUTH SERVICE TESTS ==========\n");

    // ----------------------------------------
    // PASSWORD HASHING TESTS
    // ----------------------------------------

    let passwordHash;

    await test("Valid password hashed successfully", async () => {
      passwordHash = await hashPassword("TestPassword123");

      if (!passwordHash || passwordHash === "TestPassword123") {
        throw new Error("Password was not securely hashed.");
      }
    });

    await test("Password hash is different from plain password", async () => {
      if (passwordHash.includes("TestPassword123")) {
        throw new Error("Plain password found in hash.");
      }
    });

    await test("Password hash uses bcrypt", async () => {
      if (!passwordHash.startsWith("$2")) {
        throw new Error("Hash does not appear to be a bcrypt hash.");
      }
    });

    await test("Password shorter than 8 bytes rejected", async () => {
      await expectError(
        () => hashPassword("short"),
        "at least 8 bytes"
      );
    });

    await test("Password longer than 72 bytes rejected", async () => {
      const longPassword = "A".repeat(73);

      await expectError(
        () => hashPassword(longPassword),
        "cannot exceed 72 bytes"
      );
    });

    await test("Non-string password rejected during hashing", async () => {
      await expectError(
        () => hashPassword(12345678),
        "must be a string"
      );
    });

    // ----------------------------------------
    // PASSWORD VERIFICATION TESTS
    // ----------------------------------------

    await test("Correct password verified successfully", async () => {
      const result = await verifyPassword(
        "TestPassword123",
        passwordHash
      );

      if (result !== true) {
        throw new Error("Correct password was not verified.");
      }
    });

    await test("Incorrect password rejected", async () => {
      const result = await verifyPassword(
        "WrongPassword123",
        passwordHash
      );

      if (result !== false) {
        throw new Error("Incorrect password was accepted.");
      }
    });

    await test("Missing password returns false", async () => {
      const result = await verifyPassword(null, passwordHash);

      if (result !== false) {
        throw new Error("Missing password was not rejected.");
      }
    });

    await test("Missing password hash returns false", async () => {
      const result = await verifyPassword(
        "TestPassword123",
        null
      );

      if (result !== false) {
        throw new Error("Missing hash was not rejected.");
      }
    });

    // ----------------------------------------
    // JWT TOKEN TESTS
    // ----------------------------------------

    await test("JWT token generated successfully", async () => {
      testUser = {
        _id: new mongoose.Types.ObjectId(),
        role: "admin"
      };

      const token = generateToken(testUser);

      if (typeof token !== "string" || token.length === 0) {
        throw new Error("JWT token was not generated.");
      }
    });

    await test("JWT token contains correct user ID and role", async () => {
      const token = generateToken(testUser);

      const decoded = jwt.verify(
        token,
        process.env.JWT_SECRET
      );

      if (decoded.sub !== testUser._id.toString()) {
        throw new Error("Incorrect user ID in token.");
      }

      if (decoded.role !== "admin") {
        throw new Error("Incorrect role in token.");
      }
    });

    await test("JWT token has an expiration", async () => {
      const token = generateToken(testUser);

      const decoded = jwt.verify(
        token,
        process.env.JWT_SECRET
      );

      if (!decoded.exp) {
        throw new Error("Token expiration is missing.");
      }
    });

    await test("Token generation without User rejected", async () => {
      await expectError(
        () => generateToken(null),
        "Valid User is required"
      );
    });

    await test("Token generation without User ID rejected", async () => {
      await expectError(
        () => generateToken({ role: "admin" }),
        "Valid User is required"
      );
    });

    await test("Missing JWT secret rejected", async () => {
      const originalSecret = process.env.JWT_SECRET;

      try {
        delete process.env.JWT_SECRET;

        await expectError(
          () => generateToken(testUser),
          "JWT_SECRET is missing"
        );
      } finally {
        if (originalSecret !== undefined) {
          process.env.JWT_SECRET = originalSecret;
        }
      }
    });

    // ----------------------------------------
    // LOGIN TEST DATA
    // ----------------------------------------

    const loginPassword = "LoginPassword123";
    const loginPasswordHash = await hashPassword(loginPassword);

    testUser = await User.create({
      name: "Authentication Test User",
      email: `auth_test_${timestamp}@test.com`,
      passwordHash: loginPasswordHash,
      role: "admin",
      isActive: true
    });

    console.log("\nTemporary login user created.\n");

    // ----------------------------------------
    // LOGIN VALIDATION TESTS
    // ----------------------------------------

    await test("Missing email rejected", async () => {
      await expectError(
        () => loginUser("", loginPassword),
        "Email is required."
      );
    });

    await test("Missing password rejected", async () => {
      await expectError(
        () => loginUser(testUser.email, ""),
        "Password is required."
      );
    });

    await test("Non-existent email rejected", async () => {
      await expectError(
        () => loginUser(
          "unknown_user@test.com",
          loginPassword
        ),
        "Invalid email or password."
      );
    });

    await test("Incorrect login password rejected", async () => {
      await expectError(
        () => loginUser(
          testUser.email,
          "WrongPassword123"
        ),
        "Invalid email or password."
      );
    });

    await test("Inactive User cannot log in", async () => {
      const inactiveHash = await hashPassword("InactivePass123");

      const inactiveTestUser = await User.create({
        name: "Inactive Authentication User",
        email: `inactive_auth_${timestamp}@test.com`,
        passwordHash: inactiveHash,
        role: "employee",
        isActive: false
      });

      await expectError(
        () => loginUser(
          inactiveTestUser.email,
          "InactivePass123"
        ),
        "User account is inactive."
      );

      await User.deleteOne({ _id: inactiveTestUser._id });
    });

    // ----------------------------------------
    // SUCCESSFUL LOGIN TESTS
    // ----------------------------------------

    await test("User logged in successfully", async () => {
      const result = await loginUser(
        testUser.email,
        loginPassword
      );

      if (!result.token || !result.user) {
        throw new Error("Login response is incomplete.");
      }
    });

    await test("Successful login returns valid JWT", async () => {
      const result = await loginUser(
        testUser.email,
        loginPassword
      );

      const decoded = jwt.verify(
        result.token,
        process.env.JWT_SECRET
      );

      if (decoded.sub !== testUser._id.toString()) {
        throw new Error("Login token has incorrect user ID.");
      }
    });

    await test("Successful login returns correct User details", async () => {
      const result = await loginUser(
        testUser.email,
        loginPassword
      );

      if (result.user.email !== testUser.email) {
        throw new Error("Incorrect user email returned.");
      }

      if (result.user.role !== "admin") {
        throw new Error("Incorrect user role returned.");
      }
    });

    await test("Password hash is not returned to client", async () => {
      const result = await loginUser(
        testUser.email,
        loginPassword
      );

      if ("passwordHash" in result.user) {
        throw new Error("Password hash was exposed.");
      }
    });

    await test("Last login time updated successfully", async () => {
      const result = await loginUser(
        testUser.email,
        loginPassword
      );

      const updatedUser = await User.findById(testUser._id);

      if (!updatedUser.lastLoginAt) {
        throw new Error("Last login time was not saved.");
      }

      if (
        updatedUser.lastLoginAt.getTime() >
        Date.now()
      ) {
        throw new Error("Last login time is invalid.");
      }

      if (!result.user.lastLoginAt) {
        throw new Error("Last login time missing from response.");
      }
    });

  } catch (error) {
    console.error("\nTEST SETUP ERROR:", error.message);
  } finally {
    try {
      if (mongoose.connection.readyState !== 0) {
        if (testUser?._id) {
          await User.deleteOne({ _id: testUser._id });
        }

        console.log("\nTemporary test records cleaned up.");

        await mongoose.disconnect();
        console.log("MongoDB connection closed.");
      }
    } catch (cleanupError) {
      console.error("Cleanup error:", cleanupError.message);
    }

    console.log("\n========== TEST SUMMARY ==========");
    console.log(`Passed: ${passed}`);
    console.log(`Failed: ${failed}`);
    console.log(`Total: ${passed + failed}`);
    console.log("==================================");
  }
};

runTests();
