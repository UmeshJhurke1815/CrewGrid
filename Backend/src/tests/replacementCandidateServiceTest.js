
import {
    findEligibleReplacementCandidates
} from "../services/redistribution/replacementCandidateService.js";

const testId = (value) => value.toString();

const employeeId1 = "EMP001";
const employeeId2 = "EMP002";
const brandId = "BRAND001";
const processId = "PROCESS001";

const slot = {
    slotNumber: 1,
    workDate: new Date("2026-12-15T00:00:00.000Z"),
    brandId,
    processId,
    startTime: "09:00",
    endTime: "17:00",
    allocatedHours: 8,
    crossesMidnight: false
};

const assignments = [
    {
        employeeId: employeeId1,
        brandId,
        processId,
        assignmentType: "primary",
        isActive: true,
        effectiveFrom: new Date("2026-01-01T00:00:00.000Z"),
        effectiveUntil: null
    },
    {
        employeeId: employeeId2,
        brandId,
        processId,
        assignmentType: "primary",
        isActive: true,
        effectiveFrom: new Date("2026-01-01T00:00:00.000Z"),
        effectiveUntil: null
    },
    {
        employeeId: "EMP003",
        brandId,
        processId,
        assignmentType: "primary",
        isActive: true,
        effectiveFrom: new Date("2026-01-01T00:00:00.000Z"),
        effectiveUntil: null
    },
    {
        employeeId: "EMP004",
        brandId,
        processId,
        assignmentType: "primary",
        isActive: true,
        effectiveFrom: new Date("2026-01-01T00:00:00.000Z"),
        effectiveUntil: null
    },
    {
        employeeId: "EMP005",
        brandId,
        processId,
        assignmentType: "primary",
        isActive: true,
        effectiveFrom: new Date("2026-01-01T00:00:00.000Z"),
        effectiveUntil: null
    },
    {
        employeeId: "EMP006",
        brandId,
        processId,
        assignmentType: "primary",
        isActive: true,
        effectiveFrom: new Date("2026-01-01T00:00:00.000Z"),
        effectiveUntil: null
    },
    {
        employeeId: "EMP007",
        brandId,
        processId,
        assignmentType: "primary",
        isActive: true,
        effectiveFrom: new Date("2026-01-01T00:00:00.000Z"),
        effectiveUntil: null
    },
    {
        employeeId: "EMP008",
        brandId,
        processId,
        assignmentType: "primary",
        isActive: true,
        effectiveFrom: new Date("2026-01-01T00:00:00.000Z"),
        effectiveUntil: null
    },
    {
        employeeId: "EMP009",
        brandId,
        processId,
        assignmentType: "primary",
        isActive: true,
        effectiveFrom: new Date("2026-01-01T00:00:00.000Z"),
        effectiveUntil: null
    },
    {
        employeeId: "EMP010",
        brandId,
        processId,
        assignmentType: "primary",
        isActive: true,
        effectiveFrom: new Date("2026-01-01T00:00:00.000Z"),
        effectiveUntil: null
    },
    {
        employeeId: "EMP011",
        brandId,
        processId,
        assignmentType: "primary",
        isActive: true,
        effectiveFrom: new Date("2026-01-01T00:00:00.000Z"),
        effectiveUntil: null
    },
    {
        employeeId: "EMP012",
        brandId,
        processId,
        assignmentType: "primary",
        isActive: true,
        effectiveFrom: new Date("2026-01-01T00:00:00.000Z"),
        effectiveUntil: null
    },
];

