
import assert from "assert";
import { authorizeRoles } from "../middleware/roleMiddleware.js";

let passed = 0;
let failed = 0;

// Run authorization middleware with a fake Express request.
const runMiddleware = (user, middleware) => {
  const req = { user };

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

  middleware(req, res, () => {
    nextCalled = true;
  });

  return {
    statusCode,
    responseBody,
    nextCalled
  };
};

// Test helper
const test = (testName, callback) => {
  try {
    callback();
    passed++;
    console.log(`✅ PASSED: ${testName}`);
  } catch (error) {
    failed++;
    console.log(`❌ FAILED: ${testName}`);
    console.log("Reason:", error.message);
  }
};

const runTests = () => {
  console.log("\n========== ROLE MIDDLEWARE TESTS ==========\n");

  const adminUser = {
    _id: "admin123",
    role: "admin"
  };

  const podLeadUser = {
    _id: "podlead123",
    role: "pod_lead"
  };

  const employeeUser = {
    _id: "employee123",
    role: "employee"
  };

  // 1. Admin access
  test("Admin can access Admin-only resource", () => {
    const middleware = authorizeRoles("admin");
    const result = runMiddleware(adminUser, middleware);

    assert.strictEqual(result.statusCode, 200);
    assert.strictEqual(result.nextCalled, true);
  });

  // 2. Pod Lead access
  test("Pod Lead can access Pod Lead-only resource", () => {
    const middleware = authorizeRoles("pod_lead");
    const result = runMiddleware(podLeadUser, middleware);

    assert.strictEqual(result.statusCode, 200);
    assert.strictEqual(result.nextCalled, true);
  });

  // 3. Employee access
  test("Employee can access Employee-only resource", () => {
    const middleware = authorizeRoles("employee");
    const result = runMiddleware(employeeUser, middleware);

    assert.strictEqual(result.statusCode, 200);
    assert.strictEqual(result.nextCalled, true);
  });

  // 4. Employee cannot access Admin-only resource
  test("Employee cannot access Admin-only resource", () => {
    const middleware = authorizeRoles("admin");
    const result = runMiddleware(employeeUser, middleware);

    assert.strictEqual(result.statusCode, 403);
    assert.strictEqual(result.nextCalled, false);
  });

  // 5. Pod Lead cannot access Admin-only resource
  test("Pod Lead cannot access Admin-only resource", () => {
    const middleware = authorizeRoles("admin");
    const result = runMiddleware(podLeadUser, middleware);

    assert.strictEqual(result.statusCode, 403);
    assert.strictEqual(result.nextCalled, false);
  });

  // 6. Admin and Pod Lead can share access
  test("Admin and Pod Lead can access shared resource", () => {
    const middleware = authorizeRoles("admin", "pod_lead");

    const adminResult = runMiddleware(adminUser, middleware);
    const podLeadResult = runMiddleware(podLeadUser, middleware);

    assert.strictEqual(adminResult.nextCalled, true);
    assert.strictEqual(podLeadResult.nextCalled, true);
  });

  // 7. Employee cannot access Admin and Pod Lead resource
  test("Employee cannot access Admin and Pod Lead resource", () => {
    const middleware = authorizeRoles("admin", "pod_lead");
    const result = runMiddleware(employeeUser, middleware);

    assert.strictEqual(result.statusCode, 403);
    assert.strictEqual(result.nextCalled, false);
  });

  // 8. Unauthenticated request
  test("Unauthenticated request is rejected", () => {
    const middleware = authorizeRoles("admin");
    const result = runMiddleware(undefined, middleware);

    assert.strictEqual(result.statusCode, 401);
    assert.strictEqual(result.nextCalled, false);
  });

  // 9. Invalid role configuration
  test("Invalid role configuration is rejected", () => {
    assert.throws(
      () => authorizeRoles("super_admin"),
      /Invalid or missing authorization roles/
    );
  });

  // 10. Empty role configuration
  test("Empty role configuration is rejected", () => {
    assert.throws(
      () => authorizeRoles(),
      /Invalid or missing authorization roles/
    );
  });

  console.log("\n========== TEST SUMMARY ==========");
  console.log(`Total Passed: ${passed}`);
  console.log(`Total Failed: ${failed}`);

  if (failed === 0) {
    console.log("\n🎉 ALL ROLE MIDDLEWARE TESTS PASSED!");
  } else {
    console.log("\n⚠️ SOME TESTS FAILED. Check the errors above.");
    process.exitCode = 1;
  }
};

runTests();
