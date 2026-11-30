
import {
    Availability,
    Employee,
    User
} from "../models/index.js";

import {
    createChangeRequestsForApprovedAvailability
} from "./redistribution/changeRequestService.js";


// ==========================================
// CREATE AVAILABILITY
// ==========================================

export const createAvailability = async (availabilityData) => {

    // Step 1: Validate Employee
    const employee = await Employee.findById(
        availabilityData.employeeId
    );

    if (!employee) {
        throw new Error("Employee does not exist.");
    }

    if (employee.employmentStatus !== "active") {
        throw new Error(
            "Cannot create availability for an inactive employee."
        );
    }

    // Step 2: Validate Availability Type
    const allowedTypes = [
        "weekly_off",
        "leave",
        "comp_off",
        "unavailable"
    ];

    if (!allowedTypes.includes(availabilityData.availabilityType)) {
        throw new Error("Invalid availability type.");
    }

    // Step 3: Validate Dates
    const startDate = new Date(availabilityData.startDate);
    const endDate = new Date(availabilityData.endDate);

    if (
        Number.isNaN(startDate.getTime()) ||
        Number.isNaN(endDate.getTime())
    ) {
        throw new Error("Invalid availability date.");
    }

    if (endDate < startDate) {
        throw new Error("End date cannot be before start date.");
    }

    // Step 4: Validate Weekly Off Days
    if (availabilityData.availabilityType === "weekly_off") {

        const days = availabilityData.daysOfWeek || [];

        if (!Array.isArray(days) || days.length === 0) {
            throw new Error(
                "Weekly off must contain at least one day."
            );
        }

        if (new Set(days).size !== days.length) {
            throw new Error("Duplicate weekly off days are not allowed.");
        }

        if (
            days.some(
                (day) => !Number.isInteger(day) || day < 0 || day > 6
            )
        ) {
            throw new Error("Weekly off days must be between 0 and 6.");
        }
    }

    // Step 5: Validate Partial-Day Availability
    if (availabilityData.isFullDay === false) {

        if (availabilityData.availabilityType === "weekly_off") {
            throw new Error(
                "Weekly off must be configured as a full-day availability record."
            );
        }

        const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

        if (
            !timeRegex.test(availabilityData.startTime || "") ||
            !timeRegex.test(availabilityData.endTime || "")
        ) {
            throw new Error(
                "Invalid partial-day time format. Use HH:mm."
            );
        }

        const startMinutes =
            Number(availabilityData.startTime.slice(0, 2)) * 60 +
            Number(availabilityData.startTime.slice(3, 5));

        const endMinutes =
            Number(availabilityData.endTime.slice(0, 2)) * 60 +
            Number(availabilityData.endTime.slice(3, 5));

        if (endMinutes <= startMinutes) {
            throw new Error(
                "Partial-day end time must be after start time."
            );
        }
    }

    // Step 6: Validate Approval Status
    const status = availabilityData.status || "pending";

    const allowedStatuses = [
        "pending",
        "approved",
        "rejected",
        "cancelled"
    ];

    if (!allowedStatuses.includes(status)) {
        throw new Error("Invalid availability status.");
    }

    // Step 7: Validate Approver
    if (availabilityData.approvedBy) {

        const approver = await User.findById(
            availabilityData.approvedBy
        );

        if (!approver) {
            throw new Error("Approving User does not exist.");
        }

        if (!approver.isActive) {
            throw new Error("Approving User is inactive.");
        }
    }

    // Step 8: Check overlapping availability records
    const overlappingRecords = await Availability.find({
        employeeId: availabilityData.employeeId,
        status: { $in: ["pending", "approved"] },
        startDate: { $lte: endDate },
        endDate: { $gte: startDate }
    });

    const hasOverlap = overlappingRecords.some((record) => {

        // Weekly offs are recurring day patterns.
        // They can coexist with date-specific leave records.
        if (
            record.availabilityType === "weekly_off" ||
            availabilityData.availabilityType === "weekly_off"
        ) {
            return false;
        }

        return true;
    });

    if (hasOverlap) {
        throw new Error(
            "An overlapping availability record already exists for this Employee."
        );
    }

    // Step 9: Create Availability
    const availability = await Availability.create({
        ...availabilityData,
        status
    });

    return availability;
};


