
import {
    validateReplacementAllocation
} from "./planValidationService.js";

// Convert an employee ID into a string.
const getId = (value) => {
    if (!value) return null;

    return value._id
        ? value._id.toString()
        : value.toString();
};

// Get Monday of the week for a given date.
const getWeekStart = (date) => {

    const result = new Date(date);

    result.setUTCHours(0, 0, 0, 0);

    const day = result.getUTCDay();

    const daysSinceMonday = (day + 6) % 7;

    result.setUTCDate(
        result.getUTCDate() - daysSinceMonday
    );

    return result;
};

const getDateKey = (date) => {
    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
        throw new Error("Invalid date provided.");
    }

    return parsedDate.toISOString().slice(0, 10);
};

// Check whether proposed shifts create more than 6 consecutive working days.
const getConsecutiveWorkingDaysConflicts = ({
    employeeId,
    proposedAllocations,
    existingEntries
}) => {
    const workingDates = new Set();

    // 1. Collect this employee's existing working dates.
    for (const entry of existingEntries) {
        if (
            getId(entry.employeeId) !== employeeId ||
            entry.status === "cancelled"
        ) {
            continue;
        }

        workingDates.add(getDateKey(entry.workDate));
    }

    // 2. Collect the proposed working dates.
    const proposedDates = new Set();

    for (const allocation of proposedAllocations) {
        const dateKey = getDateKey(allocation.workDate);

        workingDates.add(dateKey);
        proposedDates.add(dateKey);
    }

    // 3. Check the consecutive-day streak around each proposed date.
    for (const proposedDate of proposedDates) {
        const currentDate = new Date(
            `${proposedDate}T00:00:00.000Z`
        );

        let previousDays = 0;

        while (true) {
            currentDate.setUTCDate(
                currentDate.getUTCDate() - 1
            );

            const dateKey = currentDate.toISOString().slice(0, 10);

            if (!workingDates.has(dateKey)) {
                break;
            }

            previousDays++;
        }

        currentDate.setTime(
            new Date(`${proposedDate}T00:00:00.000Z`).getTime()
        );

        let nextDays = 0;

        while (true) {
            currentDate.setUTCDate(
                currentDate.getUTCDate() + 1
            );

            const dateKey = currentDate.toISOString().slice(0, 10);

            if (!workingDates.has(dateKey)) {
                break;
            }

            nextDays++;
        }

        const totalConsecutiveDays =
            previousDays + 1 + nextDays;

        if (totalConsecutiveDays > 6) {
            return [
                `Employee ${employeeId} cannot work more than 6 consecutive days.`
            ];
        }
    }

    return [];
};

// Convert a shift's date and time into actual timestamps.
// This also supports overnight shifts.
const getShiftInterval = (allocation) => {

    const startDate = new Date(allocation.workDate);

    const [startHour, startMinute] =
        allocation.startTime.split(":").map(Number);

    const [endHour, endMinute] =
        allocation.endTime.split(":").map(Number);

    const start = new Date(startDate);

    start.setUTCHours(
        startHour,
        startMinute,
        0,
        0
    );

    const end = new Date(startDate);

    end.setUTCHours(
        endHour,
        endMinute,
        0,
        0
    );

    // If the end time is earlier than or equal to
    // the start time, the shift ends the next day.
    if (end.getTime() <= start.getTime()) {
        end.setUTCDate(end.getUTCDate() + 1);
    }

    return {
        start: start.getTime(),
        end: end.getTime()
    };
};


// Check whether two shifts overlap.
const hasShiftOverlap = (first, second) => {

    return (
        first.start < second.end &&
        second.start < first.end
    );
};


// Calculate rest hours between two shifts.
const calculateRestHours = (first, second) => {

    const earlierShift =
        first.start <= second.start ? first : second;

    const laterShift =
        first.start <= second.start ? second : first;

    return (
        laterShift.start - earlierShift.end
    ) / (1000 * 60 * 60);
};


