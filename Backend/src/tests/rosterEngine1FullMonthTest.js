import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({
    path: path.resolve(__dirname, "../../.env")
});

import mongoose from "mongoose";
import {
  User,
  Employee,
  Pod,
  Brand,
  Process,
  Assignment,
  OperatingRule,
  Availability,
  PublicHoliday,
  Roster,
  RosterEntry,
  RosterConflict
} from "../models/index.js";

import {
  generateRosterWithEngine1
} from "../services/roster/rosterEngine1Service.js";

// IMPORTANT: Use a dedicated test database.
// Never point this test at your production database.

const testId = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;

const mongoUri = process.env.MONGODB_TEST_URI;

if (!mongoUri) {
  console.error(
    "❌ MONGODB_TEST_URI is required. Configure a dedicated test database first."
  );
  process.exit(1);
}

let sourceTestDatabaseName = "";
let fullMonthMongoUri = "";
let testDatabaseName = "";

try {
  const sourceUrl = new URL(mongoUri);
  sourceTestDatabaseName = sourceUrl
    .pathname
    .replace(/^\/+/, "")
    .split("/")[0];

  // The general test database is shared by the rest of the sequential suite.
  // Keep this acceptance test isolated without changing MONGODB_TEST_URI or
  // falling back to production configuration. URL preserves the Atlas host,
  // credentials, and query options while selecting a dedicated database.
  // A previous invocation's records are never a reason to weaken the
  // isolation guard or delete data outside this invocation. Use an
  // invocation-specific sandbox derived from MONGODB_TEST_URI instead.
  testDatabaseName = `${sourceTestDatabaseName}_sandbox_${testId.slice(-8)}`;
  sourceUrl.pathname = `/${testDatabaseName}`;
  fullMonthMongoUri = sourceUrl.toString();
} catch {
  console.error(
    "❌ MONGODB_TEST_URI is not a valid MongoDB connection URI."
  );
  process.exit(1);
}

if (!/test|sandbox/i.test(testDatabaseName)) {
  console.error(
    "❌ Safety stop: database name must contain 'test' or 'sandbox'. Use a dedicated test database, never production."
  );
  process.exit(1);
}

const YEAR = 2026;
const MONTH = 12;

const PERIOD_START = new Date("2026-12-01T00:00:00.000Z");
const PERIOD_END = new Date("2026-12-31T00:00:00.000Z");

const EXPECTED_SLOTS = 430;

const created = {
  userIds: [],
  employeeIds: [],
  podIds: [],
  brandIds: [],
  processIds: [],
  assignmentIds: [],
  operatingRuleIds: [],
  availabilityIds: [],
  holidayIds: [],
  rosterId: null
};

let passed = 0;
let failed = 0;

let generationResult = null;

let employees = [];
let brands = [];
let processes = [];
let pods = [];


// ============================================
// ASSERTION FUNCTION
// ============================================

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}


// ============================================
// TEST RUNNER
// ============================================

async function runCheck(name, callback) {
  try {
    await callback();

    passed++;

    console.log(`✅ PASSED: ${name}`);
  } catch (error) {
    failed++;

    console.error(`❌ FAILED: ${name}`);
    console.error(`   ${error.message}`);
  }
}


// ============================================
// CREATE TEMPORARY TEST DATA
// ============================================

