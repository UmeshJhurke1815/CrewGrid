
const MINIMUM_REST_HOURS = 11;
const MINIMUM_REST_MILLISECONDS =
  MINIMUM_REST_HOURS * 60 * 60 * 1000;

const MAX_CONSECUTIVE_WORKING_DAYS = 6;

const toId = (value) => {
  if (value && typeof value === "object" && value._id) {
    return String(value._id);
  }

  return String(value);
};

// Convert a date into a UTC date string.
const getDateKey = (date) => {
  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    throw new Error("Invalid date provided.");
  }

  return parsedDate.toISOString().slice(0, 10);
};

// Convert HH:mm into minutes.
const convertTimeToMinutes = (time) => {
  if (typeof time !== "string") {
    throw new Error("Invalid shift time.");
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
    throw new Error(`Invalid time: ${time}`);
  }

  return hours * 60 + minutes;
};

// Get the start and end timestamps of a shift.
const getShiftInterval = (
  workDate,
  startTime,
  endTime,
  crossesMidnight = false
) => {
  const dateKey = getDateKey(workDate);
  const startMinutes = convertTimeToMinutes(startTime);
  let endMinutes = convertTimeToMinutes(endTime);

  if (crossesMidnight) {
    endMinutes += 24 * 60;
  }

  if (endMinutes <= startMinutes || endMinutes > 48 * 60) {
    throw new Error("Invalid shift duration.");
  }

  const start = new Date(`${dateKey}T00:00:00.000Z`);
  const end = new Date(start);

  start.setUTCMinutes(startMinutes);
  end.setUTCMinutes(endMinutes);

  return {
    start: start.getTime(),
    end: end.getTime()
  };
};

// Check whether two time intervals overlap.
const intervalsOverlap = (first, second) => {
  return first.start < second.end && second.start < first.end;
};

// Check whether an assignment is valid on the slot date.
const hasValidPrimaryAssignment = ({
  employee,
  slot,
  assignments
}) => {
  const slotDate = getDateKey(slot.workDate);

  return assignments.some((assignment) => {
    if (
      toId(assignment.employeeId) !== toId(employee._id) ||
      toId(assignment.brandId) !== toId(slot.brandId) ||
      toId(assignment.processId) !== toId(slot.processId)
    ) {
      return false;
    }

    if (
      assignment.assignmentType !== "primary" ||
      assignment.isActive !== true
    ) {
      return false;
    }

    const effectiveFrom = getDateKey(assignment.effectiveFrom);

    const effectiveUntil = assignment.effectiveUntil
      ? getDateKey(assignment.effectiveUntil)
      : null;

    return (
      slotDate >= effectiveFrom &&
      (!effectiveUntil || slotDate <= effectiveUntil)
    );
  });
};

// Check approved availability records.
const hasAvailabilityConflict = ({
  employee,
  slot,
  availability
}) => {
  const slotDate = getDateKey(slot.workDate);
  const slotDay = new Date(
    `${slotDate}T00:00:00.000Z`
  ).getUTCDay();

  const slotInterval = getShiftInterval(
    slot.workDate,
    slot.startTime,
    slot.endTime,
    slot.crossesMidnight ?? (slot.endTime < slot.startTime)
  );

  return availability.some((record) => {
    if (
      toId(record.employeeId) !== toId(employee._id) ||
      record.status !== "approved"
    ) {
      return false;
    }

    const startDate = getDateKey(record.startDate);
    const endDate = record.endDate
      ? getDateKey(record.endDate)
      : startDate;

    if (slotDate < startDate || slotDate > endDate) {
      return false;
    }

    // Weekly offs apply only to their configured weekdays.
    if (record.availabilityType === "weekly_off") {
      if (
        !Array.isArray(record.daysOfWeek) ||
        !record.daysOfWeek.includes(slotDay)
      ) {
        return false;
      }
    }

    // Full-day unavailability blocks the complete shift.
    if (record.isFullDay) {
      return true;
    }

    // Partial-day unavailability blocks only overlapping hours.
    if (!record.startTime || !record.endTime) {
      return false;
    }

    const unavailableInterval = getShiftInterval(
      slot.workDate,
      record.startTime,
      record.endTime,
      convertTimeToMinutes(record.endTime) <=
      convertTimeToMinutes(record.startTime)
    );

    return intervalsOverlap(slotInterval, unavailableInterval);
  });
};


// Check whether assigning this shift exceeds consecutive working days.
const hasConsecutiveWorkingDaysConflict = ({
  employee,
  slot,
  existingEntries
}) => {
  const workingDates = new Set();

  // 1. Collect existing working dates.
  for (const entry of existingEntries) {
    if (
      toId(entry.employeeId) !== toId(employee._id) ||
      entry.status === "cancelled"
    ) {
      continue;
    }

    workingDates.add(getDateKey(entry.workDate));
  }

  // 2. Add the proposed working date.
  const proposedDate = getDateKey(slot.workDate);

  workingDates.add(proposedDate);

  const currentDate = new Date(
    `${proposedDate}T00:00:00.000Z`
  );

  // 3. Count consecutive working days before the proposed date.
  let previousDays = 0;

  while (true) {
    currentDate.setUTCDate(currentDate.getUTCDate() - 1);

    const dateKey = currentDate.toISOString().slice(0, 10);

    if (!workingDates.has(dateKey)) {
      break;
    }

    previousDays++;
  }

  // 4. Count consecutive working days after the proposed date.
  currentDate.setTime(
    new Date(`${proposedDate}T00:00:00.000Z`).getTime()
  );

  let nextDays = 0;

  while (true) {
    currentDate.setUTCDate(currentDate.getUTCDate() + 1);

    const dateKey = currentDate.toISOString().slice(0, 10);

    if (!workingDates.has(dateKey)) {
      break;
    }

    nextDays++;
  }

  // 5. Include the proposed working date.
  const totalConsecutiveDays =
    previousDays + 1 + nextDays;

  if (totalConsecutiveDays > MAX_CONSECUTIVE_WORKING_DAYS) {
    return [
      `Employee cannot work more than ${MAX_CONSECUTIVE_WORKING_DAYS} consecutive days.`
    ];
  }

  return [];
};