// Calculate the employee's projected weekly workload.
const calculateProjectedWeeklyWorkload = ({
    employee,
    allocation,
    existingEntries,
    totalProposedHours
}) => {

    const employeeId = getId(employee._id);

    const allocationWeek = getWeekStart(
        allocation.workDate
    );

    let existingHours = 0;

    // Calculate existing hours for this employee
    // in the same Monday-Sunday week.
    for (const entry of existingEntries) {

        if (
            getId(entry.employeeId) !== employeeId ||
            entry.status === "cancelled"
        ) {
            continue;
        }

        const entryWeek = getWeekStart(entry.workDate);

        if (
            entryWeek.getTime() === allocationWeek.getTime()
        ) {
            existingHours += Number(entry.allocatedHours) || 0;
        }
    }

    // Use combined proposed hours when available.
    const proposedHours =
        totalProposedHours ?? Number(allocation.allocatedHours);

    const projectedHours =
        existingHours + proposedHours;

    return {
        weekStart: allocationWeek.toISOString().slice(0, 10),
        existingHours,
        proposedHours,
        projectedHours,
        maximumWeeklyHours: employee.maxWeeklyHours
    };
};


// Evaluate one generated replacement plan.
export const evaluateReplacementPlan = ({
    plan,
    employees,
    assignments = [],
    availability = [],
    existingEntries = []
}) => {

    // Step 1: Validate input.
    if (!plan) {
        throw new Error("Replacement plan is required.");
    }

    if (!Array.isArray(plan.changes)) {
        throw new Error("Plan changes must be an array.");
    }

    if (!Array.isArray(employees)) {
        throw new Error("Employees must be provided as an array.");
    }

    // Step 2: Prepare evaluation results.
    const allocationResults = [];
    const conflicts = [];

    // Step 3: Check conflicts between proposed shifts.
    const proposedShiftsByEmployee = new Map();

    for (const change of plan.changes) {

        if (
            change.action !== "replace" ||
            !change.newAllocation
        ) {
            continue;
        }

        const allocation = change.newAllocation;

        const employeeId = getId(allocation.employeeId);

        if (!employeeId) {
            continue;
        }

        const shift = getShiftInterval(allocation);

        if (!proposedShiftsByEmployee.has(employeeId)) {
            proposedShiftsByEmployee.set(employeeId, []);
        }

        proposedShiftsByEmployee.get(employeeId).push({
            allocation,
            shift
        });
    }

    // Compare every pair of proposed shifts.
    for (const [employeeId, shifts] of proposedShiftsByEmployee) {

        for (let i = 0; i < shifts.length; i++) {

            for (let j = i + 1; j < shifts.length; j++) {

                const first = shifts[i];
                const second = shifts[j];

                // Check overlapping shifts.
                if (hasShiftOverlap(first.shift, second.shift)) {

                    conflicts.push(
                        `Employee ${employeeId} has overlapping proposed shifts.`
                    );

                    continue;
                }

                // Check minimum 11-hour rest.
                const restHours = calculateRestHours(
                    first.shift,
                    second.shift
                );

                if (restHours < 11) {

                    conflicts.push(
                        `Employee ${employeeId} has less than 11 hours of rest between proposed shifts.`
                    );
                }
            }
        }
    }

    // Check maximum 6 consecutive working days
    // across all proposed shifts for each employee.
    for (const [employeeId, shifts] of proposedShiftsByEmployee) {

        const consecutiveDayConflicts =
            getConsecutiveWorkingDaysConflicts({
                employeeId,
                proposedAllocations: shifts.map(
                    item => item.allocation
                ),
                existingEntries
            });

        conflicts.push(...consecutiveDayConflicts);
    }


    // Step 3: Calculate combined proposed hours
    // for each employee in each Monday-Sunday week.
    const proposedHoursByEmployeeWeek = new Map();

    for (const change of plan.changes) {

        if (
            change.action !== "replace" ||
            !change.newAllocation
        ) {
            continue;
        }

        const allocation = change.newAllocation;

        const employeeId = getId(allocation.employeeId);

        // Invalid allocation details will be handled
        // by the validation step below.
        if (!employeeId || !allocation.workDate) {
            continue;
        }

        const weekStart = getWeekStart(
            allocation.workDate
        );

        const key = `${employeeId}_${weekStart.getTime()}`;

        const proposedHours =
            Number(allocation.allocatedHours) || 0;

        const currentHours =
            proposedHoursByEmployeeWeek.get(key) || 0;

        proposedHoursByEmployeeWeek.set(
            key,
            currentHours + proposedHours
        );
    }

    // Check aggregate proposed daily hours for each employee.
    // Engine 1 eligibility sees existing shifts, while this additional check
    // catches multiple new shifts assigned to the same employee on one date.
    const proposedHoursByEmployeeDate = new Map();
    for (const change of plan.changes) {
        if (change.action !== "replace" || !change.newAllocation) continue;
        const allocation = change.newAllocation;
        const employeeId = getId(allocation.employeeId);
        if (!employeeId || !allocation.workDate) continue;
        const dateKey = getDateKey(allocation.workDate);
        const key = `${employeeId}_${dateKey}`;
        proposedHoursByEmployeeDate.set(
            key,
            (proposedHoursByEmployeeDate.get(key) || 0) + (Number(allocation.allocatedHours) || 0)
        );
    }

    for (const [key, proposedHours] of proposedHoursByEmployeeDate) {
        const separator = key.indexOf("_");
        const employeeId = key.slice(0, separator);
        const dateKey = key.slice(separator + 1);
        const employee = employees.find((item) => getId(item._id) === employeeId);
        if (!employee) continue;

        const existingDailyHours = existingEntries.reduce((total, entry) => {
            if (getId(entry.employeeId) !== employeeId || entry.status === "cancelled") return total;
            return getDateKey(entry.workDate) === dateKey
                ? total + (Number(entry.allocatedHours) || 0)
                : total;
        }, 0);

        const projectedDailyHours = existingDailyHours + proposedHours;
        if (projectedDailyHours > Number(employee.maxDailyHours)) {
            conflicts.push(`Employee ${employeeId} exceeds maximum daily hours after all proposed replacements.`);
        }
    }

    // Step 4: Check every change in the plan.
    for (const change of plan.changes) {

        // We currently support replacement changes only.
        if (change.action !== "replace") {

            conflicts.push(
                `Unsupported plan action: ${change.action}.`
            );

            continue;
        }

        if (!change.newAllocation) {

            conflicts.push(
                "Replacement change is missing its new allocation."
            );

            continue;
        }

        // Step 5: Validate the proposed replacement.
        const result = validateReplacementAllocation({
            allocation: change.newAllocation,
            employees,
            assignments,
            availability,
            existingEntries
        });

        allocationResults.push(result);

        // Step 6: Calculate combined workload
        // for valid replacement allocations.
        if (result.valid) {

            const employeeId = getId(
                change.newAllocation.employeeId
            );

            const employee = employees.find(
                item => getId(item._id) === employeeId
            );

            if (employee) {

                const weekStart = getWeekStart(
                    change.newAllocation.workDate
                );

                const key =
                    `${employeeId}_${weekStart.getTime()}`;

                const totalProposedHours =
                    proposedHoursByEmployeeWeek.get(key);

                const workload = calculateProjectedWeeklyWorkload({
                    employee,
                    allocation: change.newAllocation,
                    existingEntries,
                    totalProposedHours
                });

                result.workload = workload;

                // Check the combined weekly workload.
                if (
                    workload.projectedHours >
                    Number(workload.maximumWeeklyHours)
                ) {

                    result.valid = false;

                    result.reasons = result.reasons || [];

                    result.reasons.push(
                        "Employee exceeds maximum weekly hours after all proposed replacements."
                    );
                }
            }
        }

        // Step 7: Collect validation errors.
        if (!result.valid) {
            conflicts.push(...(result.reasons || []));
        }
    }

    // Step 8: Mark allocations invalid when
    // their employee has a proposed-shift conflict.
    for (const result of allocationResults) {

        const employeeId = getId(result.employeeId);

        if (!employeeId) {
            continue;
        }

        const hasEmployeeConflict = conflicts.some(
            conflict => conflict.includes(`Employee ${employeeId}`)
        );

        if (hasEmployeeConflict) {
            result.valid = false;
        }
    }

    // Step 9: Determine whether the complete plan is valid.
    const isValid =
        allocationResults.length > 0 &&
        conflicts.length === 0;

    // Step 9: Return evaluation results.
    return {
        planId: plan._id || null,
        planName: plan.planName || "Unnamed Plan",

        isValid,

        totalAllocations: allocationResults.length,

        validAllocations: allocationResults.filter(
            result => result.valid
        ).length,

        invalidAllocations: allocationResults.filter(
            result => !result.valid
        ).length,

        allocationResults,

        conflicts
    };
};


