
import {
  RosterConflict,
  Roster,
  RosterEntry,
  Employee,
  Brand,
  Process,
  User
} from "../models/index.js";

// Check whether an ID is a valid MongoDB ObjectId.
const isValidId = (id) => {
  return id && id.toString().trim() !== "" &&
    /^[0-9a-fA-F]{24}$/.test(id.toString());
};

// Validate that an optional referenced document exists.
const validateOptionalReference = async (
  Model,
  id,
  fieldName
) => {
  if (id === undefined || id === null) {
    return;
  }

  if (!isValidId(id)) {
    throw new Error(`Invalid ${fieldName} ID.`);
  }

  const document = await Model.findById(id);

  if (!document) {
    throw new Error(`${fieldName} does not exist.`);
  }
};

// Validate roster and related references.
const validateConflictReferences = async (conflictData) => {
  if (!isValidId(conflictData.rosterId)) {
    throw new Error("Valid Roster ID is required.");
  }

  const roster = await Roster.findById(conflictData.rosterId);

  if (!roster) {
    throw new Error("Roster does not exist.");
  }

  await validateOptionalReference(
    Employee,
    conflictData.employeeId,
    "Employee"
  );

  await validateOptionalReference(
    Brand,
    conflictData.brandId,
    "Brand"
  );

  await validateOptionalReference(
    Process,
    conflictData.processId,
    "Process"
  );

  if (
    conflictData.rosterEntryIds !== undefined &&
    !Array.isArray(conflictData.rosterEntryIds)
  ) {
    throw new Error("Roster Entry IDs must be an array.");
  }

  if (conflictData.rosterEntryIds?.length > 0) {
    const entryIds = conflictData.rosterEntryIds;

    if (!entryIds.every(isValidId)) {
      throw new Error("One or more Roster Entry IDs are invalid.");
    }

    const uniqueIds = new Set(
      entryIds.map((id) => id.toString())
    );

    if (uniqueIds.size !== entryIds.length) {
      throw new Error("Duplicate Roster Entry IDs are not allowed.");
    }

    const entries = await RosterEntry.find({
      _id: { $in: entryIds },
      rosterId: conflictData.rosterId
    });

    if (entries.length !== entryIds.length) {
      throw new Error(
        "One or more Roster Entries do not exist in this Roster."
      );
    }
  }
};

// Validate conflict date.
const validateConflictDate = (conflictDate) => {
  if (!conflictDate) {
    throw new Error("Conflict date is required.");
  }

  const date = new Date(conflictDate);

  if (Number.isNaN(date.getTime())) {
    throw new Error("Invalid conflict date.");
  }

  return date;
};

// CREATE CONFLICT
export const createRosterConflict = async (conflictData) => {
  if (!conflictData) {
    throw new Error("Conflict data is required.");
  }

  if (!conflictData.conflictType) {
    throw new Error("Conflict type is required.");
  }

  if (!conflictData.severity) {
    throw new Error("Conflict severity is required.");
  }

  if (!conflictData.constraintType) {
    throw new Error("Constraint type is required.");
  }

  if (
    !conflictData.description ||
    conflictData.description.trim() === ""
  ) {
    throw new Error("Conflict description is required.");
  }

  if (
    conflictData.status !== undefined &&
    conflictData.status !== "open"
  ) {
    throw new Error(
      "New conflicts must have open status."
    );
  }

  if (
    conflictData.resolvedBy !== undefined &&
    conflictData.resolvedBy !== null
  ) {
    throw new Error(
      "Resolved By is managed by the conflict resolution process."
    );
  }

  if (
    conflictData.resolvedAt !== undefined &&
    conflictData.resolvedAt !== null
  ) {
    throw new Error(
      "Resolved At is managed by the conflict resolution process."
    );
  }

  await validateConflictReferences(conflictData);

  const validatedDate = validateConflictDate(
    conflictData.conflictDate
  );

  const newConflict = await RosterConflict.create({
    ...conflictData,
    conflictDate: validatedDate,
    status: "open",
    resolvedBy: null,
    resolvedAt: null
  });

  return newConflict;
};

// GET ALL CONFLICTS
export const getAllRosterConflicts = async () => {
  return await RosterConflict.find()
    .populate("rosterId")
    .populate("employeeId")
    .populate("brandId")
    .populate("processId")
    .populate("rosterEntryIds")
    .populate("resolvedBy")
    .sort({ createdAt: -1 });
};

// GET CONFLICT BY ID
export const getRosterConflictById = async (conflictId) => {
  if (!isValidId(conflictId)) {
    throw new Error("Invalid Roster Conflict ID.");
  }

  const conflict = await RosterConflict.findById(conflictId)
    .populate("rosterId")
    .populate("employeeId")
    .populate("brandId")
    .populate("processId")
    .populate("rosterEntryIds")
    .populate("resolvedBy");

  if (!conflict) {
    throw new Error("Roster Conflict does not exist.");
  }

  return conflict;
};

