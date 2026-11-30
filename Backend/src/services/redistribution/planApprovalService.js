import mongoose from "mongoose";

import {
    User,
    Employee,
    Pod,
    Roster,
    RosterEntry,
    Assignment,
    Availability,
    RosterChangeRequest,
    RosterChangePlan,
    AuditLog
} from "../../models/index.js";

import {
    evaluateReplacementPlan
} from "./planEvaluationService.js";

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

// Convert MongoDB references into string IDs.
const getId = (value) => {
    if (!value) return null;

    return value._id
        ? value._id.toString()
        : value.toString();
};

// Get the date range that must be checked during revalidation.
const getPlanDateRange = (changes) => {
    const dates = changes
        .filter(change => change.newAllocation?.workDate)
        .map(change => new Date(change.newAllocation.workDate));

    if (dates.length === 0) {
        throw new Error("The plan does not contain any proposed allocation dates.");
    }

    const timestamps = dates.map(date => date.getTime());

    const minimumDate = new Date(Math.min(...timestamps));
    const maximumDate = new Date(Math.max(...timestamps));

    minimumDate.setTime(
        minimumDate.getTime() - 7 * DAY_IN_MILLISECONDS
    );

    maximumDate.setTime(
        maximumDate.getTime() + 7 * DAY_IN_MILLISECONDS
    );

    return {
        startDate: minimumDate,
        endDate: maximumDate
    };
};

// Check whether the logged-in user is the lead of every affected pod.
const verifyPodLeadAuthorization = async ({
    userId,
    affectedEntries,
    session
}) => {
    const user = await User.findById(userId).session(session);

    if (!user || !user.isActive) {
        throw new Error("Active user account not found.");
    }

    if (user.role !== "pod_lead") {
        throw new Error("Only a pod lead can approve replacement plans.");
    }

    const leadEmployee = await Employee.findOne({
        userId: user._id,
        employmentStatus: "active"
    }).session(session);

    if (!leadEmployee) {
        throw new Error("No active employee profile is linked to this user.");
    }

    const affectedEmployeeIds = [
        ...new Set(
            affectedEntries.map(entry => getId(entry.employeeId))
        )
    ];

    const affectedEmployees = await Employee.find({
        _id: { $in: affectedEmployeeIds }
    }).session(session);

    const podIds = [
        ...new Set(
            affectedEmployees
                .map(employee => getId(employee.podId))
                .filter(Boolean)
        )
    ];

    if (podIds.length === 0) {
        throw new Error("Affected employees are not assigned to a pod.");
    }

    // Every affected employee must have a pod.
    const employeesWithoutPod = affectedEmployees.filter(
        employee => !employee.podId
    );

    if (
        affectedEmployees.length !== affectedEmployeeIds.length ||
        employeesWithoutPod.length > 0
    ) {
        throw new Error("Every affected employee must belong to a pod.");
    }

    const authorizedPods = await Pod.find({
        _id: { $in: podIds },
        podLeadId: leadEmployee._id,
        isActive: true
    }).session(session);

    if (authorizedPods.length !== podIds.length) {
        throw new Error(
            "You are not the authorized pod lead for every affected employee."
        );
    }

    return {
        user,
        leadEmployee
    };
};

// Load the latest data needed to revalidate a replacement plan.
const loadPlanValidationData = async ({
    plan,
    session
}) => {
    const proposedEmployeeIds = [
        ...new Set(
            plan.changes
                .filter(change => change.newAllocation)
                .map(change => getId(change.newAllocation.employeeId))
        )
    ];

    const { startDate, endDate } = getPlanDateRange(plan.changes);

    const employees = await Employee.find({
        _id: { $in: proposedEmployeeIds },
        employmentStatus: "active"
    }).session(session);

    const assignments = await Assignment.find({
        employeeId: { $in: proposedEmployeeIds },
        isActive: true
    }).session(session);

    const availability = await Availability.find({
        employeeId: { $in: proposedEmployeeIds },
        status: "approved",
        startDate: { $lte: endDate },
        endDate: { $gte: startDate }
    }).session(session);

    const replacedEntryIds = plan.changes
        .map((change) => change.rosterEntryId)
        .filter(Boolean);

    const existingEntries = await RosterEntry.find({
        employeeId: { $in: proposedEmployeeIds },
        _id: { $nin: replacedEntryIds },
        workDate: {
            $gte: startDate,
            $lte: endDate
        },
        status: { $ne: "cancelled" }
    }).session(session);

    return {
        employees,
        assignments,
        availability,
        existingEntries
    };
};