// ==========================================
// GET ALL AVAILABILITY RECORDS
// ==========================================

export const getAllAvailability = async () => {

    return await Availability.find()
        .populate("employeeId", "fullName employeeCode employmentStatus")
        .populate("approvedBy", "name email role")
        .sort({ createdAt: -1 });
};


// ==========================================
// GET AVAILABILITY BY ID
// ==========================================

export const getAvailabilityById = async (availabilityId) => {

    const availability = await Availability.findById(availabilityId)
        .populate("employeeId", "fullName employeeCode employmentStatus")
        .populate("approvedBy", "name email role");

    if (!availability) {
        throw new Error("Availability record not found.");
    }

    return availability;
};


// ==========================================
// GET EMPLOYEE AVAILABILITY
// ==========================================

export const getEmployeeAvailability = async (employeeId) => {

    const employee = await Employee.findById(employeeId);

    if (!employee) {
        throw new Error("Employee does not exist.");
    }

    return await Availability.find({
        employeeId
    }).sort({ startDate: 1 });
};


// ==========================================
// UPDATE AVAILABILITY
// ==========================================

export const updateAvailability = async (
    availabilityId,
    updateData
) => {

    const availability = await Availability.findById(
        availabilityId
    );

    if (!availability) {
        throw new Error("Availability record not found.");
    }

    // Prevent changing Employee through this operation
    if (updateData.employeeId) {
        throw new Error(
            "Employee cannot be changed in an availability record."
        );
    }

    // Prevent direct approval metadata changes
    if (
        updateData.approvedBy !== undefined ||
        updateData.status !== undefined
    ) {
        throw new Error(
            "Use the approval or rejection operation to change availability status."
        );
    }

    // Build the complete updated configuration
    const updatedData = {
        availabilityType:
            updateData.availabilityType ??
            availability.availabilityType,

        daysOfWeek:
            updateData.daysOfWeek ??
            availability.daysOfWeek,

        startDate:
            updateData.startDate ??
            availability.startDate,

        endDate:
            updateData.endDate ??
            availability.endDate,

        isFullDay:
            updateData.isFullDay ??
            availability.isFullDay,

        startTime:
            updateData.startTime ??
            availability.startTime,

        endTime:
            updateData.endTime ??
            availability.endTime,

        reason:
            updateData.reason ??
            availability.reason
    };

    // Validate Availability Type
    const allowedTypes = [
        "weekly_off",
        "leave",
        "comp_off",
        "unavailable"
    ];

    if (!allowedTypes.includes(updatedData.availabilityType)) {
        throw new Error("Invalid availability type.");
    }

    // Validate Dates
    const startDate = new Date(updatedData.startDate);
    const endDate = new Date(updatedData.endDate);

    if (
        Number.isNaN(startDate.getTime()) ||
        Number.isNaN(endDate.getTime())
    ) {
        throw new Error("Invalid availability date.");
    }

    if (endDate < startDate) {
        throw new Error("End date cannot be before start date.");
    }

    // Validate Weekly Off Days
    if (updatedData.availabilityType === "weekly_off") {

        const days = updatedData.daysOfWeek;

        if (!Array.isArray(days) || days.length === 0) {
            throw new Error(
                "Weekly off must contain at least one day."
            );
        }

        if (new Set(days).size !== days.length) {
            throw new Error("Duplicate weekly off days are not allowed.");
        }

        if (
            days.some(
                (day) => !Number.isInteger(day) || day < 0 || day > 6
            )
        ) {
            throw new Error("Weekly off days must be between 0 and 6.");
        }

        if (!updatedData.isFullDay) {
            throw new Error(
                "Weekly off must be configured as a full-day availability record."
            );
        }
    }

    // Validate Partial-Day Times
    if (!updatedData.isFullDay) {

        const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

        if (
            !timeRegex.test(updatedData.startTime || "") ||
            !timeRegex.test(updatedData.endTime || "")
        ) {
            throw new Error(
                "Invalid partial-day time format. Use HH:mm."
            );
        }

        const startMinutes =
            Number(updatedData.startTime.slice(0, 2)) * 60 +
            Number(updatedData.startTime.slice(3, 5));

        const endMinutes =
            Number(updatedData.endTime.slice(0, 2)) * 60 +
            Number(updatedData.endTime.slice(3, 5));

        if (endMinutes <= startMinutes) {
            throw new Error(
                "Partial-day end time must be after start time."
            );
        }
    }

    // Check overlapping records, excluding current record
    const overlappingRecords = await Availability.find({
        _id: { $ne: availabilityId },
        employeeId: availability.employeeId,
        status: { $in: ["pending", "approved"] },
        startDate: { $lte: endDate },
        endDate: { $gte: startDate }
    });

    const hasOverlap = overlappingRecords.some((record) => {

        if (
            record.availabilityType === "weekly_off" ||
            updatedData.availabilityType === "weekly_off"
        ) {
            return false;
        }

        return true;
    });

    if (hasOverlap) {
        throw new Error(
            "An overlapping availability record already exists for this Employee."
        );
    }

    Object.assign(availability, updatedData);

    await availability.save();

    return availability;
};


