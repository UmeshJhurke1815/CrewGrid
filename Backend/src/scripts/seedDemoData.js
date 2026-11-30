import 'dotenv/config';
import mongoose from 'mongoose';
import { hashPassword } from '../services/authService.js';
import { Assignment, Brand, Employee, OperatingRule, Pod, Process, PublicHoliday, User } from '../models/index.js';

const databaseUri = process.env.MONGODB_URI;
const demoPassword = process.env.DEMO_PASSWORD || 'DemoPass!2026';

if (!databaseUri) throw new Error('MONGODB_URI is required to seed demo data.');
if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DEMO_SEED !== 'true') {
  throw new Error('Refusing to seed production. Set ALLOW_DEMO_SEED=true only for an intentional demo deployment.');
}

const upsert = async (Model, filter, values) => Model.findOneAndUpdate(filter, { $set: values }, { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true });
const dayShift = [{ shiftName: 'Day', startTime: '09:00', endTime: '18:00', crossesMidnight: false }];
const weekdays = [1, 2, 3, 4, 5];

const main = async () => {
  await mongoose.connect(databaseUri);
  const passwordHash = await hashPassword(demoPassword);
  const admin = await upsert(User, { email: 'admin@smartroster.demo' }, { name: 'Aarav Operations', email: 'admin@smartroster.demo', passwordHash, role: 'admin', isActive: true });
  const processDefinitions = [['Customer Support', 'CS'], ['Abandoned Cart', 'ACC'], ['Non-Delivery Reports', 'NDR'], ['Retention', 'RET']];
  const processes = new Map();
  for (const [processName, processCode] of processDefinitions) processes.set(processCode, await upsert(Process, { processCode }, { processName, processCode, description: `${processName} operations`, isActive: true }));
  const employeeNames = ['Aditi Shah', 'Rohan Mehta', 'Kavya Nair', 'Arjun Rao', 'Neha Iyer', 'Vikram Singh', 'Ishita Bose', 'Karan Malhotra', 'Pooja Verma', 'Aditya Kapoor', 'Sneha Pillai', 'Rahul Jain', 'Meera Das', 'Siddharth Roy', 'Ananya Gupta', 'Dev Patel', 'Riya Sen', 'Manish Kumar', 'Tanya Khanna', 'Nikhil Joshi', 'Shreya Menon', 'Aman Sethi', 'Priya Kulkarni', 'Varun Bhat', 'Naina Arora', 'Harsh Vora', 'Sonal Reddy', 'Akash Chawla', 'Divya Sood', 'Yash Malviya'];
  const employees = [];
  for (const [index, fullName] of employeeNames.entries()) {
    const email = `employee${String(index + 1).padStart(2, '0')}@smartroster.demo`;
    const user = await upsert(User, { email }, { name: fullName, email, passwordHash, role: index < 3 ? 'pod_lead' : 'employee', isActive: true });
    const employee = await upsert(Employee, { employeeCode: `EMP${String(index + 1).padStart(3, '0')}` }, { employeeCode: `EMP${String(index + 1).padStart(3, '0')}`, fullName, userId: user._id, processCapabilities: processDefinitions.map(([, code]) => ({ process: processes.get(code)._id, proficiency: index % 3 === 0 ? 'advanced' : 'intermediate' })), maxDailyHours: 8, maxWeeklyHours: 40, employmentStatus: 'active', timezone: 'Asia/Kolkata', joiningDate: new Date('2025-01-01') });
    employees.push(employee);
  }
  const pods = [];
  for (const [index, podName] of ['North Pod', 'Central Pod', 'South Pod'].entries()) {
    pods.push(await upsert(Pod, { podCode: `POD-${index + 1}` }, { podName, podCode: `POD-${index + 1}`, podLeadId: employees[index]._id, description: 'Demo operations pod', isActive: true }));
  }
  for (const [index, employee] of employees.entries()) await Employee.findByIdAndUpdate(employee._id, { podId: pods[Math.floor(index / 10)]._id });
  const brandDefinitions = [['Aurora Beauty', 'AUR'], ['Banyan Home', 'BAN'], ['Citrine Foods', 'CIT'], ['Dune Fashion', 'DUN'], ['Ember Wellness', 'EMB'], ['Fable Pets', 'FAB'], ['Grove Living', 'GRO'], ['Harbor Goods', 'HAR'], ['Indigo Commerce', 'IND'], ['Juniper Care', 'JUN']];
  const brands = [];
  for (const [brandName, brandCode] of brandDefinitions) brands.push(await upsert(Brand, { brandCode }, { brandName, brandCode, country: 'IN', region: 'National', timezone: 'Asia/Kolkata', description: 'Demo client brand', isActive: true }));
  const assignments = [];
  // Eight single-resource brands and two deliberately multi-resource brands.
  for (let index = 0; index < 8; index += 1) assignments.push([employees[index], brands[index], processes.get(processDefinitions[index % processDefinitions.length][1])]);
  assignments.push([employees[8], brands[8], processes.get('CS')], [employees[9], brands[8], processes.get('ACC')], [employees[10], brands[8], processes.get('NDR')], [employees[11], brands[9], processes.get('CS')], [employees[12], brands[9], processes.get('CS')], [employees[13], brands[9], processes.get('RET')]);
  for (const [employee, brand, process] of assignments) {
    await upsert(Assignment, { employeeId: employee._id, brandId: brand._id, processId: process._id, effectiveFrom: new Date('2025-01-01') }, { employeeId: employee._id, brandId: brand._id, processId: process._id, allocationPercentage: 100, assignmentType: 'primary', effectiveFrom: new Date('2025-01-01'), effectiveUntil: null, isActive: true });
    await upsert(OperatingRule, { brandId: brand._id, processId: process._id }, { brandId: brand._id, processId: process._id, operatingDays: weekdays, operatesOnPublicHolidays: false, shifts: dayShift, staffingRequirements: weekdays.map((dayOfWeek) => ({ dayOfWeek, shiftName: 'Day', minimumEmployees: 1 })), isActive: true });
  }
  await upsert(PublicHoliday, { holidayDate: new Date('2026-01-26'), country: 'IN', region: null }, { holidayName: 'Republic Day', holidayDate: new Date('2026-01-26'), country: 'IN', region: null, isActive: true });
  await upsert(PublicHoliday, { holidayDate: new Date('2026-08-15'), country: 'IN', region: null }, { holidayName: 'Independence Day', holidayDate: new Date('2026-08-15'), country: 'IN', region: null, isActive: true });
  console.log(`Demo seed complete. Admin login: ${admin.email} / ${demoPassword}`);
};

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(async () => mongoose.disconnect());