// Get the Monday starting the UTC week of a date.
const getWeekStart = (date) => {
  const result = new Date(`${getDateKey(date)}T00:00:00.000Z`);
  const day = result.getUTCDay();

  const daysSinceMonday = (day + 6) % 7;

  result.setUTCDate(result.getUTCDate() - daysSinceMonday);

  return result;
};

// Check existing scheduled work for overlap, rest and capacity.
const getCapacityConflicts = ({
  employee,
  slot,
  existingEntries
}) => {
  const conflicts = [];

  const slotDate = getDateKey(slot.workDate);
  const slotWeekStart = getWeekStart(slot.workDate);

  const slotInterval = getShiftInterval(
    slot.workDate,
    slot.startTime,
    slot.endTime,
    slot.crossesMidnight ?? (slot.endTime < slot.startTime)
  );

  let dailyHours = 0;
  let weeklyHours = 0;

  for (const entry of existingEntries) {
    if (
      toId(entry.employeeId) !== toId(employee._id) ||
      entry.status === "cancelled"
    ) {
      continue;
    }

    const entryDate = getDateKey(entry.workDate);

    const entryInterval = getShiftInterval(
      entry.workDate,
      entry.startTime,
      entry.endTime,
      entry.crossesMidnight ?? (entry.endTime < entry.startTime)
    );

    // 1. Check whether the shifts overlap.
    if (intervalsOverlap(slotInterval, entryInterval)) {
      conflicts.push("Employee already has an overlapping shift.");
    } else {
      // 2. Calculate the rest period between the shifts.
      let restMilliseconds;

      if (entryInterval.end <= slotInterval.start) {
        // Existing shift happens before the proposed shift.
        restMilliseconds =
          slotInterval.start - entryInterval.end;
      } else {
        // Existing shift happens after the proposed shift.
        restMilliseconds =
          entryInterval.start - slotInterval.end;
      }

      // 3. Reject if rest is less than 11 hours.
      if (restMilliseconds < MINIMUM_REST_MILLISECONDS) {
        conflicts.push(
          `Employee must have at least ${MINIMUM_REST_HOURS} hours of rest between shifts.`
        );
      }
    }

    // 4. Calculate daily working hours.
    const entryHours = Number(entry.allocatedHours) || 0;

    if (entryDate === slotDate) {
      dailyHours += entryHours;
    }

    // 5. Calculate weekly working hours.
    if (
      getWeekStart(entry.workDate).getTime() ===
      slotWeekStart.getTime()
    ) {
      weeklyHours += entryHours;
    }
  }

  // Check daily working-hour limit.
  // 6. Check maximum consecutive working days.
  const consecutiveDaysConflicts =
    hasConsecutiveWorkingDaysConflict({
      employee,
      slot,
      existingEntries
    });

  conflicts.push(...consecutiveDaysConflicts);

  if (
    dailyHours + slot.allocatedHours >
    employee.maxDailyHours
  ) {
    conflicts.push("Employee daily working-hour limit would be exceeded.");
  }

  // Check weekly working-hour limit.
  if (
    weeklyHours + slot.allocatedHours >
    employee.maxWeeklyHours
  ) {
    conflicts.push("Employee weekly working-hour limit would be exceeded.");
  }

  return conflicts;
};

// Main eligibility checker.
export const checkEmployeeEligibility = ({
  employee,
  slot,
  assignments = [],
  availability = [],
  existingEntries = []
}) => {
  if (!employee || !slot) {
    throw new Error("Employee and staffing slot are required.");
  }

  if (!Array.isArray(assignments)) {
    throw new Error("Assignments must be an array.");
  }

  if (!Array.isArray(availability)) {
    throw new Error("Availability must be an array.");
  }

  if (!Array.isArray(existingEntries)) {
    throw new Error("Existing entries must be an array.");
  }

  const reasons = [];

  // 1. Employee must be active.
  if (employee.employmentStatus !== "active") {
    reasons.push("Employee is not active.");
  }

  // 2. Employee must have the required process capability.
  const hasCapability =
    Array.isArray(employee.processCapabilities) &&
    employee.processCapabilities.some((capability) => {
      const capabilityProcess =
        capability &&
          typeof capability === "object" &&
          "process" in capability
          ? capability.process
          : capability;

      return toId(capabilityProcess) === toId(slot.processId);
    });

  if (!hasCapability) {
    reasons.push("Employee does not have the required process capability.");
  }

  // 3. Employee must have a valid primary assignment.
  const hasAssignment = hasValidPrimaryAssignment({
    employee,
    slot,
    assignments
  });

  if (!hasAssignment) {
    reasons.push("No valid primary assignment exists for this brand and process.");
  }

  // 4. Employee must not have approved unavailability.
  const unavailable = hasAvailabilityConflict({
    employee,
    slot,
    availability
  });

  if (unavailable) {
    reasons.push("Employee has approved unavailability during this shift.");
  }

  // 5. Check overlap, minimum rest and working-hour limits.
  const capacityConflicts = getCapacityConflicts({
    employee,
    slot,
    existingEntries
  });

  reasons.push(...capacityConflicts);

  return {
    eligible: reasons.length === 0,
    employeeId: employee._id,
    slotNumber: slot.slotNumber,
    reasons
  };
};
