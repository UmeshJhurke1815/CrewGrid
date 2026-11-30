
import {
    evaluateReplacementPlan,
    calculatePlanScore,
    rankReplacementPlans
} from "../services/redistribution/planEvaluationService.js";

const testResults = [];

const runTest = (name, testFunction) => {
    try {
        testFunction();

        testResults.push(true);
        console.log(`PASSED: ${name}`);

    } catch (error) {
        testResults.push(false);
        console.log(`FAILED: ${name}`);
        console.log(error.message);
    }
};

// Helper: Create a plan with workload information.
const createTestPlan = (
    planName,
    isValid,
    projectedHours = 20
) => ({
    planName,
    isValid,

    allocationResults: isValid
        ? [
            {
                valid: true,
                workload: {
                    projectedHours,
                    maximumWeeklyHours: 40
                }
            }
        ]
        : []
});


// Test 1: Lower workload receives the expected score.
runTest("Lower workload receives a higher score", () => {

    const score = calculatePlanScore({
        isValid: true,
        allocationResults: [
            {
                valid: true,
                workload: {
                    projectedHours: 20,
                    maximumWeeklyHours: 40
                }
            }
        ]
    });

    if (score !== 50) {
        throw new Error(`Expected 50, received ${score}`);
    }
});

// Test 2: Invalid plan receives zero points.
runTest("Invalid plan receives zero points", () => {

    const score = calculatePlanScore({
        isValid: false,
        allocationResults: []
    });

    if (score !== 0) {
        throw new Error(`Expected 0, received ${score}`);
    }
});

// Test 3: Lower projected workload gets a higher score.
runTest("Lower projected workload gets a higher score", () => {

    const lowWorkloadScore = calculatePlanScore({
        isValid: true,
        allocationResults: [
            {
                valid: true,
                workload: {
                    projectedHours: 20,
                    maximumWeeklyHours: 40
                }
            }
        ]
    });

    const highWorkloadScore = calculatePlanScore({
        isValid: true,
        allocationResults: [
            {
                valid: true,
                workload: {
                    projectedHours: 35,
                    maximumWeeklyHours: 40
                }
            }
        ]
    });

    if (lowWorkloadScore <= highWorkloadScore) {
        throw new Error(
            "Lower workload should receive a higher score."
        );
    }
});

// Test 4: Full weekly capacity receives zero points.
runTest("Full weekly capacity receives zero points", () => {

    const score = calculatePlanScore({
        isValid: true,
        allocationResults: [
            {
                valid: true,
                workload: {
                    projectedHours: 40,
                    maximumWeeklyHours: 40
                }
            }
        ]
    });

    if (score !== 0) {
        throw new Error(`Expected 0, received ${score}`);
    }
});


// Test 5: Best valid plan gets rank 1.
runTest("Best valid plan gets rank 1", () => {

    const plans = [
        createTestPlan("Plan A", true, 30),
        createTestPlan("Plan B", true, 10)
    ];

    const ranked = rankReplacementPlans(plans);

    if (ranked[0].planName !== "Plan B") {
        throw new Error(
            "Lowest workload plan should rank first."
        );
    }

    if (ranked[0].rank !== 1) {
        throw new Error("First plan should have rank 1.");
    }

    if (!ranked[0].isRecommended) {
        throw new Error("First plan should be recommended.");
    }
});

// Test 6: Invalid plans are not ranked.
runTest("Invalid plans are not ranked", () => {

    const plans = [
        createTestPlan("Plan A", false),
        createTestPlan("Plan B", true, 20)
    ];

    const ranked = rankReplacementPlans(plans);

    const invalidPlan = ranked.find(
        plan => plan.planName === "Plan A"
    );

    if (invalidPlan.rank !== null) {
        throw new Error("Invalid plan should have no rank.");
    }

    if (invalidPlan.isRecommended) {
        throw new Error(
            "Invalid plan cannot be recommended."
        );
    }
});

