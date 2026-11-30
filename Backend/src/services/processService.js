
import { Process } from "../models/index.js";

// Create a new Process
export const createProcess = async (processData) => {

  // Step 1: Check duplicate Process code
  const existingProcess = await Process.findOne({
    processCode: processData.processCode
  });

  if (existingProcess) {
    throw new Error("Process code already exists.");
  }

  // Step 2: Create Process
  const createdProcess = await Process.create(processData);

  // Step 3: Return created Process
  return createdProcess;
};


// Get all Processes
export const getAllProcesses = async () => {

  return await Process.find()
    .sort({ createdAt: -1 });
};


// Get Process by ID
export const getProcessById = async (processId) => {

  const createdProcess = await Process.findById(processId);

  if (!createdProcess) {
    throw new Error("Process not found.");
  }

  return createdProcess;
};


// Update Process
export const updateProcess = async (processId, updateData) => {

  // Step 1: Find Process
  const createdProcess = await Process.findById(processId);

  if (!createdProcess) {
    throw new Error("Process not found.");
  }

  // Step 2: Check duplicate Process code if changed
  if (updateData.processCode) {

    const existingProcess = await Process.findOne({
      processCode: updateData.processCode,
      _id: { $ne: processId }
    });

    if (existingProcess) {
      throw new Error("Process code already exists.");
    }
  }

  // Step 3: Apply updated values
  Object.assign(createdProcess, updateData);

  // Step 4: Save updated Process
  await createdProcess.save();

  return createdProcess;
};


// Deactivate Process
export const deactivateProcess = async (processId) => {

  const createdProcess = await Process.findById(processId);

  if (!createdProcess) {
    throw new Error("Process not found.");
  }

  createdProcess.isActive = false;

  await createdProcess.save();

  return createdProcess;
};
