
import {
    Roster,
    User
} from "../models/index.js";

// ==========================================
// CREATE MONTHLY ROSTER
// ==========================================

export const createRoster = async (rosterData) => {

    // Step 1: Validate Roster Name
    if (
        !rosterData.rosterName ||
        !rosterData.rosterName.trim()
    ) {
        throw new Error("Roster name is required.");
    }

    // Step 2: Validate Month
    const month = Number(rosterData.month);

    if (
        !Number.isInteger(month) ||
        month < 1 ||
        month > 12
    ) {
        throw new Error("Month must be between 1 and 12.");
    }

    // Step 3: Validate Year
    const year = Number(rosterData.year);

    if (
        !Number.isInteger(year) ||
        year < 2000
    ) {
        throw new Error("Invalid roster year.");
    }

    // Step 4: Validate User who generates the roster
    const generatedBy = await User.findById(
        rosterData.generatedBy
    );

    if (!generatedBy) {
        throw new Error("Roster generating User does not exist.");
    }

    if (!generatedBy.isActive) {
        throw new Error("Inactive User cannot generate a roster.");
    }

    // Step 5: Calculate Full Month Dates
    const periodStart = new Date(
        Date.UTC(year, month - 1, 1)
    );

    const periodEnd = new Date(
        Date.UTC(year, month, 0)
    );

    // Step 6: Generate Next Version Number
    const latestRoster = await Roster.findOne({
        month,
        year
    }).sort({ version: -1 });

    const version = latestRoster
        ? latestRoster.version + 1
        : 1;

    // Step 7: Create Roster
    const roster = await Roster.create({
        rosterName: rosterData.rosterName.trim(),
        month,
        year,
        periodStart,
        periodEnd,
        version,
        generatedBy: generatedBy._id,
        status: "draft"
    });

    return roster;
};


// ==========================================
// GET ALL ROSTERS
// ==========================================

export const getAllRosters = async () => {

    return await Roster.find()
        .populate("generatedBy", "name email role")
        .sort({ year: -1, month: -1, version: -1 });
};


// ==========================================
// GET ROSTER BY ID
// ==========================================

export const getRosterById = async (rosterId) => {

    const roster = await Roster.findById(rosterId)
        .populate("generatedBy", "name email role");

    if (!roster) {
        throw new Error("Roster not found.");
    }

    return roster;
};


// ==========================================
// GET ROSTERS BY MONTH AND YEAR
// ==========================================

export const getRostersByMonth = async (month, year) => {

    const normalizedMonth = Number(month);
    const normalizedYear = Number(year);

    if (
        !Number.isInteger(normalizedMonth) ||
        normalizedMonth < 1 ||
        normalizedMonth > 12
    ) {
        throw new Error("Month must be between 1 and 12.");
    }

    if (
        !Number.isInteger(normalizedYear) ||
        normalizedYear < 2000
    ) {
        throw new Error("Invalid roster year.");
    }

    return await Roster.find({
        month: normalizedMonth,
        year: normalizedYear
    })
        .populate("generatedBy", "name email role")
        .sort({ version: -1 });
};


// ==========================================
// UPDATE ROSTER
// ==========================================

export const updateRoster = async (
    rosterId,
    updateData
) => {

    const roster = await Roster.findById(rosterId);

    if (!roster) {
        throw new Error("Roster not found.");
    }

    // Only draft rosters can be updated
    if (roster.status !== "draft") {
        throw new Error(
            "Only draft rosters can be updated."
        );
    }

    // Prevent changing system-managed fields
    const allowedFields = ["rosterName"];

    const requestedFields = Object.keys(updateData);

    const invalidFields = requestedFields.filter(
        (field) => !allowedFields.includes(field)
    );

    if (invalidFields.length > 0) {
        throw new Error(
            `These fields cannot be updated: ${invalidFields.join(", ")}`
        );
    }

    // Validate Roster Name
    if (updateData.rosterName !== undefined) {

        if (
            typeof updateData.rosterName !== "string" ||
            !updateData.rosterName.trim()
        ) {
            throw new Error("Roster name is required.");
        }

        roster.rosterName = updateData.rosterName.trim();
    }

    await roster.save();

    return roster;
};


// ==========================================
// PUBLISH ROSTER
// ==========================================

export const publishRoster = async (rosterId) => {

    const roster = await Roster.findById(rosterId);

    if (!roster) {
        throw new Error("Roster not found.");
    }

    if (roster.status !== "draft") {
        throw new Error(
            "Only draft rosters can be published."
        );
    }

    roster.status = "published";
    roster.publishedAt = new Date();

    await roster.save();

    return roster;
};


// ==========================================
// ARCHIVE ROSTER
// ==========================================

export const archiveRoster = async (rosterId) => {

    const roster = await Roster.findById(rosterId);

    if (!roster) {
        throw new Error("Roster not found.");
    }

    if (roster.status === "archived") {
        throw new Error("Roster is already archived.");
    }

    roster.status = "archived";

    await roster.save();

    return roster;
};