const employees = [
    {
        _id: employeeId1,
        fullName: "Eligible Employee",
        employmentStatus: "active",
        processCapabilities: [{ process: processId }],
        maxDailyHours: 8,
        maxWeeklyHours: 40
    },
    {
        _id: employeeId2,
        fullName: "Inactive Employee",
        employmentStatus: "inactive",
        processCapabilities: [{ process: processId }],
        maxDailyHours: 8,
        maxWeeklyHours: 40
    },
    {
        _id: "EMP003",
        fullName: "Unqualified Employee",
        employmentStatus: "active",
        processCapabilities: [
            { process: "PROCESS002" }
        ],
        maxDailyHours: 8,
        maxWeeklyHours: 40
    },
    {
        _id: "EMP004",
        fullName: "Employee On Leave",
        employmentStatus: "active",
        processCapabilities: [{ process: processId }],
        maxDailyHours: 8,
        maxWeeklyHours: 40
    },
    {
        _id: "EMP005",
        fullName: "Employee On Weekly Off",
        employmentStatus: "active",
        processCapabilities: [{ process: processId }],
        maxDailyHours: 8,
        maxWeeklyHours: 40
    },
    {
        _id: "EMP006",
        fullName: "Employee With Overlapping Shift",
        employmentStatus: "active",
        processCapabilities: [{ process: processId }],
        maxDailyHours: 16,
        maxWeeklyHours: 60
    },
    {
        _id: "EMP007",
        fullName: "Employee With Insufficient Rest",
        employmentStatus: "active",
        processCapabilities: [{ process: processId }],
        maxDailyHours: 24,
        maxWeeklyHours: 100
    },
    {
        _id: "EMP008",
        fullName: "Employee Exceeding Daily Limit",
        employmentStatus: "active",
        processCapabilities: [{ process: processId }],
        maxDailyHours: 8,
        maxWeeklyHours: 40
    },
    {
        _id: "EMP009",
        fullName: "Employee Exceeding Weekly Limit",
        employmentStatus: "active",
        processCapabilities: [{ process: processId }],
        maxDailyHours: 16,
        maxWeeklyHours: 40
    },
    {
        _id: "EMP010",
        fullName: "Employee Exceeding Consecutive Days",
        employmentStatus: "active",
        processCapabilities: [{ process: processId }],
        maxDailyHours: 8,
        maxWeeklyHours: 40
    },
    {
        _id: "EMP011",
        fullName: "Candidate ranking by workload",
        employmentStatus: "active",
        processCapabilities: [{ process: processId }],
        maxDailyHours: 16,
        maxWeeklyHours: 40
    },
    {
        _id: "EMP012",
        fullName: "Candidate ranking by workload",
        employmentStatus: "active",
        processCapabilities: [{ process: processId }],
        maxDailyHours: 16,
        maxWeeklyHours: 40
    },

];

const result = findEligibleReplacementCandidates({
    employees,
    slot,
    assignments,
    availability: [
        {
            employeeId: "EMP004",
            availabilityType: "leave",
            startDate: new Date("2026-12-15T00:00:00.000Z"),
            endDate: new Date("2026-12-15T00:00:00.000Z"),
            isFullDay: true,
            status: "approved"
        },
        {
            employeeId: "EMP005",
            availabilityType: "weekly_off",
            daysOfWeek: [2],
            startDate: new Date("2026-12-01T00:00:00.000Z"),
            endDate: new Date("2026-12-31T00:00:00.000Z"),
            isFullDay: true,
            status: "approved"
        }
    ],
    existingEntries: [
        {
            employeeId: "EMP006",
            workDate: new Date("2026-12-15T00:00:00.000Z"),
            startTime: "10:00",
            endTime: "18:00",
            allocatedHours: 8,
            status: "scheduled",
            crossesMidnight: false
        },
        {
            employeeId: "EMP007",
            workDate: new Date("2026-12-15T00:00:00.000Z"),
            startTime: "00:00",
            endTime: "08:00",
            allocatedHours: 8,
            status: "scheduled",
            crossesMidnight: false
        },
        {
            employeeId: "EMP008",
            workDate: new Date("2026-12-15T00:00:00.000Z"),
            startTime: "00:00",
            endTime: "04:00",
            allocatedHours: 4,
            status: "scheduled",
            crossesMidnight: false
        },
        {
            employeeId: "EMP009",
            workDate: new Date("2026-12-14T00:00:00.000Z"),
            startTime: "00:00",
            endTime: "08:00",
            allocatedHours: 36,
            status: "scheduled",
            crossesMidnight: false
        },
        ...Array.from({ length: 6 }, (_, index) => ({
            employeeId: "EMP010",
            workDate: new Date(
                Date.UTC(2026, 11, 9 + index)
            ),
            startTime: "09:00",
            endTime: "17:00",
            allocatedHours: 8,
            status: "scheduled",
            crossesMidnight: false
        })),
        {
            employeeId: "EMP011",
            workDate: new Date("2026-12-14T00:00:00.000Z"),
            startTime: "00:00",
            endTime: "08:00",
            allocatedHours: 24,
            status: "scheduled"
        },
        {
            employeeId: "EMP012",
            workDate: new Date("2026-12-14T00:00:00.000Z"),
            startTime: "00:00",
            endTime: "08:00",
            allocatedHours: 8,
            status: "scheduled"
        }
    ]
});