async function createTestData() {

  // 1. Create test admin user.

  const user = await User.create({
    name: `Engine 1 Full Month Admin ${testId}`,
    email: `engine1_fullmonth_${testId}@example.test`,
    passwordHash: "test_only_password_hash",
    role: "admin",
    isActive: true
  });

  created.userIds.push(user._id);


  // 2. Create two processes.

  processes = await Process.insertMany([
    {
      processName: `Customer Support ${testId}`,
      processCode: `CS${testId}`
    },
    {
      processName: `Accounts ${testId}`,
      processCode: `AC${testId}`
    }
  ]);

  created.processIds.push(
    ...processes.map(item => item._id)
  );


  // 3. Create ten brands.

  // Five Maharashtra brands and five Gujarat brands.

  const brandDocs = Array.from(
    { length: 10 },
    (_, index) => ({
      brandName: `Full Month Brand ${index + 1} ${testId}`,
      brandCode: `FMB${index + 1}${testId}`,
      country: "IN",
      region: index < 5 ? "MH" : "GJ",
      timezone: "Asia/Kolkata",
      isActive: true
    })
  );

  brands = await Brand.insertMany(brandDocs);

  created.brandIds.push(
    ...brands.map(item => item._id)
  );


  // 4. Prepare forty employees.

  // Four pods, ten employees per pod.

  const employeeDocs = [];

  for (let podIndex = 0; podIndex < 4; podIndex++) {

    for (
      let employeeIndex = 0;
      employeeIndex < 10;
      employeeIndex++
    ) {

      const pairIndex =
        podIndex * 5 +
        Math.floor(employeeIndex / 2);

      const processIndex = pairIndex % 2;

      employeeDocs.push({
        employeeCode:
          `FME${podIndex + 1}${employeeIndex + 1}${testId}`,

        fullName:
          `Full Month Employee P${podIndex + 1}-${employeeIndex + 1}`,

        podId: null,

        processCapabilities: [
          {
            process: processes[processIndex]._id,
            proficiency: "advanced"
          }
        ],

        maxDailyHours: 8,
        maxWeeklyHours: 40,

        employmentStatus: "active",

        timezone: "Asia/Kolkata",

        joiningDate: new Date("2025-01-01T00:00:00.000Z")
      });
    }
  }

  employees = await Employee.insertMany(employeeDocs);

  created.employeeIds.push(
    ...employees.map(item => item._id)
  );


  // 5. Create four pods.

  for (let podIndex = 0; podIndex < 4; podIndex++) {

    const podEmployees = employees.slice(
      podIndex * 10,
      podIndex * 10 + 10
    );

    const pod = await Pod.create({
      podName: `Full Month Pod ${podIndex + 1} ${testId}`,

      podCode: `FMP${podIndex + 1}${testId}`,

      podLeadId: podEmployees[0]._id,

      isActive: true
    });

    pods.push(pod);

    created.podIds.push(pod._id);


    // Connect employees to their pods.

    await Employee.updateMany(
      {
        _id: {
          $in: podEmployees.map(employee => employee._id)
        }
      },
      {
        $set: {
          podId: pod._id
        }
      }
    );
  }


  // 6. Create assignments.

  // Each brand has two processes.
  // Each brand-process combination receives two employees.

  const assignmentDocs = [];

  for (let brandIndex = 0; brandIndex < 10; brandIndex++) {

    for (let processIndex = 0; processIndex < 2; processIndex++) {

      const combinationIndex =
        brandIndex * 2 + processIndex;

      const podIndex = Math.floor(combinationIndex / 5);

      const pairWithinPod = combinationIndex % 5;

      const podEmployees = employees.slice(
        podIndex * 10,
        podIndex * 10 + 10
      );

      const assignedEmployees = podEmployees.slice(
        pairWithinPod * 2,
        pairWithinPod * 2 + 2
      );

      for (const employee of assignedEmployees) {

        // Make sure the employee has the matching process capability.

        await Employee.updateOne(
          {
            _id: employee._id
          },
          {
            $set: {
              processCapabilities: [
                {
                  process: processes[processIndex]._id,
                  proficiency: "advanced"
                }
              ]
            }
          }
        );

        assignmentDocs.push({
          employeeId: employee._id,

          brandId: brands[brandIndex]._id,

          processId: processes[processIndex]._id,

          allocationPercentage: 100,

          assignmentType: "primary",

          effectiveFrom: PERIOD_START,

          effectiveUntil: null,

          isActive: true
        });
      }
    }
  }

  const assignments = await Assignment.insertMany(
    assignmentDocs
  );

  created.assignmentIds.push(
    ...assignments.map(item => item._id)
  );


  // 7. Create operating rules.

  const ruleDocs = [];

  for (const brand of brands) {

    for (const process of processes) {

      ruleDocs.push({
        brandId: brand._id,

        processId: process._id,

        operatingDays: [1, 2, 3, 4, 5],

        operatesOnPublicHolidays: false,

        shifts: [
          {
            shiftName: "Day",
            startTime: "09:00",
            endTime: "17:00",
            crossesMidnight: false
          }
        ],

        staffingRequirements: [1, 2, 3, 4, 5].map(
          dayOfWeek => ({
            dayOfWeek,
            shiftName: "Day",
            minimumEmployees: 1
          })
        ),

        isActive: true
      });
    }
  }

  const rules = await OperatingRule.insertMany(ruleDocs);

  created.operatingRuleIds.push(
    ...rules.map(item => item._id)
  );


  // 8. Create public holidays.

  // Regional holiday applies only to Maharashtra brands.
  // National holiday applies to all ten brands.

  const holidays = await PublicHoliday.insertMany([
    {
      holidayName: `Test Maharashtra Holiday ${testId}`,

      holidayDate: new Date("2026-12-25T00:00:00.000Z"),

      country: "IN",

      region: "MH",

      isActive: true
    },
    {
      holidayName: `Test National Holiday ${testId}`,

      holidayDate: new Date("2026-12-31T00:00:00.000Z"),

      country: "IN",

      region: null,

      isActive: true
    }
  ]);

  created.holidayIds.push(
    ...holidays.map(item => item._id)
  );


  // 9. Create employee availability records.

  // All employees have Sunday off.

  const availabilityDocs = employees.map(employee => ({
    employeeId: employee._id,

    availabilityType: "weekly_off",

    daysOfWeek: [0],

    startDate: PERIOD_START,

    endDate: PERIOD_END,

    isFullDay: true,

    status: "approved",

    reason: "Full-month test weekly off"
  }));


  // One employee has approved leave on December 7.

  availabilityDocs.push({
    employeeId: employees[0]._id,

    availabilityType: "leave",

    daysOfWeek: [],

    startDate: new Date("2026-12-07T00:00:00.000Z"),

    endDate: new Date("2026-12-07T00:00:00.000Z"),

    isFullDay: true,

    status: "approved",

    reason: "Full-month test leave"
  });

  const availabilityRecords = await Availability.insertMany(
    availabilityDocs
  );

  created.availabilityIds.push(
    ...availabilityRecords.map(item => item._id)
  );


  // 10. Create December 2026 draft roster.

  const roster = await Roster.create({
    rosterName: `December 2026 Full Month Acceptance ${testId}`,

    month: MONTH,

    year: YEAR,

    periodStart: PERIOD_START,

    periodEnd: PERIOD_END,

    version: 1,

    generatedBy: user._id,

    status: "draft"
  });

  created.rosterId = roster._id;
}


