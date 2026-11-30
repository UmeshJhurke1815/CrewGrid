import {
    Availability,
    Assignment,
    Employee,
    Roster,
    RosterEntry,
    RosterChangeRequest,
    RosterChangePlan
} from "../../models/index.js";

import { findEligibleReplacementCandidates } from "./replacementCandidateService.js";
import { generateReplacementPlans } from "./replacementPlanService.js";
import { evaluateReplacementPlan, rankReplacementPlans } from "./planEvaluationService.js";

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;
const LOOKBACK_DAYS = 7;
const LOOKAHEAD_DAYS = 7;
const MAX_COMPLETE_PLANS = 100;

const getDateRange = (entries) => {
    const dates = entries.map((entry) => new Date(entry.workDate).getTime());
    const earliestDate = Math.min(...dates);
    const latestDate = Math.max(...dates);
    return {
        startDate: new Date(earliestDate - LOOKBACK_DAYS * DAY_IN_MILLISECONDS),
        endDate: new Date(latestDate + LOOKAHEAD_DAYS * DAY_IN_MILLISECONDS)
    };
};

const convertConflicts = (conflicts = []) => conflicts.map((conflict) => ({
    conflictType: "validation_conflict",
    severity: "high",
    description: String(conflict),
    suggestedResolution: "Review the replacement allocation or choose another candidate."
}));

