
import {
  createProcess,
  getAllProcesses,
  getProcessById,
  updateProcess,
  deactivateProcess
} from "../services/processService.js";

import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";

// Convert known Process service errors into HTTP errors.
const handleProcessError = (error) => {
  if (error.message === "Process not found.") {
    throw new ApiError(404, error.message, {
      code: "PROCESS_NOT_FOUND"
    });
  }

  if (error.message === "Process code already exists.") {
    throw new ApiError(409, error.message, {
      code: "DUPLICATE_PROCESS_CODE"
    });
  }

  throw error;
};

// CREATE PROCESS
export const createProcessController = asyncHandler(
  async (req, res) => {
    try {
      const process = await createProcess(req.body);

      return res.status(201).json({
        success: true,
        message: "Process created successfully.",
        data: process
      });
    } catch (error) {
      handleProcessError(error);
    }
  }
);

// GET ALL PROCESSES
export const getAllProcessesController = asyncHandler(
  async (req, res) => {
    const processes = await getAllProcesses();

    return res.status(200).json({
      success: true,
      count: processes.length,
      data: processes
    });
  }
);

// GET PROCESS BY ID
export const getProcessByIdController = asyncHandler(
  async (req, res) => {
    try {
      const process = await getProcessById(req.params.processId);

      return res.status(200).json({
        success: true,
        data: process
      });
    } catch (error) {
      handleProcessError(error);
    }
  }
);

// UPDATE PROCESS
export const updateProcessController = asyncHandler(
  async (req, res) => {
    try {
      const process = await updateProcess(
        req.params.processId,
        req.body
      );

      return res.status(200).json({
        success: true,
        message: "Process updated successfully.",
        data: process
      });
    } catch (error) {
      handleProcessError(error);
    }
  }
);

// DEACTIVATE PROCESS
export const deactivateProcessController = asyncHandler(
  async (req, res) => {
    try {
      const process = await deactivateProcess(req.params.processId);

      return res.status(200).json({
        success: true,
        message: "Process deactivated successfully.",
        data: process
      });
    } catch (error) {
      handleProcessError(error);
    }
  }
);