// ============================================
// CLEANUP TEMPORARY TEST DATA
// ============================================

async function cleanup() {

  if (created.rosterId) {

    await RosterConflict.deleteMany({
      rosterId: created.rosterId
    });

    await RosterEntry.deleteMany({
      rosterId: created.rosterId
    });

    await Roster.deleteOne({
      _id: created.rosterId
    });
  }

  if (created.availabilityIds.length) {
    await Availability.deleteMany({
      _id: { $in: created.availabilityIds }
    });
  }

  if (created.assignmentIds.length) {
    await Assignment.deleteMany({
      _id: { $in: created.assignmentIds }
    });
  }

  if (created.operatingRuleIds.length) {
    await OperatingRule.deleteMany({
      _id: { $in: created.operatingRuleIds }
    });
  }

  if (created.holidayIds.length) {
    await PublicHoliday.deleteMany({
      _id: { $in: created.holidayIds }
    });
  }

  if (created.employeeIds.length) {
    await Employee.deleteMany({
      _id: { $in: created.employeeIds }
    });
  }

  if (created.podIds.length) {
    await Pod.deleteMany({
      _id: { $in: created.podIds }
    });
  }

  if (created.brandIds.length) {
    await Brand.deleteMany({
      _id: { $in: created.brandIds }
    });
  }

  if (created.processIds.length) {
    await Process.deleteMany({
      _id: { $in: created.processIds }
    });
  }

  if (created.userIds.length) {
    await User.deleteMany({
      _id: { $in: created.userIds }
    });
  }
}


// ============================================
// MAIN TEST
// ============================================