// Revalidate a plan using the latest database records.
const revalidatePlan = async ({
    plan,
    session
}) => {
    if (!Array.isArray(plan.changes) || plan.changes.length === 0) {
        return {
            valid: false,
            conflicts: ["The replacement plan contains no changes."]
        };
    }

    // This implementation currently supports replacement actions.
    const unsupportedChanges = plan.changes.filter(
        change => change.action !== "replace"
    );

    if (unsupportedChanges.length > 0) {
        return {
            valid: false,
            conflicts: [
                "This service currently supports replacement actions only."
            ]
        };
    }

    for (const change of plan.changes) {
        if (!change.rosterEntryId || !change.newAllocation) {
            return {
                valid: false,
                conflicts: [
                    "Every replacement must contain an original roster entry and a new allocation."
                ]
            };
        }

        const originalEntry = await RosterEntry.findOne({
            _id: change.rosterEntryId,
            rosterId: plan.rosterId,
            status: "scheduled"
        }).session(session);

        if (!originalEntry) {
            return {
                valid: false,
                conflicts: [
                    `Original roster entry ${getId(change.rosterEntryId)} is missing or no longer scheduled.`
                ]
            };
        }

        if (
            getId(originalEntry.brandId) !==
            getId(change.newAllocation.brandId) ||
            getId(originalEntry.processId) !==
            getId(change.newAllocation.processId) ||
            new Date(originalEntry.workDate).getTime() !==
            new Date(change.newAllocation.workDate).getTime() ||
            originalEntry.startTime !== change.newAllocation.startTime ||
            originalEntry.endTime !== change.newAllocation.endTime
        ) {
            return {
                valid: false,
                conflicts: [
                    "The proposed replacement no longer matches the original shift."
                ]
            };
        }
    }

    const validationData = await loadPlanValidationData({
        plan,
        session
    });

    const evaluation = evaluateReplacementPlan({
        plan,
        ...validationData
    });

    return {
        valid: evaluation.isValid,
        conflicts: evaluation.conflicts
    };
};

