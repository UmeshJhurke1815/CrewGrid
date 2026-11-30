
import {
    Availability,
    Roster,
    RosterEntry,
    RosterChangeRequest
} from "../../models/index.js";

import {
    processChangeRequest
} from "./changeRequestOrchestrationService.js";


// Convert a date into a UTC date string
const getDateKey = (date) => {
    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
        throw new Error("Invalid availability date.");
    }

    return parsedDate.toISOString().slice(0, 10);
};


// Convert HH:mm into minutes
const convertTimeToMinutes = (time) => {
    if (typeof time !== "string") {
        throw new Error("Invalid shift time.");
    }

    const [hours, minutes] = time.split(":").map(Number);

    if (
        !Number.isInteger(hours) ||
        !Number.isInteger(minutes) ||
        hours < 0 ||
        hours > 23 ||
        minutes < 0 ||
        minutes > 59
    ) {
        throw new Error(`Invalid time: ${time}`);
    }

    return hours * 60 + minutes;
};


// Get the beginning of a UTC calendar day
const getUtcDayStart = (date) => {
    return new Date(
        `${getDateKey(date)}T00:00:00.000Z`
    ).getTime();
};


// Get the absolute time interval of a roster shift
const getShiftInterval = (workDate, startTime, endTime) => {
    const dayStart = getUtcDayStart(workDate);

    const startMinutes = convertTimeToMinutes(startTime);
    let endMinutes = convertTimeToMinutes(endTime);

    // Handle overnight shifts
    if (endMinutes <= startMinutes) {
        endMinutes += 24 * 60;
    }

    return {
        start: dayStart + startMinutes * 60 * 1000,
        end: dayStart + endMinutes * 60 * 1000
    };
};


// Check whether two absolute time intervals overlap
const hasTimeOverlap = (first, second) => {
    return (
        first.start < second.end &&
        second.start < first.end
    );
};


// Generate unavailable time intervals
const getAvailabilityIntervals = (availability) => {
    const startDay = getUtcDayStart(availability.startDate);
    const endDay = getUtcDayStart(availability.endDate);

    const oneDay = 24 * 60 * 60 * 1000;

    const intervals = [];

    // Weekly off: create unavailable intervals
    // only for selected weekdays
    if (availability.availabilityType === "weekly_off") {
        for (
            let currentDay = startDay;
            currentDay <= endDay;
            currentDay += oneDay
        ) {
            const dayOfWeek = new Date(currentDay).getUTCDay();

            if (availability.daysOfWeek.includes(dayOfWeek)) {
                intervals.push({
                    start: currentDay,
                    end: currentDay + oneDay
                });
            }
        }

        return intervals;
    }

    // Full-day leave or unavailability
    if (availability.isFullDay) {
        intervals.push({
            start: startDay,
            end: endDay + oneDay
        });

        return intervals;
    }

    // Partial-day availability:
    // Apply the unavailable time to every date in the range
    const unavailableStartMinutes = convertTimeToMinutes(
        availability.startTime
    );

    const unavailableEndMinutes = convertTimeToMinutes(
        availability.endTime
    );

    for (
        let currentDay = startDay;
        currentDay <= endDay;
        currentDay += oneDay
    ) {
        let endMinutes = unavailableEndMinutes;

        // Handle partial unavailability crossing midnight
        if (endMinutes <= unavailableStartMinutes) {
            endMinutes += 24 * 60;
        }

        intervals.push({
            start:
                currentDay +
                unavailableStartMinutes * 60 * 1000,

            end:
                currentDay +
                endMinutes * 60 * 1000
        });
    }

    return intervals;
};


