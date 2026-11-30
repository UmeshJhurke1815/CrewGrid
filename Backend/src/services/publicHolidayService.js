
import { PublicHoliday } from "../models/index.js";

// ==========================================
// CREATE PUBLIC HOLIDAY
// ==========================================

export const createPublicHoliday = async (holidayData) => {

    // Step 1: Validate Holiday Name
    if (
        !holidayData.holidayName ||
        !holidayData.holidayName.trim()
    ) {
        throw new Error("Holiday name is required.");
    }

    // Step 2: Validate Holiday Date
    const holidayDate = new Date(holidayData.holidayDate);

    if (Number.isNaN(holidayDate.getTime())) {
        throw new Error("Invalid holiday date.");
    }

    // Step 3: Validate Country
    if (
        !holidayData.country ||
        !holidayData.country.trim()
    ) {
        throw new Error("Country is required.");
    }

    // Step 4: Normalize Country and Region
    const country = holidayData.country.trim().toUpperCase();

    const region = holidayData.region
        ? holidayData.region.trim().toUpperCase()
        : null;

    // Step 5: Check Duplicate Holiday
    const existingHoliday = await PublicHoliday.findOne({
        holidayDate,
        country,
        region
    });

    if (existingHoliday) {
        throw new Error(
            "A holiday already exists for this date, country and region."
        );
    }

    // Step 6: Create Holiday
    const holiday = await PublicHoliday.create({
        ...holidayData,
        holidayDate,
        country,
        region
    });

    return holiday;
};


// ==========================================
// GET ALL PUBLIC HOLIDAYS
// ==========================================

export const getAllPublicHolidays = async () => {

    return await PublicHoliday.find()
        .sort({ holidayDate: 1 });
};


// ==========================================
// GET PUBLIC HOLIDAY BY ID
// ==========================================

export const getPublicHolidayById = async (holidayId) => {

    const holiday = await PublicHoliday.findById(holidayId);

    if (!holiday) {
        throw new Error("Public holiday not found.");
    }

    return holiday;
};


// ==========================================
// GET HOLIDAYS BY COUNTRY
// ==========================================

export const getHolidaysByCountry = async (country) => {

    if (!country || !country.trim()) {
        throw new Error("Country is required.");
    }

    return await PublicHoliday.find({
        country: country.trim().toUpperCase(),
        isActive: true
    }).sort({ holidayDate: 1 });
};


// ==========================================
// GET HOLIDAYS BY DATE RANGE
// ==========================================

export const getHolidaysByDateRange = async (
    startDate,
    endDate,
    country,
    region = null
) => {

    // Validate Country
    if (!country || !country.trim()) {
        throw new Error("Country is required.");
    }

    // Validate Dates
    const start = new Date(startDate);
    const end = new Date(endDate);

    if (
        Number.isNaN(start.getTime()) ||
        Number.isNaN(end.getTime())
    ) {
        throw new Error("Invalid holiday date range.");
    }

    if (end < start) {
        throw new Error("End date cannot be before start date.");
    }

    // Normalize Country and Region
    const normalizedCountry = country.trim().toUpperCase();

    const normalizedRegion = region
        ? region.trim().toUpperCase()
        : null;

    // Include country-wide holidays and matching regional holidays
    const regionFilter = normalizedRegion
        ? { $in: [null, normalizedRegion] }
        : null;

    const query = {
        country: normalizedCountry,
        isActive: true,
        holidayDate: {
            $gte: start,
            $lte: end
        }
    };

    if (regionFilter) {
        query.region = regionFilter;
    } else {
        query.region = null;
    }

    return await PublicHoliday.find(query)
        .sort({ holidayDate: 1 });
};


// ==========================================
// UPDATE PUBLIC HOLIDAY
// ==========================================

export const updatePublicHoliday = async (
    holidayId,
    updateData
) => {

    const holiday = await PublicHoliday.findById(holidayId);

    if (!holiday) {
        throw new Error("Public holiday not found.");
    }

    // Validate Holiday Name
    if (updateData.holidayName !== undefined) {

        if (
            typeof updateData.holidayName !== "string" ||
            !updateData.holidayName.trim()
        ) {
            throw new Error("Holiday name is required.");
        }

        updateData.holidayName = updateData.holidayName.trim();
    }

    // Validate Holiday Date
    if (updateData.holidayDate !== undefined) {

        const newDate = new Date(updateData.holidayDate);

        if (Number.isNaN(newDate.getTime())) {
            throw new Error("Invalid holiday date.");
        }

        updateData.holidayDate = newDate;
    }

    // Validate Country
    if (updateData.country !== undefined) {

        if (
            typeof updateData.country !== "string" ||
            !updateData.country.trim()
        ) {
            throw new Error("Country is required.");
        }

        updateData.country = updateData.country.trim().toUpperCase();
    }

    // Validate Region
    if (updateData.region !== undefined) {

        updateData.region = updateData.region
            ? updateData.region.trim().toUpperCase()
            : null;
    }

    // Prevent duplicate holiday during update
    const finalDate = updateData.holidayDate ?? holiday.holidayDate;
    const finalCountry = updateData.country ?? holiday.country;
    const finalRegion = updateData.region !== undefined
        ? updateData.region
        : holiday.region;

    const existingHoliday = await PublicHoliday.findOne({
        _id: { $ne: holidayId },
        holidayDate: finalDate,
        country: finalCountry,
        region: finalRegion
    });

    if (existingHoliday) {
        throw new Error(
            "A holiday already exists for this date, country and region."
        );
    }

    Object.assign(holiday, updateData);

    await holiday.save();

    return holiday;
};


// ==========================================
// DEACTIVATE PUBLIC HOLIDAY
// ==========================================

export const deactivatePublicHoliday = async (holidayId) => {

    const holiday = await PublicHoliday.findById(holidayId);

    if (!holiday) {
        throw new Error("Public holiday not found.");
    }

    holiday.isActive = false;

    await holiday.save();

    return holiday;
};


// ==========================================
// ACTIVATE PUBLIC HOLIDAY
// ==========================================

export const activatePublicHoliday = async (holidayId) => {

    const holiday = await PublicHoliday.findById(holidayId);

    if (!holiday) {
        throw new Error("Public holiday not found.");
    }

    holiday.isActive = true;

    await holiday.save();

    return holiday;
};
