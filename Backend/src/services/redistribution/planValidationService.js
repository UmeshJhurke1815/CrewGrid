
import {
    checkEmployeeEligibility
} from "../roster/employeeEligibilityService.js";

// Convert MongoDB ObjectId or populated reference into a string ID
const getId = (value) => {
    if (!value) return null;

    return value._id
        ? value._id.toString()
        : value.toString();
};

// Find an employee using their ID
const findEmployeeById = (employees, employeeId) => {
    return employees.find(
        employee =>
            getId(employee._id) === getId(employeeId)
    );
};

// Validate one proposed replacement allocation
export const validateReplacementAllocation = ({
    allocation,
    employees,
    assignments = [],
    availability = [],
    existingEntries = []
}) => {

    if (!allocation) {
        throw new Error("Replacement allocation is required.");
    }

    if (!Array.isArray(employees)) {
        throw new Error("Employees must be provided as an array.");
    }

    const employee = findEmployeeById(
        employees,
        allocation.employeeId
    );

    // Check whether the replacement employee exists
    if (!employee) {
        return {
            valid: false,
            employeeId: getId(allocation.employeeId),
            reasons: ["Replacement employee not found."]
        };
    }

    // Reuse Engine 1 eligibility rules
    const eligibilityResult = checkEmployeeEligibility({
        employee,

        slot: {
            slotNumber: allocation.slotNumber || 1,
            brandId: allocation.brandId,
            processId: allocation.processId,
            workDate: allocation.workDate,
            shiftName: allocation.shiftName,
            startTime: allocation.startTime,
            endTime: allocation.endTime,
            allocatedHours: allocation.allocatedHours,
            crossesMidnight: allocation.crossesMidnight ?? (allocation.endTime < allocation.startTime)
        },

        assignments,
        availability,
        existingEntries
    });

    return {
        valid: eligibilityResult.eligible,
        employeeId: getId(employee._id),
        employeeName: employee.fullName,
        reasons: eligibilityResult.reasons || []
    };
};
