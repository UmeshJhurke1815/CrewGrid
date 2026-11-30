
import {
    RosterEntry,
    Roster,
    Employee,
    Brand,
    Process,
    Assignment
} from "../models/index.js";

// Increment the roster's edit revision whenever an entry changes.
// Increment the roster's edit revision whenever an entry changes.
const bumpRosterRevision = async (rosterId) => {
    const result = await Roster.updateOne(
        { _id: rosterId },
        {
            $inc: {
                revision: 1
            }
        }
    );

    if (result.matchedCount !== 1) {
        throw new Error("Roster not found while updating its revision.");
    }
};

// ==========================================
// HELPER: VALIDATE TIME FORMAT
// ==========================================

const isValidTime = (time) => {
    return (
        typeof time === "string" &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(time)
    );
};


// ==========================================
// HELPER: CONVERT TIME INTO MINUTES
// ==========================================

const convertTimeToMinutes = (time) => {
    const [hours, minutes] = time.split(":").map(Number);

    return hours * 60 + minutes;
};


// ==========================================
// HELPER: GET ENTRY DATE INTERVAL
// ==========================================

const getEntryInterval = (workDate, startTime, endTime) => {

    const start = new Date(workDate);
    start.setUTCHours(0, 0, 0, 0);

    const startMinutes = convertTimeToMinutes(startTime);
    const endMinutes = convertTimeToMinutes(endTime);

    const startDateTime = new Date(
        start.getTime() + startMinutes * 60 * 1000
    );

    let endDateTime = new Date(
        start.getTime() + endMinutes * 60 * 1000
    );

    // If end time is earlier than start time,
    // the shift continues into the next day.
    if (endMinutes < startMinutes) {
        endDateTime = new Date(
            endDateTime.getTime() + 24 * 60 * 60 * 1000
        );
    }

    return {
        startDateTime,
        endDateTime
    };
};


// ==========================================
// HELPER: VALIDATE ROSTER ENTRY DATA
// ==========================================

const validateRosterEntry = async (entryData) => {

    // Step 1: Validate Roster
    const roster = await Roster.findById(entryData.rosterId);

    if (!roster) {
        throw new Error("Roster does not exist.");
    }

    if (roster.status === "archived") {
        throw new Error("Cannot add entries to an archived roster.");
    }

    // Step 2: Validate Employee
    const employee = await Employee.findById(entryData.employeeId);

    if (!employee) {
        throw new Error("Employee does not exist.");
    }

    if (employee.employmentStatus !== "active") {
        throw new Error("Cannot schedule an inactive employee.");
    }

    // Step 3: Validate Brand
    const brand = await Brand.findById(entryData.brandId);

    if (!brand) {
        throw new Error("Brand does not exist.");
    }

    if (!brand.isActive) {
        throw new Error("Cannot schedule work for an inactive brand.");
    }

    // Step 4: Validate Process
    const createdProcess = await Process.findById(entryData.processId);

    if (!createdProcess) {
        throw new Error("Process does not exist.");
    }

    if (!createdProcess.isActive) {
        throw new Error("Cannot schedule an inactive process.");
    }

    // Step 5: Validate Work Date
    const workDate = new Date(entryData.workDate);

    if (Number.isNaN(workDate.getTime())) {
        throw new Error("Invalid work date.");
    }

    if (
        workDate < roster.periodStart ||
        workDate > roster.periodEnd
    ) {
        throw new Error("Work date must be within the roster period.");
    }

    // Step 6: Validate Shift Name
    if (
        typeof entryData.shiftName !== "string" ||
        !entryData.shiftName.trim()
    ) {
        throw new Error("Shift name is required.");
    }

    // Step 7: Validate Start and End Times
    if (
        !isValidTime(entryData.startTime) ||
        !isValidTime(entryData.endTime)
    ) {
        throw new Error("Invalid shift time format.");
    }

    if (entryData.startTime === entryData.endTime) {
        throw new Error("Shift start and end times cannot be the same.");
    }

    // Step 8: Calculate Allocated Hours
    const startMinutes = convertTimeToMinutes(entryData.startTime);
    const endMinutes = convertTimeToMinutes(entryData.endTime);

    let durationMinutes = endMinutes - startMinutes;

    if (durationMinutes < 0) {
        durationMinutes += 24 * 60;
    }

    const allocatedHours = durationMinutes / 60;

    if (
        entryData.allocatedHours !== undefined &&
        Number(entryData.allocatedHours) !== allocatedHours
    ) {
        throw new Error(
            "Allocated hours do not match the shift duration."
        );
    }

    // Step 9: Validate Optional Assignment
    if (entryData.assignmentId) {

        const assignment = await Assignment.findById(
            entryData.assignmentId
        );

        if (!assignment) {
            throw new Error("Assignment does not exist.");
        }

        if (!assignment.isActive) {
            throw new Error("Assignment is inactive.");
        }

        if (
            assignment.employeeId.toString() !==
                entryData.employeeId.toString() ||
            assignment.brandId.toString() !==
                entryData.brandId.toString() ||
            assignment.processId.toString() !==
                entryData.processId.toString()
        ) {
            throw new Error(
                "Assignment does not match the Employee, Brand and Process."
            );
        }

        const assignmentStart = new Date(assignment.effectiveFrom);

        const assignmentEnd = assignment.effectiveUntil
            ? new Date(assignment.effectiveUntil)
            : null;

        if (
            workDate < assignmentStart ||
            (assignmentEnd && workDate > assignmentEnd)
        ) {
            throw new Error(
                "Work date is outside the Assignment effective period."
            );
        }
    }

    return {
        roster,
        employee,
        brand,
        process: createdProcess,
        workDate,
        allocatedHours
    };
};