// GET CONFLICTS BY ROSTER
export const getConflictsByRoster = async (rosterId) => {
  if (!isValidId(rosterId)) {
    throw new Error("Invalid Roster ID.");
  }

  const roster = await Roster.findById(rosterId);

  if (!roster) {
    throw new Error("Roster does not exist.");
  }

  return await RosterConflict.find({ rosterId })
    .populate("employeeId")
    .populate("brandId")
    .populate("processId")
    .populate("rosterEntryIds")
    .populate("resolvedBy")
    .sort({ conflictDate: 1, createdAt: -1 });
};

// GET CONFLICTS BY STATUS
export const getConflictsByStatus = async (status) => {
  const allowedStatuses = [
    "open",
    "under_review",
    "resolved",
    "unresolved",
    "ignored"
  ];

  if (!allowedStatuses.includes(status)) {
    throw new Error("Invalid conflict status.");
  }

  return await RosterConflict.find({ status })
    .populate("rosterId")
    .populate("employeeId")
    .populate("brandId")
    .populate("processId")
    .populate("rosterEntryIds")
    .populate("resolvedBy")
    .sort({ createdAt: -1 });
};

// UPDATE CONFLICT DETAILS
export const updateRosterConflict = async (
  conflictId,
  updateData
) => {
  if (!isValidId(conflictId)) {
    throw new Error("Invalid Roster Conflict ID.");
  }

  if (!updateData || Object.keys(updateData).length === 0) {
    throw new Error("Update data is required.");
  }

  const conflict = await RosterConflict.findById(conflictId);

  if (!conflict) {
    throw new Error("Roster Conflict does not exist.");
  }

  if (
    ["resolved", "ignored"].includes(conflict.status)
  ) {
    throw new Error(
      "Resolved or ignored conflicts cannot be updated."
    );
  }

  const allowedFields = [
    "severity",
    "constraintType",
    "description",
    "suggestedResolution"
  ];

  const updateFields = Object.keys(updateData);

  const invalidFields = updateFields.filter(
    (field) => !allowedFields.includes(field)
  );

  if (invalidFields.length > 0) {
    throw new Error(
      `These fields cannot be updated: ${invalidFields.join(", ")}`
    );
  }

  if (
    updateData.description !== undefined &&
    (
      typeof updateData.description !== "string" ||
      updateData.description.trim() === ""
    )
  ) {
    throw new Error("Conflict description cannot be empty.");
  }

  for (const [field, value] of Object.entries(updateData)) {
    conflict[field] =
      typeof value === "string" ? value.trim() : value;
  }

  await conflict.save();

  return conflict;
};

// MARK CONFLICT UNDER REVIEW
export const markConflictUnderReview = async (conflictId) => {
  if (!isValidId(conflictId)) {
    throw new Error("Invalid Roster Conflict ID.");
  }

  const conflict = await RosterConflict.findById(conflictId);

  if (!conflict) {
    throw new Error("Roster Conflict does not exist.");
  }

  if (conflict.status !== "open") {
    throw new Error(
      "Only open conflicts can be moved under review."
    );
  }

  conflict.status = "under_review";

  await conflict.save();

  return conflict;
};

// RESOLVE CONFLICT
export const resolveRosterConflict = async (
  conflictId,
  userId
) => {
  if (!isValidId(conflictId)) {
    throw new Error("Invalid Roster Conflict ID.");
  }

  if (!isValidId(userId)) {
    throw new Error("Valid User ID is required.");
  }

  const conflict = await RosterConflict.findById(conflictId);

  if (!conflict) {
    throw new Error("Roster Conflict does not exist.");
  }

  if (
    !["open", "under_review", "unresolved"].includes(
      conflict.status
    )
  ) {
    throw new Error(
      "This conflict cannot be resolved in its current status."
    );
  }

  const user = await User.findById(userId);

  if (!user) {
    throw new Error("Resolving User does not exist.");
  }

  if (!user.isActive) {
    throw new Error("Resolving User is inactive.");
  }

  conflict.status = "resolved";
  conflict.resolvedBy = userId;
  conflict.resolvedAt = new Date();

  await conflict.save();

  return conflict;
};

// MARK CONFLICT UNRESOLVED
export const markConflictUnresolved = async (conflictId) => {
  if (!isValidId(conflictId)) {
    throw new Error("Invalid Roster Conflict ID.");
  }

  const conflict = await RosterConflict.findById(conflictId);

  if (!conflict) {
    throw new Error("Roster Conflict does not exist.");
  }

  if (
    !["open", "under_review"].includes(conflict.status)
  ) {
    throw new Error(
      "Only open or under-review conflicts can be marked unresolved."
    );
  }

  conflict.status = "unresolved";
  conflict.resolvedBy = null;
  conflict.resolvedAt = null;

  await conflict.save();

  return conflict;
};

// IGNORE CONFLICT
export const ignoreRosterConflict = async (conflictId) => {
  if (!isValidId(conflictId)) {
    throw new Error("Invalid Roster Conflict ID.");
  }

  const conflict = await RosterConflict.findById(conflictId);

  if (!conflict) {
    throw new Error("Roster Conflict does not exist.");
  }

  if (
    !["open", "under_review", "unresolved"].includes(
      conflict.status
    )
  ) {
    throw new Error(
      "This conflict cannot be ignored in its current status."
    );
  }

  conflict.status = "ignored";
  conflict.resolvedBy = null;
  conflict.resolvedAt = null;

  await conflict.save();

  return conflict;
};