// Test 7: Valid plans appear before invalid plans.
runTest("Valid plans appear before invalid plans", () => {

    const plans = [
        createTestPlan("Invalid", false),
        createTestPlan("Valid", true, 20)
    ];

    const ranked = rankReplacementPlans(plans);

    if (ranked[0].planName !== "Valid") {
        throw new Error(
            "Valid plan should appear first."
        );
    }
});

// Test 8: Only one plan is recommended.
runTest("Only one plan is recommended", () => {

    const plans = [
        createTestPlan("Plan A", true, 30),
        createTestPlan("Plan B", true, 10),
        createTestPlan("Plan C", false)
    ];

    const ranked = rankReplacementPlans(plans);

    const recommendedPlans = ranked.filter(
        plan => plan.isRecommended
    );

    if (recommendedPlans.length !== 1) {
        throw new Error(
            "Exactly one plan should be recommended."
        );
    }

    if (recommendedPlans[0].planName !== "Plan B") {
        throw new Error(
            "Lowest workload plan should be recommended."
        );
    }
});


// Test employee data.
const testEmployee = {
    _id: "EMP001",
    fullName: "Test Employee",
    employmentStatus: "active",
    maxDailyHours: 8,
    maxWeeklyHours: 40,

    processCapabilities: [
        {
            process: "PROCESS001",
            proficiency: "intermediate"
        }
    ]
};

// Test replacement allocation.
const testAllocation = {
    employeeId: "EMP001",
    brandId: "BRAND001",
    processId: "PROCESS001",
    workDate: new Date("2098-01-15T00:00:00.000Z"),
    shiftName: "Morning Shift",
    startTime: "09:00",
    endTime: "17:00",
    allocatedHours: 8
};

// Test employee assignment.
const testAssignment = {
    employeeId: "EMP001",
    brandId: "BRAND001",
    processId: "PROCESS001",
    assignmentType: "primary",
    isActive: true,
    effectiveFrom: new Date("2098-01-01T00:00:00.000Z"),
    effectiveUntil: new Date("2098-01-31T00:00:00.000Z")
};


// Test 9: Valid replacement plan.
runTest("Valid replacement plan is accepted", () => {

    const result = evaluateReplacementPlan({
        plan: {
            _id: "PLAN001",
            planName: "Valid Plan",
            changes: [
                {
                    action: "replace",
                    newAllocation: testAllocation
                }
            ]
        },

        employees: [testEmployee],
        assignments: [testAssignment]
    });

    if (!result.isValid) {
        throw new Error(result.conflicts.join(", "));
    }
});

// Test 10: Inactive replacement employee.
runTest("Inactive replacement plan is rejected", () => {

    const inactiveEmployee = {
        ...testEmployee,
        employmentStatus: "inactive"
    };

    const result = evaluateReplacementPlan({
        plan: {
            planName: "Inactive Plan",
            changes: [
                {
                    action: "replace",
                    newAllocation: testAllocation
                }
            ]
        },

        employees: [inactiveEmployee],
        assignments: [testAssignment]
    });

    if (result.isValid) {
        throw new Error(
            "Inactive employee was accepted."
        );
    }

    if (result.invalidAllocations !== 1) {
        throw new Error(
            "Invalid allocation count should be 1."
        );
    }
});

// Test 11: Missing replacement allocation.
runTest("Missing replacement allocation is detected", () => {

    const result = evaluateReplacementPlan({
        plan: {
            planName: "Missing Allocation Plan",
            changes: [
                {
                    action: "replace",
                    newAllocation: null
                }
            ]
        },

        employees: [testEmployee],
        assignments: [testAssignment]
    });

    if (result.isValid) {
        throw new Error(
            "Plan with missing allocation was accepted."
        );
    }

    if (result.conflicts.length === 0) {
        throw new Error(
            "Expected a missing-allocation conflict."
        );
    }
});


