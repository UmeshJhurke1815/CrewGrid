
import mongoose from "mongoose";
import dotenv from "dotenv";

import {
  Pod,
  Employee
} from "../models/index.js";

import {
  createPod,
  getAllPods,
  getPodById,
  updatePod,
  deactivatePod
} from "../services/podService.js";

dotenv.config({ path: new URL("../../.env", import.meta.url) });

const runTest = async () => {
  const createdEmployeeIds = [];
  const createdPodIds = [];

  let passed = 0;
  let failed = 0;

  const testResult = (name, success, message = "") => {
    if (success) {
      passed++;
      console.log(`✅ PASSED: ${name}`);
    } else {
      failed++;
      console.log(`❌ FAILED: ${name} ${message}`);
    }
  };

  const expectError = async (name, callback, expectedMessage) => {
    try {
      await callback();
      testResult(name, false, "Expected an error but none was thrown.");
    } catch (error) {
      testResult(name, error.message === expectedMessage, error.message);
    }
  };

  try {
    console.log("\n========== POD SERVICE TESTS ==========\n");

        await mongoose.connect(process.env.MONGODB_TEST_URI);
    console.log("MongoDB Connected Successfully!");

    await Employee.init();
    await Pod.init();

    const uniqueId = Date.now();

    // Prepare three temporary employees
    const firstLead = await Employee.create({
      employeeCode: `PL1${uniqueId}`,
      fullName: "First Test Pod Lead"
    });

    createdEmployeeIds.push(firstLead._id);

    const secondLead = await Employee.create({
      employeeCode: `PL2${uniqueId}`,
      fullName: "Second Test Pod Lead"
    });

    createdEmployeeIds.push(secondLead._id);

    const inactiveLead = await Employee.create({
      employeeCode: `PL3${uniqueId}`,
      fullName: "Inactive Test Pod Lead",
      employmentStatus: "inactive"
    });

    createdEmployeeIds.push(inactiveLead._id);

    console.log("Temporary employees created.\n");

    // TEST 1: Create Pod successfully
    let createdPod = null;

    try {
      createdPod = await createPod({
        podName: "Service Test Pod",
        podCode: `POD${uniqueId}`,
        podLeadId: firstLead._id
      });

      createdPodIds.push(createdPod._id);

      const updatedLead = await Employee.findById(firstLead._id);

      testResult(
        "Pod created and Pod Lead assigned successfully",
        updatedLead.podId?.toString() === createdPod._id.toString()
      );
    } catch (error) {
      testResult("Pod created successfully", false, error.message);
    }

    // TEST 2: Reject duplicate Pod code
    await expectError(
      "Duplicate Pod code rejected",
      () =>
        createPod({
          podName: "Duplicate Test Pod",
          podCode: `POD${uniqueId}`,
          podLeadId: secondLead._id
        }),
      "Pod code already exists."
    );

    // TEST 3: Reject inactive Pod Lead
    await expectError(
      "Inactive Pod Lead rejected",
      () =>
        createPod({
          podName: "Inactive Lead Pod",
          podCode: `IPOD${uniqueId}`,
          podLeadId: inactiveLead._id
        }),
      "Pod Lead employee is inactive."
    );

    // TEST 4: Reject a Pod Lead already assigned to another Pod
    await expectError(
      "Already assigned Pod Lead rejected",
      () =>
        createPod({
          podName: "Another Test Pod",
          podCode: `APOD${uniqueId}`,
          podLeadId: firstLead._id
        }),
      "Pod Lead already belongs to another Pod."
    );

    if (createdPod) {

      // TEST 5: Get Pod by ID
      try {
        const foundPod = await getPodById(createdPod._id);

        testResult(
          "Get Pod by valid ID",
          foundPod._id.toString() === createdPod._id.toString()
        );
      } catch (error) {
        testResult("Get Pod by valid ID", false, error.message);
      }

      // TEST 6: Reject non-existent Pod ID
      await expectError(
        "Non-existent Pod ID rejected",
        () => getPodById(new mongoose.Types.ObjectId()),
        "Pod not found."
      );

      // TEST 7: Get all Pods
      try {
        const allPods = await getAllPods();

        const podFound = allPods.some(
          (item) => item._id.toString() === createdPod._id.toString()
        );

        testResult("Get all Pods", podFound);
      } catch (error) {
        testResult("Get all Pods", false, error.message);
      }

      // TEST 8: Update Pod details
      try {
        const updatedPod = await updatePod(createdPod._id, {
          description: "Updated test Pod description"
        });

        testResult(
          "Update Pod details",
          updatedPod.description === "Updated test Pod description"
        );
      } catch (error) {
        testResult("Update Pod details", false, error.message);
      }

      // TEST 9: Reassign Pod Lead
      try {
        const updatedPod = await updatePod(createdPod._id, {
          podLeadId: secondLead._id
        });

        const oldLead = await Employee.findById(firstLead._id);
        const newLead = await Employee.findById(secondLead._id);

        testResult(
          "Reassign Pod Lead successfully",
          updatedPod.podLeadId.toString() === secondLead._id.toString() &&
          oldLead.podId === null &&
          newLead.podId.toString() === createdPod._id.toString()
        );
      } catch (error) {
        testResult("Reassign Pod Lead", false, error.message);
      }

      // TEST 10: Deactivate Pod
      try {
        const deactivatedPod = await deactivatePod(createdPod._id);

        testResult(
          "Deactivate Pod",
          deactivatedPod.isActive === false
        );
      } catch (error) {
        testResult("Deactivate Pod", false, error.message);
      }
    }

  } catch (error) {
    console.error("\n⚠️ TEST ERROR:", error.message);

  } finally {
    console.log("\nCleaning temporary test records...");

    if (createdPodIds.length > 0) {
      await Pod.deleteMany({
        _id: { $in: createdPodIds }
      });
    }

    if (createdEmployeeIds.length > 0) {
      await Employee.deleteMany({
        _id: { $in: createdEmployeeIds }
      });
    }

    console.log("Temporary records cleaned up.");

    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }

    console.log("MongoDB connection closed.");

    console.log("\n========== TEST SUMMARY ==========");
    console.log(`Passed: ${passed}`);
    console.log(`Failed: ${failed}`);
    console.log(`Total: ${passed + failed}`);
    console.log("==================================\n");
  }
};

runTest();