async function main() {

  try {

    await mongoose.connect(fullMonthMongoUri);

    console.log(
      `MongoDB connected to isolated full-month test database: ${testDatabaseName}.`
    );

    assert(
      mongoose.connection.name === testDatabaseName,
      "Connected database does not match the isolated full-month test database."
    );


    // Safety checks: database must be isolated.

    const [
      activeEmployees,
      activeRules,
      existingDecemberRoster
    ] = await Promise.all([

      Employee.countDocuments({
        employmentStatus: "active"
      }),

      OperatingRule.countDocuments({
        isActive: true
      }),

      Roster.countDocuments({
        month: MONTH,
        year: YEAR
      })

    ]);

    assert(
      activeEmployees === 0,
      `Test database must be isolated: found ${activeEmployees} active employees.`
    );

    assert(
      activeRules === 0,
      `Test database must be isolated: found ${activeRules} active operating rules.`
    );

    assert(
      existingDecemberRoster === 0,
      `Test database already has ${existingDecemberRoster} December 2026 roster(s).`
    );


    // Initialize model indexes.

    await Promise.all([
      User.init(),
      Employee.init(),
      Pod.init(),
      Brand.init(),
      Process.init(),
      Assignment.init(),
      OperatingRule.init(),
      Availability.init(),
      PublicHoliday.init(),
      Roster.init(),
      RosterEntry.init(),
      RosterConflict.init()
    ]);


    console.log(
      "\n========== ENGINE 1 FULL-MONTH ACCEPTANCE TEST =========="
    );

    console.log(
      "Target: 10 brands | 40 employees | 4 pods | 2 processes | December 2026\n"
    );


    // Create all test records.

    await createTestData();

    console.log(
      "Temporary test data created. Running the actual Engine 1...\n"
    );


    // Execute actual Engine 1.

    generationResult = await generateRosterWithEngine1(
      created.rosterId
    );

    if (generationResult.summary.failedEntryCreations > 0) {
      console.error(
        "Entry creation failures:",
        JSON.stringify(generationResult.issues.failedEntryCreations, null, 2)
      );
    }


    // ============================================
    // TEST 1: VERIFY TEST DATA
    // ============================================

    await runCheck(
      "Test data contains exactly 10 brands, 40 employees, 4 pods and 2 processes",
      async () => {

        assert(
          await Brand.countDocuments({
            _id: { $in: created.brandIds }
          }) === 10,
          "Expected 10 brands."
        );

        assert(
          await Employee.countDocuments({
            _id: { $in: created.employeeIds }
          }) === 40,
          "Expected 40 employees."
        );

        assert(
          await Pod.countDocuments({
            _id: { $in: created.podIds }
          }) === 4,
          "Expected 4 pods."
        );

        assert(
          await Process.countDocuments({
            _id: { $in: created.processIds }
          }) === 2,
          "Expected 2 processes."
        );
      }
    );


    // ============================================
    // TEST 2: STAFFING SLOT COUNT
    // ============================================

    await runCheck(
      "Engine 1 generates the expected 430 staffing slots",
      async () => {

        assert(
          generationResult.details.staffingSlots.length === EXPECTED_SLOTS,

          `Expected ${EXPECTED_SLOTS} slots; got ${generationResult.details.staffingSlots.length}.`
        );
      }
    );


    // ============================================
    // TEST 3: VALID ALLOCATIONS
    // ============================================

    await runCheck(
      "All staffing slots receive valid allocations",
      async () => {

        assert(
          generationResult.summary.validAllocations === EXPECTED_SLOTS,

          `Expected ${EXPECTED_SLOTS} valid allocations; got ${generationResult.summary.validAllocations}.`
        );

        assert(
          generationResult.summary.unfilledSlots === 0,

          `Expected 0 unfilled slots; got ${generationResult.summary.unfilledSlots}.`
        );

        assert(
          generationResult.summary.invalidAllocations === 0,

          `Expected 0 invalid allocations; got ${generationResult.summary.invalidAllocations}.`
        );
      }
    );


    // ============================================
    // TEST 4: PERSISTED ROSTER ENTRIES
    // ============================================

    await runCheck(
      "All 430 roster entries are persisted",
      async () => {

        const entries = await RosterEntry.find({
          rosterId: created.rosterId
        }).lean();

        assert(
          entries.length === EXPECTED_SLOTS,

          `Expected ${EXPECTED_SLOTS} entries; got ${entries.length}.`
        );

        assert(
          entries.every(
            entry => entry.source === "auto_generated"
          ),

          "Found a non-auto-generated entry."
        );

        assert(
          entries.every(
            entry => entry.status === "scheduled"
          ),

          "Found an entry not in scheduled status."
        );
      }
    );


    // ============================================
    // TEST 5: BRAND AND PROCESS REPRESENTATION
    // ============================================

    await runCheck(
      "All ten brands and twenty brand-process combinations are represented",
      async () => {

        const entries = await RosterEntry.find({
          rosterId: created.rosterId
        }).lean();

        const brandSet = new Set(
          entries.map(entry => String(entry.brandId))
        );

        const pairSet = new Set(
          entries.map(
            entry => `${entry.brandId}_${entry.processId}`
          )
        );

        assert(
          brandSet.size === 10,

          `Expected 10 represented brands; got ${brandSet.size}.`
        );

        assert(
          pairSet.size === 20,

          `Expected 20 brand-process combinations; got ${pairSet.size}.`
        );
      }
    );


    // ============================================
    // TEST 6: ALL EMPLOYEES PARTICIPATE
    // ============================================

    await runCheck(
      "All 40 employees participate in the generated monthly roster",
      async () => {

        const entries = await RosterEntry.find({
          rosterId: created.rosterId
        }).distinct("employeeId");

        assert(
          entries.length === 40,

          `Expected all 40 employees to receive work; got ${entries.length}.`
        );
      }
    );


    // ============================================
    // TEST 7: POD REPRESENTATION
    // ============================================

    await runCheck(
      "Entries are distributed across all four employee pods",
      async () => {

        const entries = await RosterEntry.find({
          rosterId: created.rosterId
        }).lean();

        const employeesInEntries = await Employee.find({
          _id: {
            $in: entries.map(entry => entry.employeeId)
          }
        })
          .select("_id podId")
          .lean();

        const employeePod = new Map(
          employeesInEntries.map(employee => [
            String(employee._id),
            String(employee.podId)
          ])
        );

        const representedPods = new Set(
          entries
            .map(entry => employeePod.get(String(entry.employeeId)))
            .filter(Boolean)
        );

        assert(
          representedPods.size === 4,

          `Expected entries from all 4 pods; got ${representedPods.size}.`
        );


        // Verify that each brand-process combination
        // receives employees from its assigned pod.

        for (const entry of entries) {

          const brandIndex = brands.findIndex(
            brand => String(brand._id) === String(entry.brandId)
          );

          const processIndex = processes.findIndex(
            process => String(process._id) === String(entry.processId)
          );

          assert(
            brandIndex >= 0 && processIndex >= 0,

            "Entry references an unknown brand or process."
          );

          const expectedPodIndex = Math.floor(
            (brandIndex * 2 + processIndex) / 5
          );

          const expectedPodId = String(
            pods[expectedPodIndex]._id
          );

          assert(
            employeePod.get(String(entry.employeeId)) === expectedPodId,

            `Employee from the wrong pod allocated to brand/process combination ${brandIndex}/${processIndex}.`
          );
        }
      }
    );


    // ============================================
    // TEST 8: REGIONAL HOLIDAY
    // ============================================

    await runCheck(
      "Regional holiday excludes only Maharashtra brand shifts",
      async () => {

        const entries = await RosterEntry.find({
          rosterId: created.rosterId,

          workDate: new Date("2026-12-25T00:00:00.000Z")
        }).lean();

        const entryBrandIds = new Set(
          entries.map(entry => String(entry.brandId))
        );

        const mhBrandIds = brands
          .slice(0, 5)
          .map(brand => String(brand._id));

        const gjBrandIds = brands
          .slice(5)
          .map(brand => String(brand._id));


        assert(
          entries.length === 10,

          `Expected 10 Gujarat brand-process entries on Dec 25; got ${entries.length}.`
        );

        assert(
          mhBrandIds.every(id => !entryBrandIds.has(id)),

          "A Maharashtra brand received a holiday shift."
        );

        assert(
          gjBrandIds.every(id => entryBrandIds.has(id)),

          "A Gujarat brand was incorrectly excluded."
        );
      }
    );


    // ============================================
    // TEST 9: COUNTRY-WIDE HOLIDAY
    // ============================================

    await runCheck(
      "Country-wide holiday excludes all brand shifts",
      async () => {

        const entries = await RosterEntry.countDocuments({
          rosterId: created.rosterId,

          workDate: new Date("2026-12-31T00:00:00.000Z")
        });

        assert(
          entries === 0,

          `Expected 0 entries on Dec 31; got ${entries}.`
        );
      }
    );


    // ============================================
    // TEST 10: APPROVED LEAVE
    // ============================================

    await runCheck(
      "Approved leave is respected while the paired employee covers the slot",
      async () => {

        const employeeOnLeave = employees[0];

        const leaveDayEntries = await RosterEntry.find({
          rosterId: created.rosterId,

          employeeId: employeeOnLeave._id,

          workDate: new Date("2026-12-07T00:00:00.000Z")
        }).lean();

        assert(
          leaveDayEntries.length === 0,

          "Employee on approved leave was scheduled on Dec 7."
        );


        const matchingPair = employees[1];

        const pairEntries = await RosterEntry.countDocuments({
          rosterId: created.rosterId,

          employeeId: matchingPair._id,

          workDate: new Date("2026-12-07T00:00:00.000Z")
        });

        assert(
          pairEntries === 1,

          "The paired employee did not cover the Dec 7 slot."
        );
      }
    );


    // ============================================
    // TEST 11: DAILY AND WEEKLY HOURS
    // ============================================

    await runCheck(
      "No employee exceeds daily or weekly hour limits",
      async () => {

        const entries = await RosterEntry.find({
          rosterId: created.rosterId
        }).lean();

        const byEmployeeDay = new Map();

        const byEmployeeWeek = new Map();


        for (const entry of entries) {

          const employeeId = String(entry.employeeId);

          const day = new Date(entry.workDate)
            .toISOString()
            .slice(0, 10);

          const date = new Date(entry.workDate);

          const monday = new Date(
            Date.UTC(
              date.getUTCFullYear(),
              date.getUTCMonth(),
              date.getUTCDate()
            )
          );

          const dayOfWeek = monday.getUTCDay();

          monday.setUTCDate(
            monday.getUTCDate() - ((dayOfWeek + 6) % 7)
          );

          const week = monday.toISOString().slice(0, 10);

          const dayKey = `${employeeId}_${day}`;

          const weekKey = `${employeeId}_${week}`;


          byEmployeeDay.set(
            dayKey,
            (byEmployeeDay.get(dayKey) || 0) + entry.allocatedHours
          );

          byEmployeeWeek.set(
            weekKey,
            (byEmployeeWeek.get(weekKey) || 0) + entry.allocatedHours
          );
        }


        assert(
          [...byEmployeeDay.values()].every(hours => hours <= 8),

          "Daily hours exceeded 8."
        );

        assert(
          [...byEmployeeWeek.values()].every(hours => hours <= 40),

          "Weekly hours exceeded 40."
        );
      }
    );


    // ============================================
    // TEST 12: REST AND CONSECUTIVE WORKING DAYS
    // ============================================

    await runCheck(
      "Minimum 11-hour rest and six-consecutive-day limits are respected",
      async () => {

        const entries = await RosterEntry.find({
          rosterId: created.rosterId
        }).lean();

        const byEmployee = new Map();


        for (const entry of entries) {

          const key = String(entry.employeeId);

          if (!byEmployee.has(key)) {
            byEmployee.set(key, []);
          }


          const [startHour, startMinute] =
            entry.startTime.split(":").map(Number);

          const [endHour, endMinute] =
            entry.endTime.split(":").map(Number);


          const base = new Date(entry.workDate);

          const start = Date.UTC(
            base.getUTCFullYear(),
            base.getUTCMonth(),
            base.getUTCDate(),
            startHour,
            startMinute
          );

          let end = Date.UTC(
            base.getUTCFullYear(),
            base.getUTCMonth(),
            base.getUTCDate(),
            endHour,
            endMinute
          );


          if (end <= start) {
            end += 24 * 60 * 60 * 1000;
          }


          byEmployee.get(key).push({
            start,
            end,

            date: Date.UTC(
              base.getUTCFullYear(),
              base.getUTCMonth(),
              base.getUTCDate()
            )
          });
        }


        for (const employeeEntries of byEmployee.values()) {

          employeeEntries.sort(
            (a, b) => a.start - b.start
          );

          let consecutiveDays = 0;

          let previousDate = null;


          for (
            let index = 0;
            index < employeeEntries.length;
            index++
          ) {

            const current = employeeEntries[index];


            if (index > 0) {

              const restHours =
                (
                  current.start -
                  employeeEntries[index - 1].end
                ) /
                (60 * 60 * 1000);

              assert(
                restHours >= 11,

                `Found only ${restHours} hours of rest.`
              );
            }


            if (
              previousDate !== null &&
              current.date - previousDate === 24 * 60 * 60 * 1000
            ) {
              consecutiveDays++;
            } else {
              consecutiveDays = 1;
            }


            assert(
              consecutiveDays <= 6,

              "Employee worked more than six consecutive calendar days."
            );

            previousDate = current.date;
          }
        }
      }
    );


    // ============================================
    // TEST 13: ROSTER STATUS
    // ============================================

    await runCheck(
      "Roster remains in draft status",
      async () => {

        const roster = await Roster.findById(
          created.rosterId
        ).lean();

        assert(
          roster.status === "draft",

          `Expected draft status; got ${roster.status}.`
        );
      }
    );


    // ============================================
    // TEST 14: GENERATION SUMMARY
    // ============================================

    await runCheck(
      "Generation summary reports completed with no conflicts",
      async () => {

        assert(
          generationResult.generationStatus === "completed",

          `Expected completed; got ${generationResult.generationStatus}.`
        );

        assert(
          generationResult.success === true,

          "Expected success=true."
        );

        assert(
          generationResult.summary.totalConflicts === 0,

          `Expected 0 conflicts; got ${generationResult.summary.totalConflicts}.`
        );

        assert(
          generationResult.summary.failedEntryCreations === 0,

          "There were failed entry creations."
        );
      }
    );


    // ============================================
    // TEST 15: DUPLICATE GENERATION PREVENTION
    // ============================================

    await runCheck(
      "Second generation attempt is rejected to prevent duplicate entries",
      async () => {

        let rejected = false;

        try {

          await generateRosterWithEngine1(
            created.rosterId
          );

        } catch (error) {

          rejected = error.message.includes(
            "already contains entries"
          );
        }


        assert(
          rejected,

          "A second generation attempt was not rejected as expected."
        );


        const entryCount = await RosterEntry.countDocuments({
          rosterId: created.rosterId
        });

        assert(
          entryCount === EXPECTED_SLOTS,

          `Entry count changed after second attempt: ${entryCount}.`
        );
      }
    );


    // ============================================
    // FINAL SUMMARY
    // ============================================

    console.log(
      "\n========== ACCEPTANCE TEST SUMMARY =========="
    );

    console.log(`Passed: ${passed}`);

    console.log(`Failed: ${failed}`);

    console.log(`Expected staffing slots: ${EXPECTED_SLOTS}`);


    if (generationResult?.summary) {

      console.log(
        "Engine summary:",
        JSON.stringify(
          generationResult.summary,
          null,
          2
        )
      );
    }

    console.log(
      "=============================================\n"
    );

  } catch (error) {

    console.error(
      "❌ FULL-MONTH TEST COULD NOT COMPLETE:",
      error.message
    );

    failed++;

  } finally {

    try {

      await cleanup();

      console.log(
        "Temporary full-month test data cleaned up."
      );

    } catch (cleanupError) {

      console.error(
        "⚠️ Cleanup failed:",
        cleanupError.message
      );

      failed++;
    }


    await mongoose.disconnect();

    console.log(
      `FINAL RESULT: ${passed} passed, ${failed} failed.`
    );


    if (failed > 0) {
      process.exitCode = 1;
    }
  }
}


main();
