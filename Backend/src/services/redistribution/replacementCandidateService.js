
import {
    checkEmployeeEligibility
} from "../roster/employeeEligibilityService.js";

// Convert a date into YYYY-MM-DD format.
const getDateKey = (date) => {
    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
        throw new Error("Invalid date provided.");
    }

    return parsedDate.toISOString().slice(0, 10);
};

// Get the Monday of the employee's working week.
const getWeekStart = (date) => {
    const result = new Date(
        `${getDateKey(date)}T00:00:00.000Z`
    );

    const day = result.getUTCDay();
    const daysSinceMonday = (day + 6) % 7;

    result.setUTCDate(
        result.getUTCDate() - daysSinceMonday
    );

    return result.getTime();
};

// Calculate the employee's current workload.
const getEmployeeWorkload = ({
    employeeId,
    workDate,
    existingEntries
}) => {
    const dateKey = getDateKey(workDate);
    const weekStart = getWeekStart(workDate);

    let dailyHours = 0;
    let weeklyHours = 0;

    for (const entry of existingEntries) {
        const entryEmployeeId = String(
            entry.employeeId?._id || entry.employeeId
        );

        if (
            entryEmployeeId !== String(employeeId) ||
            entry.status === "cancelled"
        ) {
            continue;
        }

        const entryDate = getDateKey(entry.workDate);
        const entryHours = Number(entry.allocatedHours) || 0;

        if (entryDate === dateKey) {
            dailyHours += entryHours;
        }

        if (
            getWeekStart(entry.workDate) === weekStart
        ) {
            weeklyHours += entryHours;
        }
    }

    return {
        dailyHours,
        weeklyHours
    };
};

// Find all employees who can replace the absent employee.
export const findEligibleReplacementCandidates = ({
    employees,
    slot,
    assignments = [],
    availability = [],
    existingEntries = []
}) => {

    if (!Array.isArray(employees)) {
        throw new Error("Employees must be an array.");
    }

    if (!slot) {
        throw new Error("Replacement shift details are required.");
    }

    if (!Array.isArray(assignments)) {
        throw new Error("Assignments must be an array.");
    }

    if (!Array.isArray(availability)) {
        throw new Error("Availability must be an array.");
    }

    if (!Array.isArray(existingEntries)) {
        throw new Error("Existing entries must be an array.");
    }

    const candidates = [];
    const rejectedEmployees = [];

    // Check every employee against Engine 1 eligibility rules.
    for (const employee of employees) {

        const eligibility = checkEmployeeEligibility({
            employee,
            slot,
            assignments,
            availability,
            existingEntries
        });

        if (eligibility.eligible) {

            const workload = getEmployeeWorkload({
                employeeId: employee._id,
                workDate: slot.workDate,
                existingEntries
            });

            candidates.push({
                employee,
                workload
            });

        } else {

            rejectedEmployees.push({
                employeeId: employee._id,
                employeeName: employee.fullName,
                reasons: eligibility.reasons
            });

        }
    }

    // Prefer employees with the lowest weekly workload.
    // If weekly hours are equal, compare daily hours.
    candidates.sort((first, second) => {

        if (
            first.workload.weeklyHours !==
            second.workload.weeklyHours
        ) {
            return (
                first.workload.weeklyHours -
                second.workload.weeklyHours
            );
        }

        if (
            first.workload.dailyHours !==
            second.workload.dailyHours
        ) {
            return (
                first.workload.dailyHours -
                second.workload.dailyHours
            );
        }

        return String(first.employee._id).localeCompare(
            String(second.employee._id)
        );
    });

    return {
        candidates,
        rejectedEmployees,

        summary: {
            totalEmployees: employees.length,
            eligibleEmployees: candidates.length,
            rejectedEmployees: rejectedEmployees.length
        }
    };
};