// Approve a replacement plan after authorization and revalidation.
export const approveReplacementPlan = async ({
    planId,
    userId
}) => {
    if (
        !mongoose.isValidObjectId(planId) ||
        !mongoose.isValidObjectId(userId)
    ) {
        throw new Error("Valid plan ID and user ID are required.");
    }

    const session = await mongoose.startSession();

    let result;

    try {
        await session.withTransaction(async () => {
            const plan = await RosterChangePlan.findById(
                planId
            ).session(session);

            if (!plan) {
                throw new Error("Replacement plan not found.");
            }

            if (!["generated", "recommended"].includes(plan.status)) {
                throw new Error(
                    `Cannot approve a plan with status '${plan.status}'.`
                );
            }

            const changeRequest = await RosterChangeRequest.findById(
                plan.changeRequestId
            ).session(session);

            if (
                !changeRequest ||
                changeRequest.status !== "plans_generated"
            ) {
                throw new Error(
                    "The associated change request is not awaiting plan approval."
                );
            }

            const roster = await Roster.findById(
                plan.rosterId
            ).session(session);

            if (
                !roster ||
                !["draft", "published"].includes(roster.status)
            ) {
                throw new Error(
                    "The associated roster is missing or cannot be modified."
                );
            }

            const expectedRevision = plan.rosterRevisionAtGeneration;
            const currentRevision = roster.revision ?? 1;

            if (
                !Number.isInteger(expectedRevision) ||
                expectedRevision < 1 ||
                currentRevision !== expectedRevision
            ) {
                plan.status = "stale";
                await plan.save({ session });

                result = {
                    success: false,
                    status: "stale",
                    message: "The roster revision has changed. Generate a new plan."
                };

                return;
            }

            const alreadyApproved = await RosterChangePlan.findOne({
                changeRequestId: plan.changeRequestId,
                _id: { $ne: plan._id },
                status: "approved"
            }).session(session);

            if (alreadyApproved) {
                throw new Error(
                    "Another plan for this change request has already been approved."
                );
            }

            const affectedEntries = [];

            for (const change of plan.changes) {
                const entry = await RosterEntry.findOne({
                    _id: change.rosterEntryId,
                    rosterId: plan.rosterId,
                    status: "scheduled"
                }).session(session);

                if (!entry) {
                    plan.status = "stale";
                    await plan.save({ session });

                    result = {
                        success: false,
                        status: "stale",
                        message: "An affected roster entry has changed or is no longer scheduled."
                    };

                    return;
                }

                affectedEntries.push(entry);
            }

            await verifyPodLeadAuthorization({
                userId,
                affectedEntries,
                session
            });

            const validation = await revalidatePlan({
                plan,
                session
            });

            if (!validation.valid) {
                plan.status = "invalid";
                plan.conflicts = validation.conflicts.map(conflict => ({
                    conflictType: "validation_conflict",
                    severity: "high",
                    description: String(conflict),
                    suggestedResolution: "Generate a new replacement plan."
                }));

                await plan.save({ session });

                result = {
                    success: false,
                    status: "invalid",
                    message: "The replacement plan failed revalidation.",
                    conflicts: validation.conflicts
                };

                return;
            }

            plan.status = "approved";
            plan.approvedBy = userId;
            plan.approvedAt = new Date();

            await plan.save({ session });

            result = {
                success: true,
                status: "approved",
                message: "Replacement plan approved successfully.",
                planId: plan._id
            };
        });

        return result;

    } finally {
        await session.endSession();
    }
};