export const processChangeRequest = async (changeRequestId) => {
    // Atomically claim the request. Only one worker can move pending -> processing.
    const changeRequest = await RosterChangeRequest.findOneAndUpdate(
        { _id: changeRequestId, status: "pending" },
        {
            $set: {
                status: "processing",
                processingStartedAt: new Date(),
                failureReason: null
            }
        },
        { new: true, runValidators: true }
    );

    if (!changeRequest) {
        const existing = await RosterChangeRequest.findById(changeRequestId);
        if (!existing) throw new Error("Change request not found.");
        throw new Error(`Cannot process change request with status: ${existing.status}`);
    }

    try {
        const roster = await Roster.findById(changeRequest.rosterId);
        if (!roster) throw new Error("Roster not found for this change request.");
        if (!["draft", "published"].includes(roster.status)) {
            throw new Error(`Cannot process changes for a roster with status: ${roster.status}`);
        }
        if (!Number.isInteger(roster.version) || roster.version < 1) {
            throw new Error("Invalid roster version.");
        }

        const affectedEntries = await RosterEntry.find({
            _id: { $in: changeRequest.affectedEntryIds },
            rosterId: changeRequest.rosterId,
            status: "scheduled"
        }).sort({ workDate: 1, startTime: 1 });

        if (!affectedEntries.length) {
            changeRequest.status = "no_valid_plan";
            changeRequest.processedAt = new Date();
            changeRequest.failureReason = "No scheduled affected roster entries found.";
            await changeRequest.save();
            return changeRequest;
        }

        // Do not silently mark a partially processed request as complete.
        if (affectedEntries.length !== changeRequest.affectedEntryIds.length) {
            throw new Error("One or more affected roster entries are missing or no longer scheduled.");
        }

        const employees = await Employee.find({ employmentStatus: "active" });
        if (!employees.length) {
            changeRequest.status = "no_valid_plan";
            changeRequest.processedAt = new Date();
            changeRequest.failureReason = "No active employees available for replacement.";
            await changeRequest.save();
            return changeRequest;
        }

        const employeeIds = employees.map((employee) => employee._id);
        const { startDate, endDate } = getDateRange(affectedEntries);
        const availability = await Availability.find({
            employeeId: { $in: employeeIds },
            status: "approved",
            startDate: { $lte: endDate },
            endDate: { $gte: startDate }
        });
        const existingEntries = await RosterEntry.find({
            employeeId: { $in: employeeIds },
            workDate: { $gte: startDate, $lte: endDate },
            status: { $ne: "cancelled" }
        });

        // A complete plan replaces every affected entry, so those original
        // shifts must not be counted as continuing workload for candidates.
        const affectedEntryIdSet = new Set(
            affectedEntries.map((entry) => String(entry._id))
        );
        const unaffectedExistingEntries = existingEntries.filter(
            (entry) => !affectedEntryIdSet.has(String(entry._id))
        );

        const candidateOptionsByEntry = new Map();
        const assignmentsById = new Map();
        const unfilledEntries = [];
        const rejectedCandidates = [];

        // Build candidate options for every affected slot before creating any plan.
        for (const entry of affectedEntries) {
            const assignments = await Assignment.find({
                brandId: entry.brandId,
                processId: entry.processId,
                assignmentType: "primary",
                isActive: true,
                effectiveFrom: { $lte: entry.workDate },
                $or: [
                    { effectiveUntil: null },
                    { effectiveUntil: { $gte: entry.workDate } }
                ]
            });

            assignments.forEach((assignment) => assignmentsById.set(String(assignment._id), assignment));

            const candidateResult = findEligibleReplacementCandidates({
                employees,
                slot: entry,
                assignments,
                availability,
                existingEntries: unaffectedExistingEntries
            });

            rejectedCandidates.push({
                rosterEntryId: entry._id,
                rejectedCount: candidateResult.rejectedEmployees.length
            });

            const options = candidateResult.candidates.map((candidate) => ({
                candidate,
                assignments
            }));
            candidateOptionsByEntry.set(String(entry._id), options);

            if (!options.length) {
                unfilledEntries.push({
                    rosterEntryId: entry._id,
                    reason: "No eligible replacement candidates found."
                });
            }
        }

        let generatedPlans = [];
        let totalValidPlans = 0;
        let totalInvalidPlans = 0;

        // Only generate plans if every affected slot has at least one candidate.
        if (unfilledEntries.length === 0) {
            generatedPlans = await generateReplacementPlans({
                changeRequest,
                affectedEntries,
                candidateOptionsByEntry,
                rosterVersion: roster.version,
                rosterRevision: roster.revision || 1,
                maxPlans: MAX_COMPLETE_PLANS
            });

            const allAssignments = [...assignmentsById.values()];
            const evaluations = generatedPlans.map((plan) => evaluateReplacementPlan({
                plan,
                employees,
                assignments: allAssignments,
                availability,
                existingEntries: unaffectedExistingEntries
            }));
            const rankedPlans = rankReplacementPlans(evaluations);

            for (const rankedPlan of rankedPlans) {
                if (!rankedPlan.planId) throw new Error("Plan ID missing from evaluation result.");
                const isValid = rankedPlan.isValid === true;
                if (isValid) totalValidPlans++;
                else totalInvalidPlans++;

                await RosterChangePlan.updateOne(
                    { _id: rankedPlan.planId },
                    {
                        $set: {
                            score: rankedPlan.score,
                            rank: rankedPlan.rank,
                            isRecommended: rankedPlan.isRecommended,
                            status: !isValid ? "invalid" : rankedPlan.isRecommended ? "recommended" : "generated",
                            conflicts: convertConflicts(rankedPlan.conflicts)
                        }
                    }
                );
            }

            if (totalValidPlans === 0) {
                unfilledEntries.push({
                    reason: "No complete valid replacement plan was found for all affected entries."
                });
            }
        }

        changeRequest.metadata = {
            ...(changeRequest.metadata?.toObject?.() || changeRequest.metadata || {}),
            processingSummary: {
                affectedEntries: affectedEntries.length,
                plansGenerated: generatedPlans.length,
                validPlans: totalValidPlans,
                invalidPlans: totalInvalidPlans,
                unfilledEntries,
                rejectedCandidates,
                planGenerationLimit: MAX_COMPLETE_PLANS
            }
        };
        changeRequest.status = totalValidPlans > 0 ? "plans_generated" : "no_valid_plan";
        changeRequest.processedAt = new Date();
        changeRequest.failureReason = totalValidPlans > 0
            ? null
            : "No complete valid replacement plan could be generated for every affected entry.";
        await changeRequest.save();
        return changeRequest;

    } catch (error) {
        await RosterChangeRequest.updateOne(
            { _id: changeRequest._id, status: "processing" },
            {
                $set: {
                    status: "failed",
                    failureReason: error.message,
                    processedAt: new Date()
                }
            }
        );
        throw error;
    }
};
