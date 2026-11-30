
import {
  Roster,
  RosterEntry,
  Employee,
  Assignment,
  OperatingRule,
  Availability,
  PublicHoliday,
  Brand
} from "../../models/index.js";


// ============================================
// FUNCTION 1: LOAD AND VALIDATE ROSTER DATA
// ============================================

export const loadRosterGenerationData = async (rosterId) => {

  // 1. Validate roster ID.
  if (!rosterId) {
    throw new Error("Roster ID is required.");
  }

  // 2. Load the roster.
  const roster = await Roster.findById(rosterId);

  if (!roster) {
    throw new Error("Roster not found.");
  }

  if (roster.status !== "draft") {
    throw new Error("Only draft rosters can be generated.");
  }

  // 3. Load active employees.
  const employees = await Employee.find({
    employmentStatus: "active"
  }).lean();

  // 4. Load existing employee roster entries.
  // Include surrounding dates for:
  // - Weekly workload calculations.
  // - Overnight shift overlap checks.
  // - Minimum 11-hour rest validation.

// Include six calendar days before the roster period.
const weekStart = new Date(roster.periodStart);

weekStart.setUTCHours(0, 0, 0, 0);

weekStart.setUTCDate(
  weekStart.getUTCDate() - 6
);

// Include six calendar days after the roster period.
const weekEnd = new Date(roster.periodEnd);

weekEnd.setUTCHours(0, 0, 0, 0);

weekEnd.setUTCDate(
  weekEnd.getUTCDate() + 6
);

  const existingEntries = await RosterEntry.find({
    employeeId: {
      $in: employees.map(employee => employee._id)
    },
    status: {
      $in: ["scheduled", "completed"]
    },
    workDate: {
      $gte: weekStart,
      $lte: weekEnd
    }
  }).lean();

  // 5. Load active assignments overlapping the roster period.
  const assignments = await Assignment.find({
    isActive: true,
    assignmentType: {
      $in: ["primary", "backup"]
    },
    effectiveFrom: {
      $lte: roster.periodEnd
    },
    $or: [
      { effectiveUntil: null },
      { effectiveUntil: { $gte: roster.periodStart } }
    ]
  }).lean();

  // 6. Load active operating rules.
  const operatingRules = await OperatingRule.find({
    isActive: true
  }).lean();

  // 7. Load approved availability records.
  const availability = await Availability.find({
    status: "approved",
    startDate: {
      $lte: roster.periodEnd
    },
    endDate: {
      $gte: roster.periodStart
    }
  }).lean();

  // 8. Collect brand IDs from assignments and operating rules.
  const brandIds = [
    ...new Set(
      [
        ...assignments.map(item => item.brandId.toString()),
        ...operatingRules.map(item => item.brandId.toString())
      ]
    )
  ];

  // 9. Load active brands.
  const brands = await Brand.find({
    _id: {
      $in: brandIds
    },
    isActive: true
  }).lean();

  // 10. Prepare holiday filters for each brand.
  const holidayConditions = brands.map(brand => {

    const country = brand.country;
    const region = brand.region;

    if (region) {
      return {
        country,
        $or: [
          { region: null },
          { region: { $exists: false } },
          { region }
        ]
      };
    }

    // Brands without a region receive country-wide holidays only.
    return {
      country,
      $or: [
        { region: null },
        { region: { $exists: false } }
      ]
    };
  });

  // 11. Load only relevant public holidays.
  let publicHolidays = [];

  if (holidayConditions.length > 0) {
    publicHolidays = await PublicHoliday.find({
      isActive: true,
      holidayDate: {
        $gte: roster.periodStart,
        $lte: roster.periodEnd
      },
      $or: holidayConditions
    }).lean();
  }

  // 12. Return all generation inputs.
  return {
    roster,
    employees,
    assignments,
    operatingRules,
    availability,
    brands,
    publicHolidays,
    existingEntries
  };
};


// ============================================
// FUNCTION 2: CALCULATE WORKING DATES
// ============================================

export const calculateWorkingDates = ({
  periodStart,
  periodEnd,
  operatingDays,
  publicHolidays = []
}) => {

  // 1. Validate the date range.
  if (!periodStart || !periodEnd) {
    throw new Error("Roster period start and end dates are required.");
  }

  const start = new Date(periodStart);
  const end = new Date(periodEnd);

  if (
    Number.isNaN(start.getTime()) ||
    Number.isNaN(end.getTime())
  ) {
    throw new Error("Invalid roster period dates.");
  }

  if (start > end) {
    throw new Error("Roster period start cannot be after end date.");
  }

  // 2. Validate operating days.
  if (!Array.isArray(operatingDays) || operatingDays.length === 0) {
    throw new Error("At least one operating day is required.");
  }

  const validOperatingDays = operatingDays.every(
    day => Number.isInteger(day) && day >= 0 && day <= 6
  );

  if (!validOperatingDays) {
    throw new Error("Operating days must be numbers between 0 and 6.");
  }

  // 3. Convert public holidays into date strings.
  const holidayDates = new Set(
    publicHolidays.map(holiday => {
      const date = new Date(holiday.holidayDate);

      if (Number.isNaN(date.getTime())) {
        throw new Error("Invalid public holiday date.");
      }

      return date.toISOString().slice(0, 10);
    })
  );

  // 4. Prepare working dates.
  const workingDates = [];

  const currentDate = new Date(
    Date.UTC(
      start.getUTCFullYear(),
      start.getUTCMonth(),
      start.getUTCDate()
    )
  );

  const lastDate = new Date(
    Date.UTC(
      end.getUTCFullYear(),
      end.getUTCMonth(),
      end.getUTCDate()
    )
  );

  // 5. Check every date in the roster period.
  while (currentDate <= lastDate) {

    const dayOfWeek = currentDate.getUTCDay();

    const dateString = currentDate.toISOString().slice(0, 10);

    const isOperatingDay = operatingDays.includes(dayOfWeek);

    const isPublicHoliday = holidayDates.has(dateString);

    // Include only operating days that are not public holidays.
    if (isOperatingDay && !isPublicHoliday) {
      workingDates.push(new Date(currentDate));
    }

    // Move to the next calendar day.
    currentDate.setUTCDate(currentDate.getUTCDate() + 1);
  }

  return workingDates;
};