// Find roster entries affected by an approved availability request
const findAffectedRosterEntries = async (availability) => {
    const startDay = getUtcDayStart(availability.startDate);
    const endDay = getUtcDayStart(availability.endDate);

    const oneDay = 24 * 60 * 60 * 1000;

    // Include the previous day to catch overnight shifts
    // that continue into the availability period
    const queryStartDate = new Date(startDay - oneDay);

    const queryEndDate = new Date(
        endDay + oneDay - 1
    );

    const entries = await RosterEntry.find({
        employeeId: availability.employeeId,

        workDate: {
            $gte: queryStartDate,
            $lte: queryEndDate
        },

        status: "scheduled"
    });

    const unavailableIntervals =
        getAvailabilityIntervals(availability);

    return entries.filter((entry) => {
        if (!entry.startTime || !entry.endTime) {
            return false;
        }

        const shiftInterval = getShiftInterval(
            entry.workDate,
            entry.startTime,
            entry.endTime
        );

        return unavailableIntervals.some(
            (unavailableInterval) =>
                hasTimeOverlap(
                    shiftInterval,
                    unavailableInterval
                )
        );
    });
};


// Create change requests and automatically start redistribution
const createChangeRequestsForApprovedAvailability = async (
    availabilityId
) => {
    if (!availabilityId) {
        throw new Error("Availability ID is required.");
    }

    // Step 1: Load the availability request
    const availability = await Availability.findById(
        availabilityId
    );

    if (!availability) {
        throw new Error("Availability request not found.");
    }

    // Step 2: Only approved requests can trigger redistribution
    if (availability.status !== "approved") {
        throw new Error(
            "Only approved availability requests can trigger redistribution."
        );
    }

    // Step 3: Find affected roster entries
    const affectedEntries = await findAffectedRosterEntries(
        availability
    );

    if (affectedEntries.length === 0) {
        return [];
    }

    // Step 4: Group affected entries by roster
    const entriesByRoster = new Map();

    for (const entry of affectedEntries) {
        const rosterId = entry.rosterId.toString();

        if (!entriesByRoster.has(rosterId)) {
            entriesByRoster.set(rosterId, []);
        }

        entriesByRoster.get(rosterId).push(entry);
    }

    // Step 5: Load active rosters
    const rosterIds = [...entriesByRoster.keys()];

    const rosters = await Roster.find({
        _id: { $in: rosterIds },

        status: {
            $in: ["draft", "published"]
        }
    });

    const processedRequests = [];

    // Step 6: Create one change request per affected roster
    for (const roster of rosters) {

        const rosterEntries = entriesByRoster.get(
            roster._id.toString()
        );

        const entryIds = rosterEntries.map(
            (entry) => entry._id
        );

        // Step 7: Create or retrieve the change request
        const changeRequest =
            await RosterChangeRequest.findOneAndUpdate(
                {
                    sourceAvailabilityId: availability._id,
                    rosterId: roster._id
                },
                {
                    $setOnInsert: {
                        rosterId: roster._id,

                        changeType: "availability_approved",

                        sourceAvailabilityId: availability._id,

                        affectedEntryIds: entryIds,

                        affectedEmployeeIds: [
                            availability.employeeId
                        ],

                        triggeredBy: availability.approvedBy,

                        triggerSource: "system",

                        metadata: {
                            availabilityType:
                                availability.availabilityType
                        },

                        reason:
                            availability.reason ||
                            `Approved ${availability.availabilityType} request.`,

                        status: "pending"
                    }
                },
                {
                    returnDocument: "after",
                    upsert: true,
                    setDefaultsOnInsert: true
                }
            );

        // Step 8: Automatically start redistribution
        // Only pending requests should be processed
        if (changeRequest.status === "pending") {

            console.log(
                `Starting redistribution for change request: ${changeRequest._id}`
            );

            const processedRequest = await processChangeRequest(
                changeRequest._id
            );

            processedRequests.push(processedRequest);

        } else {

            // Do not process requests that are already processing,
            // completed, failed, or otherwise not pending
            processedRequests.push(changeRequest);
        }
    }

    return processedRequests;
};


export {
    findAffectedRosterEntries,
    createChangeRequestsForApprovedAvailability
};
