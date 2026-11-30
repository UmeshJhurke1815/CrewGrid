
import dotenv from "dotenv";
import path from "path";
import mongoose from "mongoose";
import { fileURLToPath } from "url";

import connectDB from "../config/db.js";

import {
  Employee,
  Pod
} from "../models/index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({
  path: path.resolve(__dirname, "../../.env")
});

const testRelationship = async () => {
  let employeeId = null;
  let podId = null;

  try {
    await connectDB(true);

    // 1. CREATE EMPLOYEE
    const employee = await Employee.create({
      employeeCode: `TEST-${Date.now()}`,
      fullName: "Relationship Test Employee",
      employmentStatus: "active"
    });

    employeeId = employee._id;

    console.log("✅ Test Employee created");

    // 2. CREATE POD
    const pod = await Pod.create({
      podName: "Relationship Test Pod",
      podCode: `TEST-POD-${Date.now()}`,
      podLeadId: employee._id
    });

    podId = pod._id;

    console.log("✅ Test Pod created");

    // 3. CONNECT EMPLOYEE TO POD
    employee.podId = pod._id;
    await employee.save();

    console.log("✅ Employee connected to Pod");

    // 4. POPULATE POD INFORMATION
    const result = await Employee.findById(employee._id)
      .populate("podId");

    console.log("\n========== POPULATED RESULT ==========");
    console.log("Employee:", result.fullName);
    console.log("Pod Name:", result.podId.podName);
    console.log("Pod Code:", result.podId.podCode);

    if (result.podId.podName !== "Relationship Test Pod") {
      throw new Error("Pod population returned unexpected data");
    }

    console.log("\n✅ EMPLOYEE-POD RELATIONSHIP TEST PASSED");

  } catch (error) {
    console.error("❌ RELATIONSHIP TEST FAILED:", error.message);
    process.exitCode = 1;

  } finally {
    // CLEANUP
    if (mongoose.connection.readyState === 1) {
      if (podId) {
        await Pod.deleteOne({ _id: podId });
      }

      if (employeeId) {
        await Employee.deleteOne({ _id: employeeId });
      }

      console.log("Temporary test records cleaned up.");

      await mongoose.disconnect();
      console.log("MongoDB connection closed.");
    }
  }
};

testRelationship();
