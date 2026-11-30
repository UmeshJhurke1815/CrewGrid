
import {
  Employee,
  User,
  Pod,
  Process
} from "../models/index.js";

// Create a new employee
export const createEmployee = async (employeeData) => {

  // Step 1: Check duplicate employee code
  const existingEmployee = await Employee.findOne({
    employeeCode: employeeData.employeeCode
  });

  if (existingEmployee) {
    throw new Error("Employee code already exists.");
  }

  // Step 2: Validate optional User account
  if (employeeData.userId) {

    const existingUser = await User.findById(employeeData.userId);

    if (!existingUser) {
      throw new Error("User account does not exist.");
    }

    if (!existingUser.isActive) {
      throw new Error("User account is inactive.");
    }

    // Ensure one User is not linked to another Employee
    const linkedEmployee = await Employee.findOne({
      userId: employeeData.userId
    });

    if (linkedEmployee) {
      throw new Error("This User account is already linked to an Employee.");
    }
  }

  // Step 3: Validate optional Pod
  if (employeeData.podId) {

    const existingPod = await Pod.findById(employeeData.podId);

    if (!existingPod) {
      throw new Error("Pod does not exist.");
    }

    if (!existingPod.isActive) {
      throw new Error("Pod is inactive.");
    }
  }

  // Step 4: Validate Process capabilities
  if (employeeData.processCapabilities?.length > 0) {

    const processIds = employeeData.processCapabilities.map(
      (capability) => capability.process
    );

    // Check for duplicate Process IDs
    const uniqueProcessIds = new Set(
      processIds.map((id) => id.toString())
    );

    if (uniqueProcessIds.size !== processIds.length) {
      throw new Error("Duplicate process capabilities are not allowed.");
    }

    const existingProcesses = await Process.find({
      _id: { $in: processIds },
      isActive: true
    });

    if (existingProcesses.length !== uniqueProcessIds.size) {
      throw new Error(
        "One or more processes do not exist or are inactive."
      );
    }
  }

  // Step 5: Create Employee
  const employee = await Employee.create(employeeData);

  // Step 6: Return created Employee
  return employee;
};

const validateRelationships = async (employeeData, existingEmployee = null) => {
  const userId = employeeData.userId === undefined ? existingEmployee?.userId : employeeData.userId;
  const podId = employeeData.podId === undefined ? existingEmployee?.podId : employeeData.podId;
  const capabilities = employeeData.processCapabilities === undefined ? existingEmployee?.processCapabilities : employeeData.processCapabilities;

  if (userId) {
    const user = await User.findById(userId);
    if (!user) throw new Error("User account does not exist.");
    if (!user.isActive) throw new Error("User account is inactive.");
    const linkedEmployee = await Employee.findOne({ userId, _id: { $ne: existingEmployee?._id } });
    if (linkedEmployee) throw new Error("This User account is already linked to an Employee.");
  }
  if (podId) {
    const pod = await Pod.findById(podId);
    if (!pod) throw new Error("Pod does not exist.");
    if (!pod.isActive) throw new Error("Pod is inactive.");
  }
  if (capabilities?.length) {
    const ids = capabilities.map((capability) => capability.process);
    if (new Set(ids.map(String)).size !== ids.length) throw new Error("Duplicate process capabilities are not allowed.");
    const processes = await Process.find({ _id: { $in: ids }, isActive: true });
    if (processes.length !== ids.length) throw new Error("One or more processes do not exist or are inactive.");
  }
};

export const getAllEmployees = async () => Employee.find()
  .populate("userId", "name email role isActive")
  .populate("podId", "podName podCode")
  .populate("processCapabilities.process", "processName processCode")
  .sort({ employeeCode: 1 });

export const getEmployeeById = async (employeeId) => {
  const employee = await Employee.findById(employeeId)
    .populate("userId", "name email role isActive")
    .populate("podId", "podName podCode")
    .populate("processCapabilities.process", "processName processCode");
  if (!employee) throw new Error("Employee not found.");
  return employee;
};

export const updateEmployee = async (employeeId, updateData) => {
  const employee = await Employee.findById(employeeId);
  if (!employee) throw new Error("Employee not found.");
  if (updateData.employeeCode && updateData.employeeCode !== employee.employeeCode) {
    const duplicate = await Employee.findOne({ employeeCode: updateData.employeeCode, _id: { $ne: employee._id } });
    if (duplicate) throw new Error("Employee code already exists.");
  }
  await validateRelationships(updateData, employee);
  Object.assign(employee, updateData);
  await employee.save();
  return getEmployeeById(employee._id);
};

export const deactivateEmployee = async (employeeId) => {
  const employee = await Employee.findById(employeeId);
  if (!employee) throw new Error("Employee not found.");
  employee.employmentStatus = "inactive";
  await employee.save();
  return employee;
};
