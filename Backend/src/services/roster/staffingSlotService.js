
import { calculateWorkingDates } from "./rosterGenerationService.js";

// Convert time like "09:30" into minutes.
const convertTimeToMinutes = (time) => {
  if (typeof time !== "string") {
    throw new Error("Shift time must be a string.");
  }

  const [hours, minutes] = time.split(":").map(Number);

  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    throw new Error(`Invalid shift time: ${time}`);
  }

  return hours * 60 + minutes;
};

// Calculate shift duration in hours.
const calculateShiftHours = (shift) => {
  const startMinutes = convertTimeToMinutes(shift.startTime);
  let endMinutes = convertTimeToMinutes(shift.endTime);

  if (shift.crossesMidnight) {
    endMinutes += 24 * 60;
  }

  const duration = (endMinutes - startMinutes) / 60;

  if (duration <= 0 || duration > 24) {
    throw new Error(
      `Invalid shift duration for ${shift.shiftName}.`
    );
  }

  return duration;
};

// Get public holidays applicable to a particular brand.
const getBrandHolidays = (brand, publicHolidays) => {
  return publicHolidays.filter((holiday) => {
    if (
      holiday.country?.toUpperCase() !==
      brand.country?.toUpperCase()
    ) {
      return false;
    }

    // Country-wide holidays apply to every brand in that country.
    const holidayRegion = holiday.region?.toUpperCase();
    const brandRegion = brand.region?.toUpperCase();

    if (!holidayRegion) {
      return true;
    }

    // Regional holidays apply only to matching regions.
    return Boolean(brandRegion) && holidayRegion === brandRegion;
  });
};

// Generate staffing slots for all operating rules.
export const generateStaffingSlots = ({
  periodStart,
  periodEnd,
  operatingRules,
  brands,
  publicHolidays = []
}) => {
  if (!periodStart || !periodEnd) {
    throw new Error("Roster period start and end dates are required.");
  }

  if (!Array.isArray(operatingRules) || operatingRules.length === 0) {
    throw new Error("At least one operating rule is required.");
  }

  if (!Array.isArray(brands)) {
    throw new Error("Brands must be provided as an array.");
  }

  if (!Array.isArray(publicHolidays)) {
    throw new Error("Public holidays must be an array.");
  }

  const staffingSlots = [];

  for (const rule of operatingRules) {
    const brand = brands.find(
      (item) => String(item._id) === String(rule.brandId)
    );

    if (!brand) {
      throw new Error(
        `Brand not found for operating rule ${rule._id}.`
      );
    }

    if (
      !Array.isArray(rule.shifts) ||
      !Array.isArray(rule.operatingDays) ||
      !Array.isArray(rule.staffingRequirements)
    ) {
      throw new Error(
        `Invalid operating rule configuration: ${rule._id}.`
      );
    }

    const brandHolidays = getBrandHolidays(
      brand,
      publicHolidays
    );

    // If the brand operates on public holidays, do not exclude them.
    // Otherwise, exclude all applicable public holidays.
    const holidaysToExclude = rule.operatesOnPublicHolidays
      ? []
      : brandHolidays;

    const workingDates = calculateWorkingDates({
      periodStart,
      periodEnd,
      operatingDays: rule.operatingDays,
      publicHolidays: holidaysToExclude
    });

    for (const workDate of workingDates) {
      const dayOfWeek = workDate.getUTCDay();

      // Find staffing requirements for this particular weekday.
      const dailyRequirements = rule.staffingRequirements.filter(
        (requirement) =>
          requirement.dayOfWeek === dayOfWeek
      );

      for (const requirement of dailyRequirements) {
        const shift = rule.shifts.find(
          (item) =>
            item.shiftName === requirement.shiftName
        );

        if (!shift) {
          throw new Error(
            `Shift "${requirement.shiftName}" not found in operating rule ${rule._id}.`
          );
        }

        const minimumEmployees = requirement.minimumEmployees;

        if (
          !Number.isInteger(minimumEmployees) ||
          minimumEmployees < 0
        ) {
          throw new Error(
            `Invalid minimum employee requirement for ${requirement.shiftName}.`
          );
        }

        const allocatedHours = calculateShiftHours(shift);

        // Create one slot for each required employee.
        for (
          let slotNumber = 1;
          slotNumber <= minimumEmployees;
          slotNumber++
        ) {
          staffingSlots.push({
            operatingRuleId: rule._id,
            brandId: rule.brandId,
            processId: rule.processId,

            workDate: new Date(workDate),

            dayOfWeek,

            shiftName: shift.shiftName,
            startTime: shift.startTime,
            endTime: shift.endTime,
            crossesMidnight: shift.crossesMidnight,

            allocatedHours,

            slotNumber
          });
        }
      }
    }
  }

  return staffingSlots;
};