// ==========================================
// APPROVE AVAILABILITY
// ==========================================

export const approveAvailability = async (
    availabilityId,
    approverId
) => {

    const availability = await Availability.findById(
        availabilityId
    );

    if (!availability) {
        throw new Error("Availability record not found.");
    }

    if (availability.status !== "pending") {
        throw new Error(
            "Only pending availability requests can be approved."
        );
    }

    const approver = await User.findById(approverId);

    if (!approver) {
        throw new Error("Approving User does not exist.");
    }

    if (!approver.isActive) {
        throw new Error("Approving User is inactive.");
    }

    // Check whether another active request conflicts
    if (availability.availabilityType !== "weekly_off") {

        const overlappingRecords = await Availability.find({
            _id: { $ne: availabilityId },
            employeeId: availability.employeeId,
            status: "approved",
            availabilityType: { $ne: "weekly_off" },
            startDate: { $lte: availability.endDate },
            endDate: { $gte: availability.startDate }
        });

        if (overlappingRecords.length > 0) {
            throw new Error(
                "Cannot approve because another approved availability record overlaps."
            );
        }
    }

    // Step 1: Save the approval
    availability.status = "approved";
    availability.approvedBy = approverId;

    await availability.save();

    // Step 2: Automatically trigger Engine 2
    try {

        const processedRequests =
            await createChangeRequestsForApprovedAvailability(
                availability._id
            );

        console.log(
            `Availability approved. Engine 2 processed ${processedRequests.length} change request(s).`
        );

        availability.redistributionError = null;
        await availability.save();

    } catch (error) {

        // Approval is already saved.
        // Do not pretend that it was rolled back.
        console.error(
            "Availability was approved, but Engine 2 redistribution failed:",
            error.message
        );

        // Preserve the approval result while exposing
        // the redistribution error to the caller.
        availability.redistributionError = error.message;
        await availability.save();
    }

    return availability;
};


// ==========================================
// REJECT AVAILABILITY
// ==========================================

export const rejectAvailability = async (
    availabilityId,
    approverId
) => {

    const availability = await Availability.findById(
        availabilityId
    );

    if (!availability) {
        throw new Error("Availability record not found.");
    }

    if (availability.status !== "pending") {
        throw new Error(
            "Only pending availability requests can be rejected."
        );
    }

    const approver = await User.findById(approverId);

    if (!approver) {
        throw new Error("Approving User does not exist.");
    }

    if (!approver.isActive) {
        throw new Error("Approving User is inactive.");
    }

    availability.status = "rejected";
    availability.approvedBy = approverId;

    await availability.save();

    return availability;
};


// ==========================================
// CANCEL AVAILABILITY
// ==========================================

export const cancelAvailability = async (availabilityId) => {

    const availability = await Availability.findById(
        availabilityId
    );

    if (!availability) {
        throw new Error("Availability record not found.");
    }

    if (
        availability.status === "cancelled" ||
        availability.status === "rejected"
    ) {
        throw new Error(
            "This availability record cannot be cancelled."
        );
    }

    availability.status = "cancelled";

    await availability.save();

    return availability;
};