// Calculate the score of an evaluated plan.
export const calculatePlanScore = (evaluation) => {

    if (!evaluation) {
        throw new Error("Plan evaluation is required.");
    }

    // Invalid plans receive zero points.
    if (!evaluation.isValid) {
        return 0;
    }

    // Get workload information for valid allocations.
    const workloadResults = evaluation.allocationResults
        .filter(result => result.valid && result.workload);

    if (workloadResults.length === 0) {
        return 0;
    }

    // Count each employee-week only once.
    const uniqueWorkloads = new Map();

    for (const result of workloadResults) {

        const workload = result.workload;

        const employeeId = getId(result.employeeId);

        const key = employeeId
            ? `${employeeId}-${workload.weekStart}-${workload.projectedHours}-${workload.maximumWeeklyHours}-${workload.existingHours}`
            : `${workload.projectedHours}_${workload.maximumWeeklyHours}_${workload.existingHours}`;

        uniqueWorkloads.set(key, workload);
    }

    let totalWorkloadPercentage = 0;

    // Calculate each unique employee workload percentage.
    for (const workload of uniqueWorkloads.values()) {

        const maximumHours = Number(
            workload.maximumWeeklyHours
        );

        const projectedHours = Number(
            workload.projectedHours
        );

        if (
            !Number.isFinite(maximumHours) ||
            maximumHours <= 0 ||
            !Number.isFinite(projectedHours) ||
            projectedHours < 0
        ) {
            return 0;
        }

        const workloadPercentage =
            (projectedHours / maximumHours) * 100;

        totalWorkloadPercentage += workloadPercentage;
    }

    // Calculate average workload.
    const averageWorkloadPercentage =
        totalWorkloadPercentage / uniqueWorkloads.size;

    // Lower workload gives a higher plan score.
    const score = 100 - averageWorkloadPercentage;

    return Math.round(
        Math.max(0, Math.min(100, score))
    );
};


// Rank evaluated replacement plans.
export const rankReplacementPlans = (evaluatedPlans) => {

    if (!Array.isArray(evaluatedPlans)) {
        throw new Error("Evaluated plans must be an array.");
    }

    // Calculate scores and preserve original positions.
    const scoredPlans = evaluatedPlans.map((evaluation, index) => ({
        ...evaluation,
        score: calculatePlanScore(evaluation),
        originalIndex: index
    }));

    // Sort valid plans first, highest score first.
    scoredPlans.sort((first, second) => {

        if (first.score !== second.score) {
            return second.score - first.score;
        }

        return first.originalIndex - second.originalIndex;
    });

    // Assign ranks only to valid plans.
    let rank = 1;

    return scoredPlans.map(plan => {

        const { originalIndex, ...result } = plan;

        if (result.isValid) {
            result.rank = rank++;
            result.isRecommended = result.rank === 1;
        } else {
            result.rank = null;
            result.isRecommended = false;
        }

        return result;
    });
};
