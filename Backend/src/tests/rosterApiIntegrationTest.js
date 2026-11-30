import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import assert from "node:assert/strict";
import mongoose from "mongoose";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });
if (!process.env.MONGODB_TEST_URI || process.env.MONGODB_TEST_URI === process.env.MONGODB_URI) throw new Error("A dedicated MONGODB_TEST_URI is required.");
if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is required.");

const { default: app } = await import("../app.js");
const { User, Employee, Pod, Brand, Process, Assignment, OperatingRule, Roster, RosterEntry, RosterConflict } = await import("../models/index.js");
const { hashPassword } = await import("../services/authService.js");
const tag = `stage53_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
const password = "Stage53Password!123";
const created = { users: [], employees: [], pods: [], brands: [], processes: [], assignments: [], rules: [], rosters: [], entries: [] };
let passed = 0, failed = 0, server, baseUrl;
const test = async (name, fn) => { try { await fn(); passed++; console.log(`PASS ${name}`); } catch (error) { failed++; console.error(`FAIL ${name}: ${error.message}`); } };
const request = async (method, endpoint, { token, body } = {}) => { const response = await fetch(`${baseUrl}${endpoint}`, { method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body !== undefined ? { "Content-Type": "application/json" } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) }); return { response, data: await response.json() }; };
const expect = async (method, endpoint, options, status) => { const result = await request(method, endpoint, options); assert.equal(result.response.status, status, JSON.stringify(result.data)); return result.data; };
const login = async (email) => (await expect("POST", "/api/auth/login", { body: { email, password } }, 200)).data.token;
const create = async (Model, values, key) => { const item = await Model.create(values); created[key].push(item._id); return item; };
const cleanup = async () => {
  if (mongoose.connection.readyState !== 1) return;
  if (created.rosters.length) { await RosterConflict.deleteMany({ rosterId: { $in: created.rosters } }); await RosterEntry.deleteMany({ rosterId: { $in: created.rosters } }); }
  if (created.entries.length) await RosterEntry.deleteMany({ _id: { $in: created.entries } });
  if (created.rules.length) await OperatingRule.deleteMany({ _id: { $in: created.rules } });
  if (created.assignments.length) await Assignment.deleteMany({ _id: { $in: created.assignments } });
  if (created.rosters.length) await Roster.deleteMany({ _id: { $in: created.rosters } });
  if (created.employees.length) await Employee.deleteMany({ _id: { $in: created.employees } });
  if (created.pods.length) await Pod.deleteMany({ _id: { $in: created.pods } });
  if (created.brands.length) await Brand.deleteMany({ _id: { $in: created.brands } });
  if (created.processes.length) await Process.deleteMany({ _id: { $in: created.processes } });
  if (created.users.length) await User.deleteMany({ _id: { $in: created.users } });
};

try {
  await mongoose.connect(process.env.MONGODB_TEST_URI);
  server = await new Promise((resolve, reject) => { const value = app.listen(0, () => resolve(value)); value.once("error", reject); });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
  const passwordHash = await hashPassword(password);
  const admin = await create(User, { name: "Stage 5.3 Admin", email: `${tag}_admin@example.test`, passwordHash, role: "admin" }, "users");
  const employeeUser = await create(User, { name: "Stage 5.3 Employee", email: `${tag}_employee@example.test`, passwordHash, role: "employee" }, "users");
  const otherUser = await create(User, { name: "Stage 5.3 Other", email: `${tag}_other@example.test`, passwordHash, role: "employee" }, "users");
  const leadUser = await create(User, { name: "Stage 5.3 Lead", email: `${tag}_lead@example.test`, passwordHash, role: "pod_lead" }, "users");
  const adminToken = await login(admin.email), employeeToken = await login(employeeUser.email), otherToken = await login(otherUser.email), leadToken = await login(leadUser.email);
  const processRecord = await create(Process, { processName: `${tag} Process`, processCode: `${tag}_PROCESS` }, "processes");
  const brand = await create(Brand, { brandName: `${tag} Brand`, brandCode: `${tag}_BRAND`, country: "IN", region: null, timezone: "Asia/Kolkata", isActive: true }, "brands");
  const leadEmployee = await create(Employee, { employeeCode: `${tag}_LEAD`, fullName: "Lead", userId: leadUser._id, employmentStatus: "inactive" }, "employees");
  const pod = await create(Pod, { podName: `${tag} Pod`, podCode: `${tag}_POD`, podLeadId: leadEmployee._id }, "pods");
  await Employee.updateOne({ _id: leadEmployee._id }, { podId: pod._id });
  const employee = await create(Employee, { employeeCode: `${tag}_EMP`, fullName: "Employee", userId: employeeUser._id, podId: pod._id, processCapabilities: [{ process: processRecord._id, proficiency: "advanced" }], maxDailyHours: 8, maxWeeklyHours: 40, employmentStatus: "active", timezone: "Asia/Kolkata" }, "employees");
  const otherEmployee = await create(Employee, { employeeCode: `${tag}_OTHER`, fullName: "Other", userId: otherUser._id, employmentStatus: "inactive", processCapabilities: [{ process: processRecord._id, proficiency: "advanced" }] }, "employees");
  const assignment = await create(Assignment, { employeeId: employee._id, brandId: brand._id, processId: processRecord._id, allocationPercentage: 100, assignmentType: "primary", effectiveFrom: new Date("2091-01-01"), effectiveUntil: null, isActive: true }, "assignments");
  await create(OperatingRule, { brandId: brand._id, processId: processRecord._id, operatingDays: [1], shifts: [{ shiftName: "Morning", startTime: "09:00", endTime: "17:00" }], staffingRequirements: [{ dayOfWeek: 1, shiftName: "Morning", minimumEmployees: 1 }] }, "rules");

  let generationRoster, manualRoster, manualEntry, generatedEntry;
  await test("unauthenticated and non-admin roster writes are rejected", async () => { await expect("POST", "/api/rosters", { body: { rosterName: "No", month: 1, year: 2092 } }, 401); await expect("POST", "/api/rosters", { token: employeeToken, body: { rosterName: "No", month: 1, year: 2092 } }, 403); });
  await test("roster creation, listing, retrieval, month query, and draft update work", async () => {
    generationRoster = (await expect("POST", "/api/rosters", { token: adminToken, body: { rosterName: `${tag} Generation`, month: 11, year: 2091 } }, 201)).data; created.rosters.push(generationRoster._id);
    manualRoster = (await expect("POST", "/api/rosters", { token: adminToken, body: { rosterName: `${tag} Manual`, month: 2, year: 2092 } }, 201)).data; created.rosters.push(manualRoster._id);
    assert.ok((await expect("GET", "/api/rosters", { token: leadToken }, 200)).data.some((r) => r._id === generationRoster._id));
    assert.equal((await expect("GET", `/api/rosters/${generationRoster._id}`, { token: adminToken }, 200)).data._id, generationRoster._id);
    assert.equal((await expect("GET", "/api/rosters/month/11/year/2091", { token: adminToken }, 200)).count, 1);
    assert.equal((await expect("PATCH", `/api/rosters/${manualRoster._id}`, { token: adminToken, body: { rosterName: `${tag} Manual Updated` } }, 200)).data.rosterName, `${tag} Manual Updated`);
  });
  await test("invalid identifiers, unsupported roster fields, and missing resources are rejected", async () => { await expect("GET", "/api/rosters/not-an-id", { token: adminToken }, 400); await expect("PATCH", `/api/rosters/${manualRoster._id}`, { token: adminToken, body: { status: "published" } }, 400); await expect("GET", `/api/rosters/${new mongoose.Types.ObjectId()}`, { token: adminToken }, 404); });
  await test("Engine 1 generation persists all slots and rejects duplicate generation", async () => { assert.equal(await RosterEntry.countDocuments({ employeeId: employee._id }), 0); const generated = await expect("POST", `/api/rosters/${generationRoster._id}/generate`, { token: adminToken }, 200); assert.equal(generated.data.success, true); assert.equal(generated.data.summary.createdEntries, 4); const generatedEntries = await RosterEntry.find({ rosterId: generationRoster._id, employeeId: employee._id }).lean(); assert.equal(generatedEntries.length, 4); generatedEntry = generatedEntries[0]; await expect("POST", `/api/rosters/${generationRoster._id}/generate`, { token: adminToken }, 409); });
  await test("publishing and archiving obey lifecycle permissions", async () => { await expect("PATCH", `/api/rosters/${generationRoster._id}/publish`, { token: employeeToken }, 403); assert.equal((await expect("PATCH", `/api/rosters/${generationRoster._id}/publish`, { token: adminToken }, 200)).data.status, "published"); assert.equal((await expect("PATCH", `/api/rosters/${generationRoster._id}/archive`, { token: adminToken }, 200)).data.status, "archived"); });
  await test("manual roster-entry create, list, retrieve, update, cancel, and revision tracking work", async () => {
    const initial = (await Roster.findById(manualRoster._id)).revision;
    manualEntry = (await expect("POST", "/api/roster-entries", { token: adminToken, body: { rosterId: manualRoster._id, employeeId: employee._id, brandId: brand._id, processId: processRecord._id, assignmentId: assignment._id, workDate: "2092-02-02", shiftName: "Morning", startTime: "09:00", endTime: "17:00", notes: "Initial" } }, 201)).data; created.entries.push(manualEntry._id);
    assert.equal(manualEntry.allocatedHours, 8); assert.equal((await Roster.findById(manualRoster._id)).revision, initial + 1);
    assert.ok((await expect("GET", `/api/roster-entries/roster/${manualRoster._id}`, { token: adminToken }, 200)).data.some((entry) => entry._id === manualEntry._id));
    await expect("GET", `/api/roster-entries/${manualEntry._id}`, { token: adminToken }, 200);
    await expect("PATCH", `/api/roster-entries/${manualEntry._id}`, { token: adminToken, body: { notes: "Updated" } }, 200);
    assert.equal((await expect("PATCH", `/api/roster-entries/${manualEntry._id}/cancel`, { token: adminToken }, 200)).data.status, "cancelled");
    assert.equal((await Roster.findById(manualRoster._id)).revision, initial + 3);
  });
  await test("entry protected fields, invalid IDs, and role restrictions are enforced", async () => { await expect("POST", "/api/roster-entries", { token: employeeToken, body: {} }, 403); await expect("PATCH", `/api/roster-entries/${manualEntry._id}`, { token: adminToken, body: { allocatedHours: 1 } }, 400); await expect("GET", "/api/roster-entries/not-an-id", { token: adminToken }, 400); await expect("GET", `/api/roster-entries/${new mongoose.Types.ObjectId()}`, { token: adminToken }, 404); });
  await test("employees can access only their persisted entries and pod leads are scoped to their pod", async () => { const own = await expect("GET", `/api/roster-entries/employee/${employee._id}`, { token: employeeToken }, 200); assert.ok(own.data.some((entry) => entry._id === generatedEntry._id.toString())); assert.equal((await expect("GET", `/api/roster-entries/${generatedEntry._id}`, { token: employeeToken }, 200)).data._id, generatedEntry._id.toString()); await expect("GET", `/api/roster-entries/${generatedEntry._id}`, { token: otherToken }, 403); await expect("GET", `/api/roster-entries/employee/${employee._id}`, { token: otherToken }, 403); const privateList = await expect("GET", "/api/roster-entries", { token: employeeToken }, 200); assert.ok(privateList.data.every((entry) => String(entry.employeeId?._id || entry.employeeId) === employee._id.toString())); const scoped = await expect("GET", `/api/roster-entries/roster/${manualRoster._id}`, { token: leadToken }, 200); assert.equal(scoped.count, 1); });
} catch (error) { failed++; console.error(`SETUP FAILURE: ${error.message}`); }
finally { if (server) await new Promise((resolve) => server.close(resolve)); await cleanup(); if (mongoose.connection.readyState !== 0) await mongoose.disconnect(); console.log(`Stage 5.3 API tests: ${passed} passed, ${failed} failed, 0 skipped.`); if (failed) process.exitCode = 1; }