// Test 12: Combined proposed shifts exceed weekly capacity.
runTest(
    "Multiple proposed shifts exceeding weekly hours are rejected",
    () => {

        // Employee already has 16 hours this week.
        const employeeWith24HourLimit = {
            ...testEmployee,
            maxWeeklyHours: 24
        };

        const existingEntries = [
            {
                employeeId: "EMP001",
                workDate: new Date("2098-01-13T00:00:00.000Z"),
                startTime: "09:00",
                endTime: "17:00",
                allocatedHours: 8,
                status: "scheduled"
            },
            {
                employeeId: "EMP001",
                workDate: new Date("2098-01-14T00:00:00.000Z"),
                startTime: "09:00",
                endTime: "17:00",
                allocatedHours: 8,
                status: "scheduled"
            }
        ];

        // First proposed shift: 8 hours on Thursday.
        const firstAllocation = {
            ...testAllocation,
            workDate: new Date("2098-01-15T00:00:00.000Z")
        };

        // Second proposed shift: 8 hours on Friday.
        const secondAllocation = {
            ...testAllocation,
            workDate: new Date("2098-01-16T00:00:00.000Z")
        };

        const result = evaluateReplacementPlan({

            plan: {
                planName: "Combined Weekly Capacity Plan",

                changes: [
                    {
                        action: "replace",
                        newAllocation: firstAllocation
                    },
                    {
                        action: "replace",
                        newAllocation: secondAllocation
                    }
                ]
            },

            employees: [employeeWith24HourLimit],
            assignments: [testAssignment],
            existingEntries
        });

        // Existing 16 + proposed 8 + proposed 8 = 32.
        if (result.isValid) {
            throw new Error(
                "Plan exceeding weekly capacity was accepted."
            );
        }

        if (result.invalidAllocations !== 2) {
            throw new Error(
                `Expected 2 invalid allocations, received ${result.invalidAllocations}.`
            );
        }

        const hasWeeklyCapacityConflict = result.conflicts.some(
            conflict => conflict.includes("maximum weekly hours")
        );

        if (!hasWeeklyCapacityConflict) {
            throw new Error(
                "Expected a combined weekly-hours conflict."
            );
        }

        console.log(
            "Verified: 16 existing + 16 proposed = 32 hours, limit = 24."
        );
    }
);


// Test 13: Overlapping proposed shifts are rejected.
runTest("Overlapping proposed shifts are rejected", () => {

    const firstAllocation = {
        ...testAllocation,
        workDate: new Date("2098-01-15T00:00:00.000Z"),
        startTime: "09:00",
        endTime: "17:00",
        allocatedHours: 8
    };

    const secondAllocation = {
        ...testAllocation,
        workDate: new Date("2098-01-15T00:00:00.000Z"),
        startTime: "13:00",
        endTime: "21:00",
        allocatedHours: 8
    };

    const result = evaluateReplacementPlan({

        plan: {
            planName: "Overlapping Shifts Plan",

            changes: [
                {
                    action: "replace",
                    newAllocation: firstAllocation
                },
                {
                    action: "replace",
                    newAllocation: secondAllocation
                }
            ]
        },

        employees: [testEmployee],
        assignments: [testAssignment]
    });

    if (result.isValid) {
        throw new Error(
            "Plan with overlapping shifts was accepted."
        );
    }

    if (result.invalidAllocations !== 2) {
        throw new Error(
            `Expected 2 invalid allocations, received ${result.invalidAllocations}.`
        );
    }

    const hasOverlapConflict = result.conflicts.some(
        conflict => conflict.includes("overlapping proposed shifts")
    );

    if (!hasOverlapConflict) {
        throw new Error(
            "Expected an overlapping-shifts conflict."
        );
    }
});


