
import {
    createAssignment,
    getAllAssignments,
    getAssignmentById,
    deactivateAssignment
} from "../services/assignmentService.js";

import { asyncHandler } from "../utils/asyncHandler.js";

const handleAssignmentError = (error) => {
    const message = error.message;

    if (message === "Assignment not found.") {
        error.statusCode = 404;
        error.code = "ASSIGNMENT_NOT_FOUND";
    } else if (
        message === "Employee does not exist." ||
        message === "Brand does not exist." ||
        message === "Process does not exist."
    ) {
        error.statusCode = 404;
        error.code = "RELATED_RESOURCE_NOT_FOUND";
    } else if (
        message === "Cannot assign work to an inactive employee." ||
        message === "Cannot assign work to an inactive brand." ||
        message === "Cannot assign an inactive process." ||
        message === "Employee does not have the required process capability." ||
        message === "Employee already has an overlapping assignment for this Brand and Process."
    ) {
        error.statusCode = 409;
        error.code = "ASSIGNMENT_CONFLICT";
    } else if (
        message === "Invalid assignment start date." ||
        message === "Assignment end date cannot be before start date." ||
        message === "Total primary allocation cannot exceed 100%."
    ) {
        error.statusCode = 400;
        error.code = "INVALID_ASSIGNMENT_DATA";
    }

    throw error;
};

export const createAssignmentController = asyncHandler(async (req, res) => {
    try {
        const assignment = await createAssignment(req.body);

        res.status(201).json({
            success: true,
            message: "Assignment created successfully.",
            data: assignment
        });
    } catch (error) {
        handleAssignmentError(error);
    }
});

export const getAllAssignmentsController = asyncHandler(async (req, res) => {
    const assignments = await getAllAssignments();

    res.status(200).json({
        success: true,
        count: assignments.length,
        data: assignments
    });
});

export const getAssignmentByIdController = asyncHandler(async (req, res) => {
    try {
        const assignment = await getAssignmentById(req.params.assignmentId);

        res.status(200).json({
            success: true,
            data: assignment
        });
    } catch (error) {
        handleAssignmentError(error);
    }
});

export const deactivateAssignmentController = asyncHandler(async (req, res) => {
    try {
        const assignment = await deactivateAssignment(req.params.assignmentId);

        res.status(200).json({
            success: true,
            message: "Assignment deactivated successfully.",
            data: assignment
        });
    } catch (error) {
        handleAssignmentError(error);
    }
});
