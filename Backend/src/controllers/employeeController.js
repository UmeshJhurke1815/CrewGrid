
import { createEmployee, deactivateEmployee, getAllEmployees, getEmployeeById, updateEmployee } from "../services/employeeService.js";

import { asyncHandler } from "../utils/asyncHandler.js";

const handleEmployeeError = (error) => {
    const message = error.message;

    if (message === "Employee code already exists.") {
        error.statusCode = 409;
        error.code = "DUPLICATE_EMPLOYEE_CODE";
    } else if (message === "Employee not found.") {
        error.statusCode = 404;
        error.code = "EMPLOYEE_NOT_FOUND";
    } else if (
        message === "User account does not exist." ||
        message === "Pod does not exist."
    ) {
        error.statusCode = 404;
        error.code = "RELATED_RESOURCE_NOT_FOUND";
    } else if (
        message === "User account is inactive." ||
        message === "Pod is inactive." ||
        message === "This User account is already linked to an Employee."
    ) {
        error.statusCode = 409;
        error.code = "EMPLOYEE_RELATIONSHIP_CONFLICT";
    } else if (
        message === "Duplicate process capabilities are not allowed." ||
        message === "One or more processes do not exist or are inactive."
    ) {
        error.statusCode = 400;
        error.code = "INVALID_EMPLOYEE_DATA";
    }

    throw error;
};

export const createEmployeeController = asyncHandler(async (req, res) => {
    try {
        const employee = await createEmployee(req.body);

        res.status(201).json({
            success: true,
            message: "Employee created successfully.",
            data: employee
        });
    } catch (error) {
        handleEmployeeError(error);
    }
});

export const getAllEmployeesController = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getAllEmployees() });
});

export const getEmployeeByIdController = asyncHandler(async (req, res) => {
  try { res.json({ success: true, data: await getEmployeeById(req.params.employeeId) }); } catch (error) { handleEmployeeError(error); }
});

export const updateEmployeeController = asyncHandler(async (req, res) => {
  try { res.json({ success: true, message: "Employee updated successfully.", data: await updateEmployee(req.params.employeeId, req.body) }); } catch (error) { handleEmployeeError(error); }
});

export const deactivateEmployeeController = asyncHandler(async (req, res) => {
  try { res.json({ success: true, message: "Employee deactivated successfully.", data: await deactivateEmployee(req.params.employeeId) }); } catch (error) { handleEmployeeError(error); }
});