// Apply an already-approved replacement plan to the roster.
export const applyApprovedReplacementPlan = async ({
    planId,
    userId
}) => {
    if (
        !mongoose.isValidObjectId(planId) ||
        !mongoose.isValidObjectId(userId)
    ) {
        throw new Error("Valid plan ID and user ID are required.");
    }

    const session = await mongoose.startSession();

    let result;

    try {
        await session.withTransaction(async () => {
            const plan = await RosterChangePlan.findById(
                planId
            ).session(session);

            if (!plan || plan.status !== "approved") {
                throw new Error(
                    "Only an approved replacement plan can be applied."
                );
            }

            const changeRequest = await RosterChangeRequest.findById(
                plan.changeRequestId
            ).session(session);

            if (
                !changeRequest ||
                changeRequest.status !== "plans_generated"
            ) {
                throw new Error(
                    "The associated change request cannot be completed."
                );
            }

            const roster = await Roster.findById(
                plan.rosterId
            ).session(session);

            if (
                !roster ||
                !["draft", "published"].includes(roster.status)
            ) {
                throw new Error(
                    "The associated roster is missing or cannot be modified."
                );
            }

            const expectedRevision = plan.rosterRevisionAtGeneration;
            const currentRevision = roster.revision ?? 1;

            if (
                !Number.isInteger(expectedRevision) ||
                expectedRevision < 1 ||
                currentRevision !== expectedRevision
            ) {
                plan.status = "stale";
                await plan.save({ session });

                result = {
                    success: false,
                    status: "stale",
                    message: "The roster revision changed after approval. The plan cannot be applied."
                };

                return;
            }

            const affectedEntries = [];

            for (const change of plan.changes) {
                const entry = await RosterEntry.findOne({
                    _id: change.rosterEntryId,
                    rosterId: plan.rosterId,
                    status: "scheduled"
                }).session(session);

                if (!entry) {
                    plan.status = "stale";
                    await plan.save({ session });

                    result = {
                        success: false,
                        status: "stale",
                        message: "An original roster entry is no longer scheduled."
                    };

                    return;
                }

                affectedEntries.push(entry);
            }

            await verifyPodLeadAuthorization({
                userId,
                affectedEntries,
                session
            });

            // Revalidate again immediately before modifying the roster.
            const validation = await revalidatePlan({
                plan,
                session
            });

            if (!validation.valid) {
                plan.status = "invalid";
                plan.conflicts = validation.conflicts.map(conflict => ({
                    conflictType: "validation_conflict",
                    severity: "high",
                    description: String(conflict),
                    suggestedResolution: "Generate a new replacement plan."
                }));

                await plan.save({ session });

                result = {
                    success: false,
                    status: "invalid",
                    message: "The approved plan failed final revalidation.",
                    conflicts: validation.conflicts
                };

                return;
            }

            const oldValues = [];
            const newValues = [];

            for (const change of plan.changes) {
                const originalEntry = await RosterEntry.findOneAndUpdate(
                    {
                        _id: change.rosterEntryId,
                        rosterId: plan.rosterId,
                        status: "scheduled"
                    },
                    {
                        $set: {
                            status: "cancelled",
                            notes: "Cancelled after applying an approved replacement plan."
                        }
                    },
                    {
                        returnDocument: "before",
                        session
                    }
                );

                if (!originalEntry) {
                    throw new Error(
                        "Could not cancel the original roster entry."
                    );
                }

                const allocation = change.newAllocation;

                const replacementEntry = new RosterEntry({
                    rosterId: plan.rosterId,
                    employeeId: allocation.employeeId,
                    brandId: allocation.brandId,
                    processId: allocation.processId,
                    assignmentId: allocation.assignmentId,
                    workDate: allocation.workDate,
                    shiftName: allocation.shiftName,
                    startTime: allocation.startTime,
                    endTime: allocation.endTime,
                    crossesMidnight: allocation.crossesMidnight ?? (allocation.endTime < allocation.startTime),
                    allocatedHours: allocation.allocatedHours,
                    allocationType: "replacement",
                    source: "manual",
                    status: "scheduled",
                    notes: `Replacement for roster entry ${originalEntry._id}.`
                });

                await replacementEntry.save({ session });

                oldValues.push({
                    rosterEntryId: originalEntry._id,
                    employeeId: originalEntry.employeeId,
                    status: originalEntry.status
                });

                newValues.push({
                    rosterEntryId: replacementEntry._id,
                    employeeId: replacementEntry.employeeId,
                    status: replacementEntry.status
                });
            }

            // Mark the roster as edited so every other outstanding plan
            // generated against the previous revision becomes stale.
            roster.revision = (roster.revision || 1) + 1;
            await roster.save({ session });

            plan.status = "applied";
            plan.appliedAt = new Date();
            plan.appliedBy = userId;

            await plan.save({ session });

            // Other alternatives are no longer needed.
            await RosterChangePlan.updateMany(
                {
                    changeRequestId: plan.changeRequestId,
                    _id: { $ne: plan._id },
                    status: { $in: ["generated", "recommended"] }
                },
                {
                    $set: {
                        status: "rejected"
                    }
                },
                { session }
            );

            changeRequest.status = "completed";
            changeRequest.processedAt = new Date();

            await changeRequest.save({ session });

            await AuditLog.create(
                [
                    {
                        performedBy: userId,
                        action: "roster_modified",
                        entityType: "RosterChangePlan",
                        entityId: plan._id,
                        oldValues,
                        newValues,
                        description: `Approved replacement plan ${plan.planName} was applied to roster ${roster.rosterName}.`
                    }
                ],
                { session }
            );

            result = {
                success: true,
                status: "applied",
                message: "Replacement plan applied successfully.",
                planId: plan._id,
                replacedEntries: oldValues.length,
                createdEntries: newValues.length
            };
        });

        return result;

    } finally {
        await session.endSession();
    }
};