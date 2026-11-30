
import {
    OperatingRule,
    Brand,
    Process
} from "../models/index.js";

// ==========================================
// CREATE OPERATING RULE
// ==========================================

export const createOperatingRule = async (ruleData) => {

    // Step 1: Validate Brand
    const brand = await Brand.findById(ruleData.brandId);

    if (!brand) {
        throw new Error("Brand does not exist.");
    }

    if (!brand.isActive) {
        throw new Error("Cannot create rules for an inactive brand.");
    }

    // Step 2: Validate Process
    const createdProcess = await Process.findById(ruleData.processId);

    if (!createdProcess) {
        throw new Error("Process does not exist.");
    }

    if (!createdProcess.isActive) {
        throw new Error("Cannot create rules for an inactive process.");
    }

    // Step 3: Check duplicate Operating Rule
    const existingRule = await OperatingRule.findOne({
        brandId: ruleData.brandId,
        processId: ruleData.processId
    });

    if (existingRule) {
        throw new Error(
            "An operating rule already exists for this Brand and Process."
        );
    }

    // Step 4: Validate operating days
    if (
        !Array.isArray(ruleData.operatingDays) ||
        ruleData.operatingDays.length === 0
    ) {
        throw new Error("At least one operating day is required.");
    }

    const uniqueDays = new Set(ruleData.operatingDays);

    if (uniqueDays.size !== ruleData.operatingDays.length) {
        throw new Error("Duplicate operating days are not allowed.");
    }

    if (
        ruleData.operatingDays.some(
            (day) => !Number.isInteger(day) || day < 0 || day > 6
        )
    ) {
        throw new Error("Operating days must be between 0 and 6.");
    }

    // Step 5: Validate shifts
    if (!Array.isArray(ruleData.shifts) || ruleData.shifts.length === 0) {
        throw new Error("At least one shift is required.");
    }

    const shiftNames = new Set();

    for (const shift of ruleData.shifts) {

        if (!shift.shiftName || !shift.shiftName.trim()) {
            throw new Error("Shift name is required.");
        }

        const normalizedName = shift.shiftName.trim().toLowerCase();

        if (shiftNames.has(normalizedName)) {
            throw new Error("Duplicate shift names are not allowed.");
        }

        shiftNames.add(normalizedName);

        const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

        if (
            !timeRegex.test(shift.startTime) ||
            !timeRegex.test(shift.endTime)
        ) {
            throw new Error("Invalid shift time format. Use HH:mm.");
        }

        const startMinutes =
            Number(shift.startTime.slice(0, 2)) * 60 +
            Number(shift.startTime.slice(3, 5));

        const endMinutes =
            Number(shift.endTime.slice(0, 2)) * 60 +
            Number(shift.endTime.slice(3, 5));

        if (startMinutes === endMinutes) {
            throw new Error("Shift start and end times cannot be the same.");
        }

        const crossesMidnight = endMinutes < startMinutes;

        if (shift.crossesMidnight !== crossesMidnight) {
            throw new Error(
                "Shift crossesMidnight value does not match its time range."
            );
        }
    }

    // Step 6: Validate staffing requirements
    if (
        !Array.isArray(ruleData.staffingRequirements) ||
        ruleData.staffingRequirements.length === 0
    ) {
        throw new Error("At least one staffing requirement is required.");
    }

    const staffingKeys = new Set();

    for (const requirement of ruleData.staffingRequirements) {

        if (
            !Number.isInteger(requirement.dayOfWeek) ||
            requirement.dayOfWeek < 0 ||
            requirement.dayOfWeek > 6
        ) {
            throw new Error("Staffing day must be between 0 and 6.");
        }

        if (!ruleData.operatingDays.includes(requirement.dayOfWeek)) {
            throw new Error(
                "Staffing requirement day must be an operating day."
            );
        }

        const matchingShift = ruleData.shifts.find(
            (shift) => shift.shiftName === requirement.shiftName
        );

        if (!matchingShift) {
            throw new Error(
                "Staffing requirement references an unknown shift."
            );
        }

        if (
            !Number.isInteger(requirement.minimumEmployees) ||
            requirement.minimumEmployees < 1
        ) {
            throw new Error(
                "Minimum employees must be a positive integer."
            );
        }

        const staffingKey =
            `${requirement.dayOfWeek}-${requirement.shiftName}`;

        if (staffingKeys.has(staffingKey)) {
            throw new Error(
                "Duplicate staffing requirements are not allowed for the same day and shift."
            );
        }

        staffingKeys.add(staffingKey);
    }

    // Step 7: Create Operating Rule
    const operatingRule = await OperatingRule.create(ruleData);

    return operatingRule;
};


// ==========================================
// GET ALL OPERATING RULES
// ==========================================

export const getAllOperatingRules = async () => {

    return await OperatingRule.find()
        .populate("brandId", "brandName brandCode")
        .populate("processId", "processName processCode")
        .sort({ createdAt: -1 });
};


// ==========================================
// GET OPERATING RULE BY ID
// ==========================================

