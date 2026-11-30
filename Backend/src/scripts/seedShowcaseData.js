import 'dotenv/config';
import mongoose from 'mongoose';
import { hashPassword } from '../services/authService.js';
import { Assignment, AuditLog, Availability, Brand, Employee, OperatingRule, Pod, Process, PublicHoliday, Roster, RosterChangePlan, RosterChangeRequest, RosterConflict, RosterEntry, User } from '../models/index.js';

const uri = process.env.MONGODB_URI;
const password = process.env.SHOWCASE_PASSWORD || 'Showcase!2027';
if (!uri) throw new Error('MONGODB_URI is required.');
if (process.env.NODE_ENV === 'production' && process.env.ALLOW_SHOWCASE_SEED !== 'true') throw new Error('Set ALLOW_SHOWCASE_SEED=true to intentionally create showcase data in production.');

const upsert = (Model, filter, update) => Model.findOneAndUpdate(filter, { $set: update }, { returnDocument: 'after', upsert: true, runValidators: true, setDefaultsOnInsert: true });
// OperatingRule has cross-field schema validation that needs a full document
// context, so Mongoose update validators cannot safely validate it.
const upsertOperatingRule = async (filter, update) => {
  const existing = await OperatingRule.findOne(filter);
  if (existing) {
    Object.assign(existing, update);
    return existing.save();
  }
  return OperatingRule.create(update);
};
// Availability also validates fields against other document fields (full-day
// requests do not require times), which needs document validation context.
const upsertAvailability = async (filter, update) => {
  const existing = await Availability.findOne(filter);
  if (existing) {
    Object.assign(existing, update);
    return existing.save();
  }
  return Availability.create(update);
};
const date = (day) => new Date(`${day}T00:00:00.000Z`);
const shift = [{ shiftName: 'Day', startTime: '09:00', endTime: '18:00', crossesMidnight: false }];
const weekdayRequirements = [1, 2, 3, 4, 5].map((dayOfWeek) => ({ dayOfWeek, shiftName: 'Day', minimumEmployees: 1 }));

