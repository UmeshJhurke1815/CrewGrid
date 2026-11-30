import assert from "node:assert/strict";
import dotenv from "dotenv";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { fileURLToPath } from "node:url";

dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });

const { default: app } = await import("../app.js");
const {
  User, Employee, Pod, Brand, Process, Roster, RosterEntry,
  Availability, RosterChangeRequest
} = await import("../models/index.js");
const { hashPassword } = await import("../services/authService.js");

const tag = `S55_${Date.now()}`;
const created = { users: [], employees: [], pods: [], brands: [], processes: [], rosters: [], entries: [], availability: [], requests: [] };
let server;
let passed = 0;
let failed = 0;

const add = async (Model, values, key) => {
  const document = await Model.create(values);
  created[key].push(document._id);
  return document;
};
const test = async (name, callback) => {
  try { await callback(); passed++; console.log(`PASS ${name}`); }
  catch (error) { failed++; console.error(`FAIL ${name}: ${error.message}`); }
};

const run = async () => {
  if (!process.env.MONGODB_TEST_URI) throw new Error("MONGODB_TEST_URI is required for Stage 5.5 tests.");
  if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is required for Stage 5.5 tests.");
  try {
    await mongoose.connect(process.env.MONGODB_TEST_URI);
    const password = "Stage55Pass!1";
    const passwordHash = await hashPassword(password);
    const admin = await add(User, { name: "Admin", email: `${tag}_admin@example.test`, passwordHash, role: "admin" }, "users");
    const leadUser = await add(User, { name: "Lead", email: `${tag}_lead@example.test`, passwordHash, role: "pod_lead" }, "users");
    const employeeUser = await add(User, { name: "Employee A", email: `${tag}_employee_a@example.test`, passwordHash, role: "employee" }, "users");
    const otherUser = await add(User, { name: "Employee B", email: `${tag}_employee_b@example.test`, passwordHash, role: "employee" }, "users");
    const deletedUser = await add(User, { name: "Deleted", email: `${tag}_deleted@example.test`, passwordHash, role: "employee" }, "users");
    const lead = await add(Employee, { employeeCode: `${tag}L`, fullName: "Lead", userId: leadUser._id }, "employees");
    const otherLead = await add(Employee, { employeeCode: `${tag}OL`, fullName: "Other Lead" }, "employees");
    const pod = await add(Pod, { podName: `${tag} Pod A`, podCode: `${tag}PA`, podLeadId: lead._id }, "pods");
    const otherPod = await add(Pod, { podName: `${tag} Pod B`, podCode: `${tag}PB`, podLeadId: otherLead._id }, "pods");
    await Employee.updateOne({ _id: lead._id }, { $set: { podId: pod._id } });
    const employee = await add(Employee, { employeeCode: `${tag}EA`, fullName: "Employee A", userId: employeeUser._id, podId: pod._id }, "employees");
    const otherEmployee = await add(Employee, { employeeCode: `${tag}EB`, fullName: "Employee B", userId: otherUser._id, podId: otherPod._id }, "employees");
    const brand = await add(Brand, { brandName: `${tag} Brand`, brandCode: `${tag}BR`, country: "IN" }, "brands");
    const processRecord = await add(Process, { processName: `${tag} Process`, processCode: `${tag}PR` }, "processes");
    const roster = await add(Roster, { rosterName: `${tag} Roster`, month: 4, year: 2099, periodStart: new Date("2099-04-01"), periodEnd: new Date("2099-04-30"), generatedBy: admin._id }, "rosters");
    const entry = await add(RosterEntry, { rosterId: roster._id, employeeId: otherEmployee._id, brandId: brand._id, processId: processRecord._id, workDate: new Date("2099-04-02"), shiftName: "Day", startTime: "09:00", endTime: "17:00", allocatedHours: 8 }, "entries");
    const changeRequest = await add(RosterChangeRequest, { rosterId: roster._id, changeType: "manual_roster_change", affectedEntryIds: [entry._id], affectedEmployeeIds: [employee._id, otherEmployee._id], reason: "Stage 5.5 access-control fixture" }, "requests");

    server = await new Promise((resolve, reject) => { const value = app.listen(0, () => resolve(value)); value.on("error", reject); });
    const base = `http://127.0.0.1:${server.address().port}`;
    const login = async (email) => {
      const response = await fetch(`${base}/api/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
      const body = await response.json(); assert.equal(response.status, 200); return body.data.token;
    };
    const request = async (method, endpoint, token, body) => {
      const response = await fetch(`${base}${endpoint}`, { method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { "Content-Type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
      return { status: response.status, body: await response.json() };
    };
    const [adminToken, leadToken, employeeToken, otherToken] = await Promise.all([login(admin.email), login(leadUser.email), login(employeeUser.email), login(otherUser.email)]);

    await test("authentication rejects missing, malformed, expired, forged, and deleted-user tokens", async () => {
      assert.equal((await request("GET", "/api/users/me")).status, 401);
      assert.equal((await request("GET", "/api/users/me", "not-a-jwt")).status, 401);
      const expired = jwt.sign({}, process.env.JWT_SECRET, { subject: employeeUser._id.toString(), expiresIn: "-1s" });
      assert.equal((await request("GET", "/api/users/me", expired)).status, 401);
      const forgedRole = jwt.sign({ role: "admin" }, process.env.JWT_SECRET, { subject: employeeUser._id.toString(), expiresIn: "1h" });
      assert.equal((await request("GET", "/api/users/admin-dashboard", forgedRole)).status, 403);
      const deletedToken = await login(deletedUser.email);
      await User.deleteOne({ _id: deletedUser._id });
      created.users = created.users.filter((id) => String(id) !== String(deletedUser._id));
      assert.equal((await request("GET", "/api/users/me", deletedToken)).status, 401);
    });

    await test("login and availability bodies cannot escalate roles or impersonate employees", async () => {
      assert.equal((await request("POST", "/api/auth/login", null, { email: employeeUser.email, password, role: "admin" })).status, 400);
      assert.equal((await request("POST", "/api/availability", employeeToken, { employeeId: otherEmployee._id, availabilityType: "leave", startDate: "2099-04-03", endDate: "2099-04-03" })).status, 403);
      const createdAvailability = await request("POST", "/api/availability", employeeToken, { availabilityType: "leave", startDate: "2099-04-03", endDate: "2099-04-03" });
      assert.equal(createdAvailability.status, 201); created.availability.push(createdAvailability.body.data._id);
      assert.equal((await request("PATCH", `/api/availability/${createdAvailability.body.data._id}`, employeeToken, { status: "approved" })).status, 400);
      assert.equal((await request("PATCH", `/api/availability/${createdAvailability.body.data._id}/approve`, employeeToken)).status, 403);
    });

    await test("pod and employee resource boundaries reject cross-pod and multi-employee request access", async () => {
      assert.equal((await request("GET", `/api/availability/employee/${otherEmployee._id}`, employeeToken)).status, 403);
      assert.equal((await request("GET", `/api/availability/employee/${otherEmployee._id}`, leadToken)).status, 403);
      assert.equal((await request("GET", `/api/roster-entries/${entry._id}`, employeeToken)).status, 403);
      assert.equal((await request("GET", `/api/roster-changes/${changeRequest._id}`, employeeToken)).status, 403);
      assert.equal((await request("GET", `/api/roster-changes/${changeRequest._id}`, otherToken)).status, 403);
      assert.equal((await request("GET", `/api/roster-changes/${changeRequest._id}`, adminToken)).status, 200);
    });

    await test("role middleware blocks privileged workflows and invalid identifiers", async () => {
      const planId = new mongoose.Types.ObjectId();
      assert.equal((await request("POST", "/api/brands", employeeToken, { brandName: "No", brandCode: "NO", country: "IN" })).status, 403);
      assert.equal((await request("PATCH", `/api/roster-changes/plans/${planId}/approve`, employeeToken)).status, 403);
      assert.equal((await request("PATCH", `/api/roster-changes/plans/${planId}/apply`, employeeToken)).status, 403);
      assert.equal((await request("GET", "/api/availability/not-an-object-id", employeeToken)).status, 400);
    });

    console.log(`Stage 5.5 security audit tests: ${passed} passed, ${failed} failed.`);
    if (failed) process.exitCode = 1;
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    if (mongoose.connection.readyState) await Promise.all([
      RosterChangeRequest.deleteMany({ _id: { $in: created.requests } }), Availability.deleteMany({ _id: { $in: created.availability } }), RosterEntry.deleteMany({ _id: { $in: created.entries } }), Roster.deleteMany({ _id: { $in: created.rosters } }), Employee.deleteMany({ _id: { $in: created.employees } }), Pod.deleteMany({ _id: { $in: created.pods } }), Brand.deleteMany({ _id: { $in: created.brands } }), Process.deleteMany({ _id: { $in: created.processes } }), User.deleteMany({ _id: { $in: created.users } })
    ]);
    if (mongoose.connection.readyState) await mongoose.disconnect();
  }
};

run().catch((error) => { console.error(`Stage 5.5 security audit failure: ${error.stack || error}`); process.exitCode = 1; });
