import { RosterChangePlan } from "../../models/index.js";

const getReferenceId = (value) => {
    if (!value) return null;
    return value._id ? value._id : value;
};

const findPrimaryAssignment = ({
    employeeId,
    brandId,
    processId,
    workDate,
    assignments
}) => {
    const rosterDate = new Date(workDate);

    return assignments.find((assignment) =>
        getReferenceId(assignment.employeeId).toString() === getReferenceId(employeeId).toString() &&
        getReferenceId(assignment.brandId).toString() === getReferenceId(brandId).toString() &&
        getReferenceId(assignment.processId).toString() === getReferenceId(processId).toString() &&
        assignment.assignmentType === "primary" &&
        assignment.isActive === true &&
        new Date(assignment.effectiveFrom) <= rosterDate &&
        (!assignment.effectiveUntil || new Date(assignment.effectiveUntil) >= rosterDate)
    );
};

const createAllocation = ({ entry, candidate, assignments }) => {
    const employee = candidate.employee;
    const assignment = findPrimaryAssignment({
        employeeId: employee._id,
        brandId: entry.brandId,
        processId: entry.processId,
        workDate: entry.workDate,
        assignments
    });

    if (!assignment) return null;

    return {
        action: "replace",
        rosterEntryId: entry._id,
        newAllocation: {
            employeeId: employee._id,
            brandId: entry.brandId,
            processId: entry.processId,
            assignmentId: assignment._id,
            workDate: entry.workDate,
            shiftName: entry.shiftName,
            startTime: entry.startTime,
            endTime: entry.endTime,
            crossesMidnight: entry.crossesMidnight ?? (entry.endTime < entry.startTime),
            allocatedHours: entry.allocatedHours,
            allocationType: "replacement"
        },
        reason: "Original employee is unavailable."
    };
};

/**
 * Generate complete alternative plans for all affected entries.
 * Each saved plan is a complete combination, never a partial subset.
 * The legacy single-entry arguments remain supported for existing tests/callers.
 */
export const generateReplacementPlans = async ({
    changeRequest,
    affectedEntry,
    candidates,
    rosterVersion,
    rosterRevision,
    assignments = [],
    affectedEntries,
    candidateOptionsByEntry,
    maxPlans = 100
}) => {
    if (!changeRequest) {
        throw new Error("Change request is required.");
    }
    if (!Number.isInteger(rosterVersion) || rosterVersion < 1) {
        throw new Error("A valid roster version is required.");
    }
    if (!Number.isInteger(rosterRevision) || rosterRevision < 1) {
        throw new Error("A valid roster revision is required.");
    }
    if (!Number.isInteger(maxPlans) || maxPlans < 1) {
        throw new Error("Maximum generated plans must be a positive integer.");
    }

    const entries = Array.isArray(affectedEntries) && affectedEntries.length
        ? affectedEntries
        : affectedEntry ? [affectedEntry] : [];

    if (!entries.length) {
        throw new Error("At least one affected roster entry is required.");
    }

    const requestId = getReferenceId(changeRequest._id);
    const rosterId = getReferenceId(changeRequest.rosterId);
    if (!requestId || !rosterId) {
        throw new Error("Change request and roster IDs are required.");
    }

    const optionsByEntry = entries.map((entry) => {
        const options = candidateOptionsByEntry
            ? candidateOptionsByEntry.get(String(entry._id)) || []
            : (candidates || []).map((candidate) => ({ candidate, assignments }));

        return options
            .map((option) => {
                const candidate = option.candidate || option;
                const slotAssignments = option.assignments || assignments;
                const change = createAllocation({
                    entry,
                    candidate,
                    assignments: slotAssignments
                });
                return change ? { change, candidate } : null;
            })
            .filter(Boolean);
    });

    // A complete plan must replace every affected entry.
    if (optionsByEntry.some((options) => options.length === 0)) {
        return [];
    }

    // Build a bounded Cartesian product so plan generation cannot explode
    // exponentially when many employees are eligible for many shifts.
    const combinations = [];
    const buildCombinations = (entryIndex, selected) => {
        if (combinations.length >= maxPlans) return;
        if (entryIndex === optionsByEntry.length) {
            combinations.push([...selected]);
            return;
        }

        for (const option of optionsByEntry[entryIndex]) {
            if (combinations.length >= maxPlans) break;
            selected.push(option);
            buildCombinations(entryIndex + 1, selected);
            selected.pop();
        }
    };
    buildCombinations(0, []);

    const planDocuments = combinations.map((combination, index) => {
        const changes = combination.map((item) => item.change);
        const names = combination.map((item) => item.candidate.employee.fullName);
        return {
            changeRequestId: requestId,
            rosterId,
            planName: `Complete Replacement Plan ${index + 1}`,
            description: `Replace all ${entries.length} affected roster entries. Replacement employees: ${names.join(", ")}.`,
            changes,
            conflicts: [],
            unfilledSlots: [],
            score: 0,
            rank: null,
            isRecommended: false,
            rosterVersionAtGeneration: rosterVersion,
            rosterRevisionAtGeneration: rosterRevision,
            status: "generated"
        };
    });

    return RosterChangePlan.insertMany(planDocuments);
};