// Test 14: Less than 11 hours of rest is rejected.
runTest("Less than 11 hours between proposed shifts is rejected", () => {

    const firstAllocation = {
        ...testAllocation,
        workDate: new Date("2098-01-15T00:00:00.000Z"),
        startTime: "09:00",
        endTime: "17:00",
        allocatedHours: 8
    };

    const secondAllocation = {
        ...testAllocation,
        workDate: new Date("2098-01-16T00:00:00.000Z"),
        startTime: "01:00",
        endTime: "09:00",
        allocatedHours: 8
    };

    const result = evaluateReplacementPlan({

        plan: {
            planName: "Insufficient Rest Plan",

            changes: [
                {
                    action: "replace",
                    newAllocation: firstAllocation
                },
                {
                    action: "replace",
                    newAllocation: secondAllocation
                }
            ]
        },

        employees: [testEmployee],
        assignments: [testAssignment]
    });

    if (result.isValid) {
        throw new Error(
            "Plan with insufficient rest was accepted."
        );
    }

    if (result.invalidAllocations !== 2) {
        throw new Error(
            `Expected 2 invalid allocations, received ${result.invalidAllocations}.`
        );
    }

    const hasRestConflict = result.conflicts.some(
        conflict => conflict.includes("less than 11 hours of rest")
    );

    if (!hasRestConflict) {
        throw new Error(
            "Expected an insufficient-rest conflict."
        );
    }
});

// Test 15: More than 6 consecutive working days are rejected.
runTest(
    "More than 6 consecutive working days are rejected",
    () => {

        const employeeWith80HourLimit = {
            ...testEmployee,
            maxWeeklyHours: 80
        };

        // Existing shifts: Monday to Thursday.
        const existingEntries = [
            "2098-01-13",
            "2098-01-14",
            "2098-01-15",
            "2098-01-16"
        ].map(date => ({
            employeeId: "EMP001",
            workDate: new Date(`${date}T00:00:00.000Z`),
            startTime: "09:00",
            endTime: "17:00",
            allocatedHours: 8,
            status: "scheduled"
        }));

        // Proposed shifts: Friday, Saturday and Sunday.
        const proposedAllocations = [
            "2098-01-17",
            "2098-01-18",
            "2098-01-19"
        ].map(date => ({
            ...testAllocation,
            workDate: new Date(`${date}T00:00:00.000Z`)
        }));

        const result = evaluateReplacementPlan({

            plan: {
                planName: "Seven Consecutive Days Plan",

                changes: proposedAllocations.map(allocation => ({
                    action: "replace",
                    newAllocation: allocation
                }))
            },

            employees: [employeeWith80HourLimit],
            assignments: [testAssignment],
            existingEntries
        });

        if (result.isValid) {
            throw new Error(
                "Plan with 7 consecutive working days was accepted."
            );
        }

        if (result.invalidAllocations !== 3) {
            throw new Error(
                `Expected 3 invalid allocations, received ${result.invalidAllocations}.`
            );
        }

        const hasConsecutiveDaysConflict = result.conflicts.some(
            conflict => conflict.includes("more than 6 consecutive days")
        );

        if (!hasConsecutiveDaysConflict) {
            throw new Error(
                "Expected a maximum 6 consecutive working days conflict."
            );
        }
    }
);

// Test 16: Same employee workload in different weeks is counted separately.
runTest(
    "Same employee workloads in different weeks are counted separately",
    () => {

        const score = calculatePlanScore({
            isValid: true,

            allocationResults: [
                {
                    employeeId: "EMP001",
                    valid: true,
                    workload: {
                        weekStart: "2098-01-12",
                        existingHours: 0,
                        projectedHours: 20,
                        maximumWeeklyHours: 40
                    }
                },
                {
                    employeeId: "EMP001",
                    valid: true,
                    workload: {
                        weekStart: "2098-01-19",
                        existingHours: 0,
                        projectedHours: 20,
                        maximumWeeklyHours: 40
                    }
                }
            ]
        });

        // Both weeks must be counted.
        // Week 1: 20 / 40 = 50%
        // Week 2: 20 / 40 = 50%
        // Average workload = 50%
        // Score = 100 - 50 = 50

        if (score !== 50) {
            throw new Error(
                `Expected 50, received ${score}`
            );
        }
    }
);



// Final test summary.
const passed = testResults.filter(Boolean).length;
const failed = testResults.length - passed;

console.log("\nPLAN EVALUATION TEST SUMMARY");
console.log("----------------------------");
console.log(`Total Tests: ${testResults.length}`);
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);

if (failed > 0) {
    process.exitCode = 1;
} else {
    console.log("\nALL TESTS PASSED!");
}
