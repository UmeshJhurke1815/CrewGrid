import assert from "assert";

import {
  validateLoginBody,
  validateObjectIdParam
} from "../middleware/requestValidation.js";

let passed = 0;
let failed = 0;

const runMiddleware = (middleware, req) => {
  let forwardedError = null;
  let nextCalled = false;

  middleware(req, {}, (error) => {
    if (error) {
      forwardedError = error;
    } else {
      nextCalled = true;
    }
  });

  return { forwardedError, nextCalled };
};

const test = (name, callback) => {
  try {
    callback();
    passed++;
    console.log(`PASSED: ${name}`);
  } catch (error) {
    failed++;
    console.log(`FAILED: ${name}`);
    console.log(error.message);
  }
};

console.log("\n========== REQUEST VALIDATION TESTS ==========");

test("Valid login body is accepted", () => {
  const result = runMiddleware(validateLoginBody, {
    body: {
      email: "person@example.com",
      password: "password123"
    }
  });

  assert.strictEqual(result.nextCalled, true);
  assert.strictEqual(result.forwardedError, null);
});

test("Missing email is rejected", () => {
  const result = runMiddleware(validateLoginBody, {
    body: { password: "password123" }
  });

  assert.strictEqual(result.forwardedError.statusCode, 400);
});

test("Malformed email is rejected", () => {
  const result = runMiddleware(validateLoginBody, {
    body: {
      email: "not-an-email",
      password: "password123"
    }
  });

  assert.strictEqual(result.forwardedError.code, "INVALID_EMAIL");
});

test("Missing password is rejected", () => {
  const result = runMiddleware(validateLoginBody, {
    body: { email: "person@example.com" }
  });

  assert.strictEqual(result.forwardedError.code, "INVALID_PASSWORD");
});

test("Unexpected login fields are rejected", () => {
  const result = runMiddleware(validateLoginBody, {
    body: {
      email: "person@example.com",
      password: "password123",
      role: "admin"
    }
  });

  assert.strictEqual(result.forwardedError.code, "UNSUPPORTED_FIELDS");
});

test("Valid ObjectId route parameter is accepted", () => {
  const middleware = validateObjectIdParam("planId");

  const result = runMiddleware(middleware, {
    params: {
      planId: "507f1f77bcf86cd799439011"
    }
  });

  assert.strictEqual(result.nextCalled, true);
});

test("Invalid ObjectId route parameter is rejected", () => {
  const middleware = validateObjectIdParam("planId");

  const result = runMiddleware(middleware, {
    params: {
      planId: "not-a-valid-id"
    }
  });

  assert.strictEqual(
    result.forwardedError.code,
    "INVALID_RESOURCE_ID"
  );
});

console.log(`\nTotal Passed: ${passed}`);
console.log(`Total Failed: ${failed}`);

if (failed > 0) {
  process.exitCode = 1;
}