// ==========================================
// HELPER: CHECK EMPLOYEE SHIFT OVERLAP
// ==========================================

const checkEmployeeOverlap = async (
    entryData,
    excludeEntryId = null
) => {

    const newInterval = getEntryInterval(
        entryData.workDate,
        entryData.startTime,
        entryData.endTime
    );

    const query = {
        employeeId: entryData.employeeId,
        status: "scheduled"
    };

    if (excludeEntryId) {
        query._id = { $ne: excludeEntryId };
    }

    const existingEntries = await RosterEntry.find(query);

    for (const existing of existingEntries) {

        const existingInterval = getEntryInterval(
            existing.workDate,
            existing.startTime,
            existing.endTime
        );

        const hasOverlap =
            newInterval.startDateTime < existingInterval.endDateTime &&
            newInterval.endDateTime > existingInterval.startDateTime;

        if (hasOverlap) {
            throw new Error(
                "Employee already has an overlapping scheduled shift."
            );
        }
    }
};


// ==========================================
// CREATE ROSTER ENTRY
// ==========================================

export const createRosterEntry = async (entryData) => {

    // Step 1: Validate all references and shift details
    const validatedData = await validateRosterEntry(entryData);

    // Step 2: Check employee shift overlap
    await checkEmployeeOverlap(entryData);

    // Step 3: Create Roster Entry
    const rosterEntry = await RosterEntry.create({
        ...entryData,
        workDate: validatedData.workDate,
        shiftName: entryData.shiftName.trim(),
        allocatedHours: validatedData.allocatedHours,
        crossesMidnight: entryData.endTime < entryData.startTime
    });

    await bumpRosterRevision(entryData.rosterId);

    return rosterEntry;
};


// ==========================================
// GET ALL ROSTER ENTRIES
// ==========================================

export const getAllRosterEntries = async () => {

    return await RosterEntry.find()
        .populate("rosterId")
        .populate("employeeId", "fullName employeeCode")
        .populate("brandId", "brandName brandCode")
        .populate("processId", "processName processCode")
        .populate("assignmentId")
        .sort({ workDate: 1, startTime: 1 });
};


// ==========================================
// GET ROSTER ENTRY BY ID
// ==========================================

