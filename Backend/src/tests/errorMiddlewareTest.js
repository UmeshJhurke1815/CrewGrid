import assert from "assert";

import {
  errorHandler,
  notFoundHandler
} from "../middleware/errorMiddleware.js";

import { ApiError } from "../utils/ApiError.js";

let passed = 0;
let failed = 0;

const runErrorHandler = (error) => {
  let statusCode = null;
  let responseBody = null;

  const req = {};

  const res = {
    headersSent: false,

    status(code) {
      statusCode = code;
      return this;
    },

    json(body) {
      responseBody = body;
      return this;
    }
  };

  errorHandler(error, req, res, () => {});

  return { statusCode, responseBody };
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

console.log("\n========== ERROR MIDDLEWARE TESTS ==========");

test("ApiError returns its configured status and message", () => {
  const result = runErrorHandler(
    new ApiError(403, "Forbidden.", { code: "FORBIDDEN" })
  );

  assert.strictEqual(result.statusCode, 403);
  assert.strictEqual(result.responseBody.success, false);
  assert.strictEqual(result.responseBody.message, "Forbidden.");
  assert.strictEqual(result.responseBody.code, "FORBIDDEN");
});

test("Unknown errors return HTTP 500", () => {
  const result = runErrorHandler(new Error("Unexpected failure"));

  assert.strictEqual(result.statusCode, 500);
  assert.strictEqual(result.responseBody.success, false);
});

test("Mongo duplicate-key errors return HTTP 409", () => {
  const error = new Error("Duplicate key");
  error.code = 11000;

  const result = runErrorHandler(error);

  assert.strictEqual(result.statusCode, 409);
  assert.strictEqual(result.responseBody.code, "DUPLICATE_RESOURCE");
});

test("Malformed JSON errors return HTTP 400", () => {
  const error = new SyntaxError("Unexpected token");
  error.status = 400;
  error.body = "{";

  const result = runErrorHandler(error);

  assert.strictEqual(result.statusCode, 400);
  assert.strictEqual(result.responseBody.code, "INVALID_JSON");
});

test("Not-found middleware forwards a 404 ApiError", () => {
  let forwardedError;

  notFoundHandler(
    { method: "GET", originalUrl: "/api/missing" },
    {},
    (error) => {
      forwardedError = error;
    }
  );

  assert.strictEqual(forwardedError.statusCode, 404);
  assert.strictEqual(forwardedError.code, "ROUTE_NOT_FOUND");
});

console.log(`\nTotal Passed: ${passed}`);
console.log(`Total Failed: ${failed}`);

if (failed > 0) {
  process.exitCode = 1;
}