console.log("\nReplacement Candidate Service Tests\n");

console.log("Test 1: Active qualified employee");

if (
    result.candidates.some(
        (candidate) =>
            testId(candidate.employee._id) === employeeId1
    )
) {
    console.log("PASSED: Active qualified employee identified.");
} else {
    console.log("FAILED: Active qualified employee was not identified.");
}

console.log("\nTest 2: Inactive employee");

if (
    result.rejectedEmployees.some(
        (employee) => testId(employee.employeeId) === employeeId2
    )
) {
    console.log("PASSED: Inactive employee rejected.");
} else {
    console.log("FAILED: Inactive employee was not rejected.");
}

console.log("\nTest 3: Missing process capability");

if (
    result.rejectedEmployees.some(
        (employee) => testId(employee.employeeId) === "EMP003"
    )
) {
    console.log("PASSED: Employee without required process capability rejected.");
} else {
    console.log("FAILED: Employee without required process capability was accepted.");
}

console.log("\nTest 4: Employee with approved leave");

if (
    result.rejectedEmployees.some(
        (employee) => testId(employee.employeeId) === "EMP004"
    )
) {
    console.log("PASSED: Employee with approved leave rejected.");
} else {
    console.log("FAILED: Employee with approved leave was accepted.");
}

console.log("\nTest 5: Employee with approved weekly off");

if (
    result.rejectedEmployees.some(
        (employee) => testId(employee.employeeId) === "EMP005"
    )
) {
    console.log("PASSED: Employee with weekly off rejected.");
} else {
    console.log("FAILED: Employee with weekly off was accepted.");
}

console.log("\nTest 6: Employee with overlapping shift");

if (
    result.rejectedEmployees.some(
        (employee) => testId(employee.employeeId) === "EMP006"
    )
) {
    console.log("PASSED: Employee with overlapping shift rejected.");
} else {
    console.log("FAILED: Employee with overlapping shift was accepted.");
}

console.log("\nTest 7: Minimum 11-hour rest");

if (
    result.rejectedEmployees.some(
        (employee) => testId(employee.employeeId) === "EMP007"
    )
) {
    console.log("PASSED: Employee with insufficient rest rejected.");
} else {
    console.log("FAILED: Employee with insufficient rest was accepted.");
}


console.log("\nTest 8: Daily working-hour limit");

if (
    result.rejectedEmployees.some(
        (employee) => testId(employee.employeeId) === "EMP008"
    )
) {
    console.log("PASSED: Employee exceeding daily hours rejected.");
} else {
    console.log("FAILED: Employee exceeding daily hours was accepted.");
}

console.log("\nTest 9: Weekly working-hour limit");

if (
    result.rejectedEmployees.some(
        (employee) => testId(employee.employeeId) === "EMP009"
    )
) {
    console.log("PASSED: Employee exceeding weekly hours rejected.");
} else {
    console.log("FAILED: Employee exceeding weekly hours was accepted.");
}

console.log("\nTest 10: Maximum 6 consecutive working days");

if (
    result.rejectedEmployees.some(
        (employee) => testId(employee.employeeId) === "EMP010"
    )
) {
    console.log("PASSED: Employee exceeding 6 consecutive days rejected.");
} else {
    console.log("FAILED: Employee exceeding 6 consecutive days was accepted.");
}

console.log("\nTest 11: Candidate ranking by workload");

const rankingIsCorrect =
    result.candidates.length === 3 &&
    testId(result.candidates[0].employee._id) === employeeId1 &&
    testId(result.candidates[1].employee._id) === "EMP012" &&
    testId(result.candidates[2].employee._id) === "EMP011" &&
    result.candidates[1].workload.weeklyHours === 8 &&
    result.candidates[2].workload.weeklyHours === 24;

if (rankingIsCorrect) {
    console.log("PASSED: Candidates ranked by lowest weekly workload.");
} else {
    console.log("FAILED: Candidate ranking is incorrect.");
}

console.log(
    result.candidates.map((candidate) => ({
        employeeId: testId(candidate.employee._id),
        name: candidate.employee.fullName,
        weeklyHours: candidate.workload.weeklyHours
    }))
);

console.log("\nSummary:");
console.log(result.summary);
