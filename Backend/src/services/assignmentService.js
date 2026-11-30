
import {
  Assignment,
  Employee,
  Brand,
  Process
} from "../models/index.js";

// Create a new Assignment
export const createAssignment = async (assignmentData) => {

  // Step 1: Validate Employee
  const employee = await Employee.findById(
    assignmentData.employeeId
  );

  if (!employee) {
    throw new Error("Employee does not exist.");
  }

  if (employee.employmentStatus !== "active") {
    throw new Error("Cannot assign work to an inactive employee.");
  }

  // Step 2: Validate Brand
  const brand = await Brand.findById(
    assignmentData.brandId
  );

  if (!brand) {
    throw new Error("Brand does not exist.");
  }

  if (!brand.isActive) {
    throw new Error("Cannot assign work to an inactive brand.");
  }

  // Step 3: Validate Process
  const createdProcess = await Process.findById(
    assignmentData.processId
  );

  if (!createdProcess) {
    throw new Error("Process does not exist.");
  }

  if (!createdProcess.isActive) {
    throw new Error("Cannot assign an inactive process.");
  }

  // Step 4: Check Employee Process capability
  const hasCapability = employee.processCapabilities.some(
    (capability) =>
      capability.process.toString() ===
      assignmentData.processId.toString()
  );

  if (!hasCapability) {
    throw new Error(
      "Employee does not have the required process capability."
    );
  }

  // Step 5: Validate assignment dates
  const effectiveFrom = new Date(assignmentData.effectiveFrom);

  const effectiveUntil = assignmentData.effectiveUntil
    ? new Date(assignmentData.effectiveUntil)
    : null;

  if (Number.isNaN(effectiveFrom.getTime())) {
    throw new Error("Invalid assignment start date.");
  }

  if (
    effectiveUntil &&
    (
      Number.isNaN(effectiveUntil.getTime()) ||
      effectiveUntil < effectiveFrom
    )
  ) {
    throw new Error("Assignment end date cannot be before start date.");
  }

  // Step 6: Check overlapping assignments
  const existingAssignments = await Assignment.find({
    employeeId: assignmentData.employeeId,
    brandId: assignmentData.brandId,
    processId: assignmentData.processId,
    isActive: true
  });

  const hasDateOverlap = existingAssignments.some((existing) => {

    const existingEnd = existing.effectiveUntil
      ? new Date(existing.effectiveUntil)
      : new Date("9999-12-31");

    const newEnd = effectiveUntil || new Date("9999-12-31");

    return (
      effectiveFrom <= existingEnd &&
      newEnd >= existing.effectiveFrom
    );
  });

  if (hasDateOverlap) {
    throw new Error(
      "Employee already has an overlapping assignment for this Brand and Process."
    );
  }

  // Step 7: Apply default Assignment Type
  // If no type is supplied, treat it as primary
  const assignmentType = assignmentData.assignmentType || "primary";

  // Step 8: Validate Primary allocation percentage
  if (assignmentType === "primary") {

    const existingPrimaryAssignments = await Assignment.find({
      employeeId: assignmentData.employeeId,
      assignmentType: "primary",
      isActive: true,
      effectiveFrom: {
        $lte: effectiveUntil || new Date("9999-12-31")
      },
      $or: [
        { effectiveUntil: null },
        { effectiveUntil: { $gte: effectiveFrom } }
      ]
    });

    const totalAllocation = existingPrimaryAssignments.reduce(
      (total, assignment) =>
        total + assignment.allocationPercentage,
      0
    );

    if (
      totalAllocation + assignmentData.allocationPercentage > 100
    ) {
      throw new Error(
        "Total primary allocation cannot exceed 100%."
      );
    }
  }

  // Step 9: Create Assignment
  const assignment = await Assignment.create(assignmentData);

  return assignment;
};


// Get all Assignments
export const getAllAssignments = async () => {

  return await Assignment.find()
    .populate("employeeId", "fullName employeeCode")
    .populate("brandId", "brandName brandCode")
    .populate("processId", "processName processCode")
    .sort({ createdAt: -1 });
};


// Get Assignment by ID
export const getAssignmentById = async (assignmentId) => {

  const assignment = await Assignment.findById(assignmentId)
    .populate("employeeId", "fullName employeeCode")
    .populate("brandId", "brandName brandCode")
    .populate("processId", "processName processCode");

  if (!assignment) {
    throw new Error("Assignment not found.");
  }

  return assignment;
};


// Deactivate Assignment
export const deactivateAssignment = async (assignmentId) => {

  const assignment = await Assignment.findById(assignmentId);

  if (!assignment) {
    throw new Error("Assignment not found.");
  }

  assignment.isActive = false;

  await assignment.save();

  return assignment;
};
