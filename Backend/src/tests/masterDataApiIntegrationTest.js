import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import assert from "node:assert/strict";
import mongoose from "mongoose";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

if (!process.env.MONGODB_TEST_URI) {
  throw new Error("MONGODB_TEST_URI is required for Stage 5.2 API tests.");
}
if (process.env.MONGODB_TEST_URI === process.env.MONGODB_URI) {
  throw new Error("MONGODB_TEST_URI must be different from MONGODB_URI.");
}
if (!process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET is required for Stage 5.2 API tests.");
}

const { default: app } = await import("../app.js");
const { User, Employee, Pod, Brand, Process, Assignment } = await import("../models/index.js");
const { hashPassword } = await import("../services/authService.js");

const tag = `stage52_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
const password = "Stage52Password!123";
let passed = 0;
let failed = 0;
let server;
let baseUrl;
let adminToken;
let leadToken;

const test = async (name, callback) => {
  try {
    await callback();
    passed += 1;
    console.log(`PASS ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`FAIL ${name}: ${error.message}`);
  }
};

const request = async (method, endpoint, { token, body, rawBody } = {}) => {
  const headers = {};
  if (token) headers.Authorization = token.startsWith("Bearer ") ? token : `Bearer ${token}`;
  if (body !== undefined || rawBody !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(`${baseUrl}${endpoint}`, {
    method,
    headers,
    body: rawBody ?? (body === undefined ? undefined : JSON.stringify(body))
  });
  const data = await response.json();
  return { response, data };
};

const expectStatus = async (method, endpoint, options, status) => {
  const result = await request(method, endpoint, options);
  assert.equal(result.response.status, status, JSON.stringify(result.data));
  assert.equal(typeof result.data.success, "boolean");
  return result.data;
};

const login = async (email) => {
  const data = await expectStatus("POST", "/api/auth/login", { body: { email, password } }, 200);
  assert.equal(data.success, true);
  return data.data.token;
};

const cleanup = async () => {
  if (mongoose.connection.readyState !== 1) return;
  const employeeIds = await Employee.find({
    employeeCode: new RegExp(`^${tag}`, "i")
  }).distinct("_id");
  const brandIds = await Brand.find({
    brandCode: new RegExp(`^${tag}`, "i")
  }).distinct("_id");
  const processIds = await Process.find({
    processCode: new RegExp(`^${tag}`, "i")
  }).distinct("_id");
  await Assignment.deleteMany({
    $or: [
      { employeeId: { $in: employeeIds } },
      { brandId: { $in: brandIds } },
      { processId: { $in: processIds } }
    ]
  });
  await Employee.deleteMany({ employeeCode: new RegExp(`^${tag}`, "i") });
  await Pod.deleteMany({ podCode: new RegExp(`^${tag}`, "i") });
  await Brand.deleteMany({ brandCode: new RegExp(`^${tag}`, "i") });
  await Process.deleteMany({ processCode: new RegExp(`^${tag}`, "i") });
  await User.deleteMany({ email: new RegExp(`^${tag}`, "i") });
};

try {
  await mongoose.connect(process.env.MONGODB_TEST_URI);
  await cleanup();
  server = await new Promise((resolve, reject) => {
    const httpServer = app.listen(0, () => resolve(httpServer));
    httpServer.once("error", reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  const passwordHash = await hashPassword(password);
  const admin = await User.create({ name: "Stage 5.2 Admin", email: `${tag}_admin@example.test`, passwordHash, role: "admin" });
  const podLeadUser = await User.create({ name: "Stage 5.2 Lead", email: `${tag}_lead@example.test`, passwordHash, role: "pod_lead" });
  const employeeUser = await User.create({ name: "Stage 5.2 Employee", email: `${tag}_employee@example.test`, passwordHash, role: "employee" });
  const employeeProfileUser = await User.create({ name: "Stage 5.2 Profile", email: `${tag}_profile@example.test`, passwordHash, role: "employee" });
  adminToken = await login(admin.email);
  leadToken = await login(podLeadUser.email);

  await test("all master-data routes are registered after the error middleware", async () => {
    const data = await expectStatus("GET", "/api/brands", { token: adminToken }, 200);
    assert.equal(data.success, true);
  });
  await test("protected routes reject missing and malformed authentication", async () => {
    await expectStatus("GET", "/api/processes", {}, 401);
    await expectStatus("GET", "/api/processes", { token: "not-a-bearer-token" }, 401);
  });
  await test("non-admin roles cannot change master data", async () => {
    await expectStatus("POST", "/api/brands", { token: leadToken, body: { brandName: "Denied", brandCode: `${tag}_DENIED`, country: "IN" } }, 403);
  });

  let brandId;
  await test("brand create, read, update, duplicate, validation, and deactivate work", async () => {
    const created = await expectStatus("POST", "/api/brands", { token: adminToken, body: { brandName: "Stage Brand", brandCode: `${tag}_BRAND`, country: "in", region: "south", timezone: "Asia/Kolkata" } }, 201);
    brandId = created.data._id;
    assert.equal(created.data.country, "IN");
    assert.equal((await Brand.countDocuments({ _id: brandId })), 1);
    const listed = await expectStatus("GET", "/api/brands", { token: leadToken }, 200);
    assert.ok(listed.data.some((brand) => brand._id === brandId));
    await expectStatus("GET", "/api/brands/not-an-id", { token: adminToken }, 400);
    await expectStatus("POST", "/api/brands", { token: adminToken, body: { brandName: "Duplicate", brandCode: `${tag}_BRAND`, country: "IN" } }, 409);
    await expectStatus("POST", "/api/brands", { token: adminToken, body: { brandName: "Bad", brandCode: `${tag}_BAD_COUNTRY`, country: "India" } }, 400);
    await expectStatus("PATCH", `/api/brands/${brandId}`, { token: adminToken, body: { description: "Updated" } }, 200);
    await expectStatus("PATCH", `/api/brands/${brandId}`, { token: adminToken, body: { isActive: false } }, 400);
  });

  let processId;
  await test("process create, duplicate, update, and protected-field validation work", async () => {
    const created = await expectStatus("POST", "/api/processes", { token: adminToken, body: { processName: "Stage Process", processCode: `${tag}_PROCESS` } }, 201);
    processId = created.data._id;
    assert.equal((await Process.countDocuments({ _id: processId })), 1);
    await expectStatus("POST", "/api/processes", { token: adminToken, body: { processName: "Duplicate", processCode: `${tag}_PROCESS` } }, 409);
    await expectStatus("PATCH", `/api/processes/${processId}`, { token: adminToken, body: { description: "Updated" } }, 200);
    await expectStatus("PATCH", `/api/processes/${processId}`, { token: adminToken, body: {} }, 400);
  });

  const leadEmployee = await Employee.create({ employeeCode: `${tag}_LEAD`, fullName: "Stage Lead", employmentStatus: "active" });
  let podId;
  await test("pod create validates references and keeps its lead relationship", async () => {
    await expectStatus("POST", "/api/pods", { token: adminToken, body: { podName: "Missing Lead", podCode: `${tag}_MISSING`, podLeadId: new mongoose.Types.ObjectId().toString() } }, 404);
    const created = await expectStatus("POST", "/api/pods", { token: adminToken, body: { podName: "Stage Pod", podCode: `${tag}_POD`, podLeadId: leadEmployee._id.toString() } }, 201);
    podId = created.data._id;
    const savedLead = await Employee.findById(leadEmployee._id);
    assert.equal(savedLead.podId.toString(), podId);
    await expectStatus("POST", "/api/pods", { token: adminToken, body: { podName: "Again", podCode: `${tag}_POD`, podLeadId: leadEmployee._id.toString() } }, 409);
  });

  let employeeId;
  await test("employee creation validates links, capabilities, duplicates, and persistence", async () => {
    const created = await expectStatus("POST", "/api/employees", { token: adminToken, body: { employeeCode: `${tag}_EMPLOYEE`, fullName: "Stage Employee", userId: employeeProfileUser._id.toString(), podId, processCapabilities: [{ process: processId, proficiency: "advanced" }] } }, 201);
    employeeId = created.data._id;
    assert.equal((await Employee.findById(employeeId)).userId.toString(), employeeProfileUser._id.toString());
    await expectStatus("POST", "/api/employees", { token: adminToken, body: { employeeCode: `${tag}_EMPLOYEE`, fullName: "Duplicate" } }, 409);
    await expectStatus("POST", "/api/employees", { token: adminToken, body: { employeeCode: `${tag}_BAD_CAP`, fullName: "Bad Cap", processCapabilities: [{ process: processId }, { process: processId }] } }, 400);
    await expectStatus("POST", "/api/employees", { token: adminToken, body: { employeeCode: `${tag}_BAD_FIELD`, fullName: "Bad Field", isActive: true } }, 400);
  });

  let assignmentId;
  await test("assignment creation enforces capability, date, allocation, overlap, retrieval, and deactivation", async () => {
    const created = await expectStatus("POST", "/api/assignments", { token: adminToken, body: { employeeId, brandId, processId, allocationPercentage: 100, effectiveFrom: "2027-01-01" } }, 201);
    assignmentId = created.data._id;
    assert.equal((await Assignment.countDocuments({ _id: assignmentId })), 1);
    await expectStatus("GET", `/api/assignments/${assignmentId}`, { token: leadToken }, 200);
    await expectStatus("POST", "/api/assignments", { token: adminToken, body: { employeeId, brandId, processId, allocationPercentage: 1, effectiveFrom: "2027-01-01" } }, 409);
    await expectStatus("POST", "/api/assignments", { token: adminToken, body: { employeeId, brandId, processId, allocationPercentage: 20, effectiveFrom: "not-a-date" } }, 400);
    await expectStatus("PATCH", `/api/assignments/${assignmentId}/deactivate`, { token: adminToken }, 200);
    assert.equal((await Assignment.findById(assignmentId)).isActive, false);
  });

  await test("deactivation changes state without deleting records", async () => {
    await expectStatus("PATCH", `/api/processes/${processId}/deactivate`, { token: adminToken }, 200);
    await expectStatus("POST", "/api/assignments", { token: adminToken, body: { employeeId, brandId, processId, allocationPercentage: 100, effectiveFrom: "2027-01-01" } }, 409);
    await expectStatus("PATCH", `/api/brands/${brandId}/deactivate`, { token: adminToken }, 200);
    await expectStatus("POST", "/api/assignments", { token: adminToken, body: { employeeId, brandId, processId, allocationPercentage: 100, effectiveFrom: "2027-01-01" } }, 409);
    await expectStatus("PATCH", `/api/pods/${podId}/deactivate`, { token: adminToken }, 200);
    assert.equal((await Brand.findById(brandId)).isActive, false);
    assert.equal((await Process.findById(processId)).isActive, false);
    assert.equal((await Pod.findById(podId)).isActive, false);
  });
} catch (error) {
  failed += 1;
  console.error(`SETUP FAILURE: ${error.message}`);
} finally {
  if (server) await new Promise((resolve) => server.close(resolve));
  await cleanup();
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  console.log(`Stage 5.2 API tests: ${passed} passed, ${failed} failed, 0 skipped.`);
  if (failed) process.exitCode = 1;
}