export const getRosterEntryById = async (entryId) => {

    const entry = await RosterEntry.findById(entryId)
        .populate("rosterId")
        .populate("employeeId", "fullName employeeCode")
        .populate("brandId", "brandName brandCode")
        .populate("processId", "processName processCode")
        .populate("assignmentId");

    if (!entry) {
        throw new Error("Roster Entry not found.");
    }

    return entry;
};


// ==========================================
// GET ENTRIES BY ROSTER
// ==========================================

export const getEntriesByRoster = async (rosterId) => {

    const roster = await Roster.findById(rosterId);

    if (!roster) {
        throw new Error("Roster does not exist.");
    }

    return await RosterEntry.find({ rosterId })
        .populate("employeeId", "fullName employeeCode")
        .populate("brandId", "brandName brandCode")
        .populate("processId", "processName processCode")
        .sort({ workDate: 1, startTime: 1 });
};


// ==========================================
// GET ENTRIES BY EMPLOYEE
// ==========================================

export const getEntriesByEmployee = async (employeeId) => {

    const employee = await Employee.findById(employeeId);

    if (!employee) {
        throw new Error("Employee does not exist.");
    }

    return await RosterEntry.find({
        employeeId,
        status: "scheduled"
    })
        .populate("rosterId")
        .populate("brandId", "brandName brandCode")
        .populate("processId", "processName processCode")
        .sort({ workDate: 1, startTime: 1 });
};


// ==========================================
// UPDATE ROSTER ENTRY
// ==========================================

export const updateRosterEntry = async (entryId, updateData) => {

    const entry = await RosterEntry.findById(entryId);

    if (!entry) {
        throw new Error("Roster Entry not found.");
    }

    if (entry.status !== "scheduled") {
        throw new Error("Only scheduled entries can be updated.");
    }

    // Prevent changing system-managed fields
    const allowedFields = [
        "employeeId",
        "brandId",
        "processId",
        "assignmentId",
        "workDate",
        "shiftName",
        "startTime",
        "endTime",
        "allocationType",
        "source",
        "notes"
    ];

    const invalidFields = Object.keys(updateData).filter(
        (field) => !allowedFields.includes(field)
    );

    if (invalidFields.length > 0) {
        throw new Error(
            `These fields cannot be updated: ${invalidFields.join(", ")}`
        );
    }

    // Build complete updated entry data
    const updatedData = {
        rosterId: entry.rosterId,
        employeeId: updateData.employeeId ?? entry.employeeId,
        brandId: updateData.brandId ?? entry.brandId,
        processId: updateData.processId ?? entry.processId,
        assignmentId: updateData.assignmentId !== undefined
            ? updateData.assignmentId
            : entry.assignmentId,
        workDate: updateData.workDate ?? entry.workDate,
        shiftName: updateData.shiftName ?? entry.shiftName,
        startTime: updateData.startTime ?? entry.startTime,
        endTime: updateData.endTime ?? entry.endTime,
        crossesMidnight: (updateData.endTime ?? entry.endTime) < (updateData.startTime ?? entry.startTime),
        allocationType: updateData.allocationType ?? entry.allocationType,
        source: updateData.source ?? entry.source
    };

    // Validate updated references and shift
    const validatedData = await validateRosterEntry(updatedData);

    // Check overlap excluding the current entry
    await checkEmployeeOverlap(updatedData, entry._id);

    // Apply updated values
    Object.assign(entry, updatedData);

    entry.workDate = validatedData.workDate;
    entry.shiftName = updatedData.shiftName.trim();
    entry.allocatedHours = validatedData.allocatedHours;

    if (updateData.notes !== undefined) {
        entry.notes = updateData.notes;
    }

    await entry.save();
    await bumpRosterRevision(entry.rosterId);

    return entry;
};


// ==========================================
// CANCEL ROSTER ENTRY
// ==========================================

export const cancelRosterEntry = async (entryId) => {

    const entry = await RosterEntry.findById(entryId);

    if (!entry) {
        throw new Error("Roster Entry not found.");
    }

    if (entry.status === "cancelled") {
        throw new Error("Roster Entry is already cancelled.");
    }

    entry.status = "cancelled";

    await entry.save();
    await bumpRosterRevision(entry.rosterId);

    return entry;
};