async function main() {
  await mongoose.connect(uri);
  const passwordHash = await hashPassword(password);
  const admin = await upsert(User, { email: 'showcase.admin@srms.demo' }, { name: 'Demo Admin', email: 'showcase.admin@srms.demo', passwordHash, role: 'admin', isActive: true });
  const leadUser = await upsert(User, { email: 'showcase.lead@srms.demo' }, { name: 'Priya Pod Lead', email: 'showcase.lead@srms.demo', passwordHash, role: 'pod_lead', isActive: true });
  const primaryUser = await upsert(User, { email: 'showcase.employee@srms.demo' }, { name: 'Aman Primary', email: 'showcase.employee@srms.demo', passwordHash, role: 'employee', isActive: true });
  const backupUser = await upsert(User, { email: 'showcase.backup@srms.demo' }, { name: 'Neha Backup', email: 'showcase.backup@srms.demo', passwordHash, role: 'employee', isActive: true });
  const cs = await upsert(Process, { processCode: 'SHOW-CS' }, { processName: 'Showcase Customer Support', processCode: 'SHOW-CS', description: 'Demo Customer Support process', isActive: true });
  const coverageProcess = await upsert(Process, { processCode: 'SHOW-GAP' }, { processName: 'Showcase Coverage Gap', processCode: 'SHOW-GAP', description: 'Conflict demonstration process', isActive: true });
  const lead = await upsert(Employee, { employeeCode: 'SHOW-LEAD' }, { employeeCode: 'SHOW-LEAD', fullName: 'Priya Pod Lead', userId: leadUser._id, processCapabilities: [{ process: cs._id, proficiency: 'advanced' }], maxDailyHours: 8, maxWeeklyHours: 40, employmentStatus: 'active', timezone: 'Asia/Kolkata', joiningDate: date('2025-01-01') });
  const pod = await upsert(Pod, { podCode: 'SHOW-POD' }, { podName: 'Showcase Operations Pod', podCode: 'SHOW-POD', podLeadId: lead._id, description: 'Dedicated assessment demonstration pod', isActive: true });
  const primary = await upsert(Employee, { employeeCode: 'SHOW-EMP-1' }, { employeeCode: 'SHOW-EMP-1', fullName: 'Aman Primary', userId: primaryUser._id, podId: pod._id, processCapabilities: [{ process: cs._id, proficiency: 'advanced' }, { process: coverageProcess._id, proficiency: 'intermediate' }], maxDailyHours: 8, maxWeeklyHours: 40, employmentStatus: 'active', timezone: 'Asia/Kolkata', joiningDate: date('2025-01-01') });
  const backup = await upsert(Employee, { employeeCode: 'SHOW-EMP-2' }, { employeeCode: 'SHOW-EMP-2', fullName: 'Neha Backup', userId: backupUser._id, podId: pod._id, processCapabilities: [{ process: cs._id, proficiency: 'advanced' }], maxDailyHours: 8, maxWeeklyHours: 40, employmentStatus: 'active', timezone: 'Asia/Kolkata', joiningDate: date('2025-01-01') });
  const brand = await upsert(Brand, { brandCode: 'SHOW-OK' }, { brandName: 'Showcase Reliable Brand', brandCode: 'SHOW-OK', country: 'IN', region: null, timezone: 'Asia/Kolkata', description: 'Successful allocation and replacement scenario', isActive: true });
  const gapBrand = await upsert(Brand, { brandCode: 'SHOW-GAP' }, { brandName: 'Showcase Coverage Gap Brand', brandCode: 'SHOW-GAP', country: 'IN', region: null, timezone: 'Asia/Kolkata', description: 'Intentional insufficient staffing scenario', isActive: true });
  const primaryAssignment = await upsert(Assignment, { employeeId: primary._id, brandId: brand._id, processId: cs._id }, { employeeId: primary._id, brandId: brand._id, processId: cs._id, allocationPercentage: 100, assignmentType: 'primary', effectiveFrom: date('2026-01-01'), effectiveUntil: null, isActive: true });
  const backupAssignment = await upsert(Assignment, { employeeId: backup._id, brandId: brand._id, processId: cs._id }, { employeeId: backup._id, brandId: brand._id, processId: cs._id, allocationPercentage: 100, assignmentType: 'primary', effectiveFrom: date('2026-01-01'), effectiveUntil: null, isActive: true });
  await upsert(Assignment, { employeeId: primary._id, brandId: gapBrand._id, processId: coverageProcess._id }, { employeeId: primary._id, brandId: gapBrand._id, processId: coverageProcess._id, allocationPercentage: 100, assignmentType: 'primary', effectiveFrom: date('2026-01-01'), effectiveUntil: null, isActive: true });
  await upsertOperatingRule({ brandId: brand._id, processId: cs._id }, { brandId: brand._id, processId: cs._id, operatingDays: [1, 2, 3, 4, 5], operatesOnPublicHolidays: false, shifts: shift, staffingRequirements: weekdayRequirements, isActive: true });
  await upsertOperatingRule({ brandId: gapBrand._id, processId: coverageProcess._id }, { brandId: gapBrand._id, processId: coverageProcess._id, operatingDays: [1, 2, 3, 4, 5], operatesOnPublicHolidays: false, shifts: shift, staffingRequirements: [1, 2, 3, 4, 5].map((dayOfWeek) => ({ dayOfWeek, shiftName: 'Day', minimumEmployees: 2 })), isActive: true });
  await upsert(PublicHoliday, { holidayDate: date('2027-01-26'), country: 'IN', region: null }, { holidayName: 'Republic Day Showcase', holidayDate: date('2027-01-26'), country: 'IN', region: null, isActive: true });
  const roster = await upsert(Roster, { rosterName: 'SHOWCASE January 2027 Roster' }, { rosterName: 'SHOWCASE January 2027 Roster', month: 1, year: 2027, periodStart: date('2027-01-01'), periodEnd: date('2027-01-31'), status: 'draft', version: 99, revision: 1, generatedBy: admin._id });
  const primaryEntry = await upsert(RosterEntry, { rosterId: roster._id, employeeId: primary._id, workDate: date('2027-01-12'), brandId: brand._id, processId: cs._id }, { rosterId: roster._id, employeeId: primary._id, brandId: brand._id, processId: cs._id, assignmentId: primaryAssignment._id, workDate: date('2027-01-12'), shiftName: 'Day', startTime: '09:00', endTime: '18:00', crossesMidnight: false, allocatedHours: 8, allocationType: 'primary', source: 'auto_generated', status: 'scheduled', notes: 'Showcase scheduled shift affected by pending leave.' });
  await upsert(RosterEntry, { rosterId: roster._id, employeeId: backup._id, workDate: date('2027-01-13'), brandId: brand._id, processId: cs._id }, { rosterId: roster._id, employeeId: backup._id, brandId: brand._id, processId: cs._id, assignmentId: backupAssignment._id, workDate: date('2027-01-13'), shiftName: 'Day', startTime: '09:00', endTime: '18:00', crossesMidnight: false, allocatedHours: 8, allocationType: 'primary', source: 'auto_generated', status: 'scheduled', notes: 'Showcase backup employee schedule.' });
  const pendingAvailability = await upsertAvailability({ employeeId: primary._id, reason: 'SHOWCASE: medical leave awaiting approval' }, { employeeId: primary._id, availabilityType: 'leave', startDate: date('2027-01-12'), endDate: date('2027-01-12'), isFullDay: true, startTime: null, endTime: null, status: 'pending', reason: 'SHOWCASE: medical leave awaiting approval', approvedBy: null });
  const approvedAvailability = await upsertAvailability({ employeeId: primary._id, reason: 'SHOWCASE: approved leave with a generated replacement plan' }, { employeeId: primary._id, availabilityType: 'leave', startDate: date('2027-01-20'), endDate: date('2027-01-20'), isFullDay: true, startTime: null, endTime: null, status: 'approved', reason: 'SHOWCASE: approved leave with a generated replacement plan', approvedBy: admin._id });
  const request = await upsert(RosterChangeRequest, { sourceAvailabilityId: approvedAvailability._id, rosterId: roster._id }, { rosterId: roster._id, changeType: 'availability_approved', sourceAvailabilityId: approvedAvailability._id, affectedEntryIds: [primaryEntry._id], affectedEmployeeIds: [primary._id], triggeredBy: admin._id, triggerSource: 'system', reason: 'SHOWCASE: approved leave requires replacement coverage.', status: 'plans_generated', processedAt: new Date(), metadata: { processingSummary: { plansGenerated: 1, validPlans: 1, invalidPlans: 0 } } });
  await upsert(RosterChangePlan, { planName: 'SHOWCASE Replacement Plan 1' }, { changeRequestId: request._id, rosterId: roster._id, planName: 'SHOWCASE Replacement Plan 1', description: 'Replaces the affected Customer Support shift with the eligible backup employee.', changes: [{ action: 'replace', rosterEntryId: primaryEntry._id, newAllocation: { employeeId: backup._id, brandId: brand._id, processId: cs._id, assignmentId: backupAssignment._id, workDate: date('2027-01-12'), shiftName: 'Day', startTime: '09:00', endTime: '18:00', crossesMidnight: false, allocatedHours: 8, allocationType: 'replacement' }, reason: 'Lowest eligible workload candidate.' }], conflicts: [], unfilledSlots: [], score: 95, rank: 1, isRecommended: true, rosterVersionAtGeneration: roster.version, rosterRevisionAtGeneration: roster.revision, status: 'recommended' });
  await upsert(RosterConflict, { rosterId: roster._id, description: 'SHOWCASE: two employees are required but only one eligible primary assignment exists.' }, { rosterId: roster._id, conflictType: 'insufficient_staffing', severity: 'high', constraintType: 'hard', employeeId: primary._id, brandId: gapBrand._id, processId: coverageProcess._id, rosterEntryIds: [], conflictDate: date('2027-01-11'), description: 'SHOWCASE: two employees are required but only one eligible primary assignment exists.', suggestedResolution: 'Assign another eligible Customer Support employee or reduce the minimum coverage requirement.', status: 'open' });
  await upsert(AuditLog, { entityType: 'Roster', description: 'SHOWCASE: roster prepared for assessment walkthrough.' }, { performedBy: admin._id, action: 'roster_generated', entityType: 'Roster', entityId: roster._id, oldValues: null, newValues: { rosterName: roster.rosterName }, description: 'SHOWCASE: roster prepared for assessment walkthrough.' });
  console.log(`Showcase data ready. Password for every showcase account: ${password}`);
  console.log('Admin: showcase.admin@srms.demo | Pod Lead: showcase.lead@srms.demo | Employee: showcase.employee@srms.demo | Backup: showcase.backup@srms.demo');
  console.log(`Pending approval ID: ${pendingAvailability._id}`);
}
main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => mongoose.disconnect());
