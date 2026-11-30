import assert from "node:assert/strict";
import mongoose from "mongoose";
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import app from "../app.js";
import { User, Employee, Pod, Brand, Process, OperatingRule, PublicHoliday, Availability, Roster, RosterConflict } from "../models/index.js";
import { hashPassword } from "../services/authService.js";

dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });

const run = async () => {
  if (!process.env.MONGODB_TEST_URI) throw new Error("MONGODB_TEST_URI is required for Stage 5.4 tests.");
  if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is required for Stage 5.4 tests.");
  const tag = `S54_${Date.now()}`;
  const created = { users: [], employees: [], pods: [], brands: [], processes: [], rules: [], holidays: [], availability: [], rosters: [], conflicts: [] };
  let server;
  let passed = 0;
  const test = async (name, fn) => { await fn(); passed++; console.log(`PASS ${name}`); };
  try {
    await mongoose.connect(process.env.MONGODB_TEST_URI);
    const passwordHash = await hashPassword("Stage54Pass!1");
    const add = async (Model, values, key) => { const item = await Model.create(values); created[key].push(item._id); return item; };
    const admin = await add(User, { name: "Admin", email: `${tag}_admin@example.test`, passwordHash, role: "admin" }, "users");
    const leadUser = await add(User, { name: "Lead", email: `${tag}_lead@example.test`, passwordHash, role: "pod_lead" }, "users");
    const employeeUser = await add(User, { name: "Employee", email: `${tag}_employee@example.test`, passwordHash, role: "employee" }, "users");
    const outsiderUser = await add(User, { name: "Outsider", email: `${tag}_outsider@example.test`, passwordHash, role: "employee" }, "users");
    const lead = await add(Employee, { employeeCode: `${tag}_LEAD`, fullName: "Lead", userId: leadUser._id }, "employees");
    const pod = await add(Pod, { podName: `${tag} Pod`, podCode: `${tag}_POD`, podLeadId: lead._id }, "pods");
    await Employee.updateOne({ _id: lead._id }, { podId: pod._id });
    const employee = await add(Employee, { employeeCode: `${tag}_EMP`, fullName: "Employee", userId: employeeUser._id, podId: pod._id }, "employees");
    const outsider = await add(Employee, { employeeCode: `${tag}_OUT`, fullName: "Outsider", userId: outsiderUser._id }, "employees");
    const brand = await add(Brand, { brandName: `${tag} Brand`, brandCode: `${tag}_BRAND`, country: "IN" }, "brands");
    const processRecord = await add(Process, { processName: `${tag} Process`, processCode: `${tag}_PROCESS` }, "processes");
    server = await new Promise((resolve, reject) => { const value = app.listen(0, () => resolve(value)); value.on("error", reject); });
    const base = `http://127.0.0.1:${server.address().port}`;
    const login = async (email) => { const response = await fetch(`${base}/api/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password: "Stage54Pass!1" }) }); return (await response.json()).data.token; };
    const [adminToken, leadToken, employeeToken, outsiderToken] = await Promise.all([login(admin.email), login(leadUser.email), login(employeeUser.email), login(outsiderUser.email)]);
    const request = async (method, path, token, body) => { const response = await fetch(`${base}${path}`, { method, headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) }); return { status: response.status, body: await response.json() }; };
    let availability;
    await test("availability ownership, protected fields, and lifecycle are enforced", async () => {
      let result = await request("POST", "/api/availability", employeeToken, { employeeId: outsider._id, availabilityType: "leave", startDate: "2099-03-10", endDate: "2099-03-10" });
      assert.equal(result.status, 403);
      result = await request("POST", "/api/availability", employeeToken, { availabilityType: "leave", startDate: "2099-03-10", endDate: "2099-03-10", approvedBy: admin._id });
      assert.equal(result.status, 400);
      result = await request("POST", "/api/availability", employeeToken, { availabilityType: "leave", startDate: "2099-03-10", endDate: "2099-03-10" });
      assert.equal(result.status, 201); availability = result.body.data; created.availability.push(availability._id);
      assert.equal((await request("GET", `/api/availability/${availability._id}`, outsiderToken)).status, 403);
      assert.equal((await request("PATCH", `/api/availability/${availability._id}/approve`, leadToken)).status, 200);
      assert.equal((await request("PATCH", `/api/availability/${availability._id}`, employeeToken, { reason: "late" })).status, 409);
      assert.equal((await request("GET", "/api/availability/not-an-id", employeeToken)).status, 400);
    });
    await test("configuration APIs are protected and persist supported configuration", async () => {
      assert.equal((await request("POST", "/api/public-holidays", employeeToken, { holidayName: "No", holidayDate: "2099-03-01", country: "IN" })).status, 403);
      const holiday = await request("POST", "/api/public-holidays", adminToken, { holidayName: `${tag} Holiday`, holidayDate: "2099-03-01", country: "IN" });
      assert.equal(holiday.status, 201); created.holidays.push(holiday.body.data._id);
      assert.equal((await request("GET", "/api/public-holidays?country=IN", employeeToken)).status, 200);
      const rule = await request("POST", "/api/operating-rules", adminToken, { brandId: brand._id, processId: processRecord._id, operatingDays: [1], shifts: [{ shiftName: "Day", startTime: "09:00", endTime: "17:00", crossesMidnight: false }], staffingRequirements: [{ dayOfWeek: 1, shiftName: "Day", minimumEmployees: 1 }] });
      assert.equal(rule.status, 201); created.rules.push(rule.body.data._id);
      assert.equal((await request("POST", "/api/operating-rules", adminToken, { brandId: brand._id, status: "active" })).status, 400);
    });
    await test("roster-conflict reads respect pod scope", async () => {
      const roster = await add(Roster, { rosterName: `${tag} Roster`, month: 3, year: 2099, periodStart: new Date("2099-03-01"), periodEnd: new Date("2099-03-31"), generatedBy: admin._id }, "rosters");
      const conflict = await add(RosterConflict, { rosterId: roster._id, employeeId: employee._id, conflictType: "coverage_gap", severity: "high", constraintType: "hard", description: "Test conflict", conflictDate: new Date("2099-03-10") }, "conflicts");
      assert.equal((await request("GET", `/api/roster-conflicts/${conflict._id}`, leadToken)).status, 200);
      assert.equal((await request("GET", `/api/roster-conflicts/${conflict._id}`, outsiderToken)).status, 403);
    });
    console.log(`Stage 5.4 API tests: ${passed} passed, 0 failed, 0 skipped.`);
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    if (mongoose.connection.readyState) await Promise.all([
      RosterConflict.deleteMany({ _id: { $in: created.conflicts } }), Availability.deleteMany({ _id: { $in: created.availability } }), OperatingRule.deleteMany({ _id: { $in: created.rules } }), PublicHoliday.deleteMany({ _id: { $in: created.holidays } }), Roster.deleteMany({ _id: { $in: created.rosters } }), Employee.deleteMany({ _id: { $in: created.employees } }), Pod.deleteMany({ _id: { $in: created.pods } }), Brand.deleteMany({ _id: { $in: created.brands } }), Process.deleteMany({ _id: { $in: created.processes } }), User.deleteMany({ _id: { $in: created.users } })
    ]);
    if (mongoose.connection.readyState) await mongoose.disconnect();
  }
};
run().catch((error) => { console.error(`Stage 5.4 API integration failure: ${error.stack || error}`); process.exitCode = 1; });
