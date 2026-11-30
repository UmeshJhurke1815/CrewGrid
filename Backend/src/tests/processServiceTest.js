
import mongoose from "mongoose";
import dotenv from "dotenv";

dotenv.config({ path: new URL("../../.env", import.meta.url) });

import { Process } from "../models/index.js";

import {
  createProcess,
  getAllProcesses,
  getProcessById,
  updateProcess,
  deactivateProcess
} from "../services/processService.js";

const runTests = async () => {
  let passed = 0;
  let failed = 0;

  const testProcessIds = [];
  const uniqueCode = `TEST${Date.now()}`;

  const test = async (description, callback) => {
    try {
      await callback();
      passed++;
      console.log(`✅ PASSED: ${description}`);
    } catch (error) {
      failed++;
      console.log(`❌ FAILED: ${description}`);
      console.log("Reason:", error.message);
    }
  };

  try {
        await mongoose.connect(process.env.MONGODB_TEST_URI);
    console.log("MongoDB Connected Successfully!");

    await Process.init();

    console.log("\n========== PROCESS SERVICE TESTS ==========\n");

    // Create two temporary Processes
    const firstProcess = await createProcess({
      processName: "Test Customer Support",
      processCode: `${uniqueCode}A`,
      description: "First test process"
    });

    testProcessIds.push(firstProcess._id);

    const secondProcess = await Process.create({
      processName: "Test Order Management",
      processCode: `${uniqueCode}B`,
      description: "Second test process"
    });

    testProcessIds.push(secondProcess._id);

    console.log("Temporary test Processes created.\n");

    // Test 1: Create Process
    await test("Process created successfully", async () => {
      if (!firstProcess._id) {
        throw new Error("Process was not created.");
      }

      if (firstProcess.processName !== "Test Customer Support") {
        throw new Error("Process name does not match.");
      }
    });

    // Test 2: Duplicate Process code
    await test("Duplicate Process code rejected", async () => {
      try {
        await createProcess({
          processName: "Duplicate Process",
          processCode: `${uniqueCode}A`
        });

        throw new Error("Duplicate Process code was accepted.");
      } catch (error) {
        if (error.message !== "Process code already exists.") {
          throw error;
        }
      }
    });

    // Test 3: Get Process by ID
    await test("Process retrieved successfully by ID", async () => {
      const result = await getProcessById(firstProcess._id);

      if (result._id.toString() !== firstProcess._id.toString()) {
        throw new Error("Incorrect Process returned.");
      }
    });

    // Test 4: Non-existent Process
    await test("Non-existent Process rejected", async () => {
      try {
        await getProcessById(new mongoose.Types.ObjectId());

        throw new Error("Non-existent Process was accepted.");
      } catch (error) {
        if (error.message !== "Process not found.") {
          throw error;
        }
      }
    });

    // Test 5: Get all Processes
    await test("All Processes retrieved successfully", async () => {
      const processes = await getAllProcesses();

      const found = processes.some(
        (item) => item._id.toString() === firstProcess._id.toString()
      );

      if (!found) {
        throw new Error("Test Process was not found.");
      }
    });

    // Test 6: Update Process details
    await test("Process details updated successfully", async () => {
      const updatedProcess = await updateProcess(firstProcess._id, {
        processName: "Updated Customer Support",
        description: "Updated test description"
      });

      if (updatedProcess.processName !== "Updated Customer Support") {
        throw new Error("Process name was not updated.");
      }
    });

    // Test 7: Duplicate Process code during update
    await test("Duplicate Process code rejected during update", async () => {
      try {
        await updateProcess(firstProcess._id, {
          processCode: secondProcess.processCode
        });

        throw new Error("Duplicate Process code was accepted.");
      } catch (error) {
        if (error.message !== "Process code already exists.") {
          throw error;
        }
      }
    });

    // Test 8: Deactivate Process
    await test("Process deactivated successfully", async () => {
      const deactivatedProcess = await deactivateProcess(firstProcess._id);

      if (deactivatedProcess.isActive !== false) {
        throw new Error("Process was not deactivated.");
      }
    });

    // Test 9: Update non-existent Process
    await test("Updating non-existent Process rejected", async () => {
      try {
        await updateProcess(new mongoose.Types.ObjectId(), {
          processName: "Unknown Process"
        });

        throw new Error("Non-existent Process was updated.");
      } catch (error) {
        if (error.message !== "Process not found.") {
          throw error;
        }
      }
    });

    // Test 10: Deactivate non-existent Process
    await test("Deactivating non-existent Process rejected", async () => {
      try {
        await deactivateProcess(new mongoose.Types.ObjectId());

        throw new Error("Non-existent Process was deactivated.");
      } catch (error) {
        if (error.message !== "Process not found.") {
          throw error;
        }
      }
    });

  } catch (error) {
    console.error("\nTest setup error:", error.message);

  } finally {
    console.log("\nCleaning temporary test records...");

    if (testProcessIds.length > 0) {
      await Process.deleteMany({
        _id: { $in: testProcessIds }
      });
    }

    console.log("Temporary test records cleaned up.");

    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
      console.log("MongoDB connection closed.");
    }

    console.log("\n========== TEST SUMMARY ==========");
    console.log(`Passed: ${passed}`);
    console.log(`Failed: ${failed}`);
    console.log(`Total: ${passed + failed}`);
    console.log("==================================");
  }
};

runTests();