export const getOperatingRuleById = async (ruleId) => {

    const operatingRule = await OperatingRule.findById(ruleId)
        .populate("brandId", "brandName brandCode")
        .populate("processId", "processName processCode");

    if (!operatingRule) {
        throw new Error("Operating rule not found.");
    }

    return operatingRule;
};


// ==========================================
// UPDATE OPERATING RULE
// ==========================================

export const updateOperatingRule = async (ruleId, updateData) => {

    const operatingRule = await OperatingRule.findById(ruleId);

    if (!operatingRule) {
        throw new Error("Operating rule not found.");
    }

    // Prevent changing the Brand or Process through this operation
    if (updateData.brandId || updateData.processId) {
        throw new Error(
            "Brand and Process cannot be changed. Create a separate operating rule instead."
        );
    }

    // Validate updated operating days
    if (updateData.operatingDays !== undefined) {

        const days = updateData.operatingDays;

        if (!Array.isArray(days) || days.length === 0) {
            throw new Error("At least one operating day is required.");
        }

        if (new Set(days).size !== days.length) {
            throw new Error("Duplicate operating days are not allowed.");
        }

        if (
            days.some(
                (day) => !Number.isInteger(day) || day < 0 || day > 6
            )
        ) {
            throw new Error("Operating days must be between 0 and 6.");
        }
    }

    // Build complete updated configuration
    const updatedData = {
        operatingDays:
            updateData.operatingDays ?? operatingRule.operatingDays,

        operatesOnPublicHolidays:
            updateData.operatesOnPublicHolidays ??
            operatingRule.operatesOnPublicHolidays,

        shifts:
            updateData.shifts ?? operatingRule.shifts,

        staffingRequirements:
            updateData.staffingRequirements ??
            operatingRule.staffingRequirements
    };

    // Validate complete configuration, including unchanged fields
    const shiftNames = new Set();

    if (!Array.isArray(updatedData.shifts) || updatedData.shifts.length === 0) {
        throw new Error("At least one shift is required.");
    }

    for (const shift of updatedData.shifts) {

        if (!shift.shiftName || !shift.shiftName.trim()) {
            throw new Error("Shift name is required.");
        }

        const normalizedName = shift.shiftName.trim().toLowerCase();

        if (shiftNames.has(normalizedName)) {
            throw new Error("Duplicate shift names are not allowed.");
        }

        shiftNames.add(normalizedName);

        const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

        if (
            !timeRegex.test(shift.startTime) ||
            !timeRegex.test(shift.endTime)
        ) {
            throw new Error("Invalid shift time format. Use HH:mm.");
        }

        const startMinutes =
            Number(shift.startTime.slice(0, 2)) * 60 +
            Number(shift.startTime.slice(3, 5));

        const endMinutes =
            Number(shift.endTime.slice(0, 2)) * 60 +
            Number(shift.endTime.slice(3, 5));

        if (startMinutes === endMinutes) {
            throw new Error("Shift start and end times cannot be the same.");
        }

        const crossesMidnight = endMinutes < startMinutes;

        if (shift.crossesMidnight !== crossesMidnight) {
            throw new Error(
                "Shift crossesMidnight value does not match its time range."
            );
        }
    }

    if (
        !Array.isArray(updatedData.staffingRequirements) ||
        updatedData.staffingRequirements.length === 0
    ) {
        throw new Error("At least one staffing requirement is required.");
    }

    const staffingKeys = new Set();

    for (const requirement of updatedData.staffingRequirements) {

        if (
            !Number.isInteger(requirement.dayOfWeek) ||
            requirement.dayOfWeek < 0 ||
            requirement.dayOfWeek > 6
        ) {
            throw new Error("Staffing day must be between 0 and 6.");
        }

        if (!updatedData.operatingDays.includes(requirement.dayOfWeek)) {
            throw new Error(
                "Staffing requirement day must be an operating day."
            );
        }

        if (
            !updatedData.shifts.some(
                (shift) => shift.shiftName === requirement.shiftName
            )
        ) {
            throw new Error(
                "Staffing requirement references an unknown shift."
            );
        }

        if (
            !Number.isInteger(requirement.minimumEmployees) ||
            requirement.minimumEmployees < 1
        ) {
            throw new Error(
                "Minimum employees must be a positive integer."
            );
        }

        const staffingKey =
            `${requirement.dayOfWeek}-${requirement.shiftName}`;

        if (staffingKeys.has(staffingKey)) {
            throw new Error(
                "Duplicate staffing requirements are not allowed for the same day and shift."
            );
        }

        staffingKeys.add(staffingKey);
    }

    // Apply validated changes
    Object.assign(operatingRule, updatedData);

    await operatingRule.save();

    return operatingRule;
};


// ==========================================
// DEACTIVATE OPERATING RULE
// ==========================================

export const deactivateOperatingRule = async (ruleId) => {

    const operatingRule = await OperatingRule.findById(ruleId);

    if (!operatingRule) {
        throw new Error("Operating rule not found.");
    }

    operatingRule.isActive = false;

    await operatingRule.save();

    return operatingRule;
};
