
import mongoose from "mongoose";
import dotenv from "dotenv";
import { Employee } from "../models/index.js";

dotenv.config({ path: new URL("../../.env", import.meta.url) });

const runTest = async () => {
  let firstEmployeeId = null;
  let secondEmployeeId = null;

  const testCode = `TEST${Date.now()}`;

  try {
    console.log("\n========== EMPLOYEE UNIQUE INDEX TEST ==========\n");

    await mongoose.connect(process.env.MONGODB_TEST_URI);
    console.log("MongoDB Connected Successfully!");

    await Employee.init();
    console.log("Employee indexes are ready.");

    // Create first employee
    const firstEmployee = await Employee.create({
      employeeCode: testCode,
      fullName: "First Test Employee"
    });

    firstEmployeeId = firstEmployee._id;

    console.log("✅ First employee created successfully.");

    // Try creating another employee with the same code
    try {
      const secondEmployee = await Employee.create({
        employeeCode: testCode,
        fullName: "Second Test Employee"
      });

      secondEmployeeId = secondEmployee._id;

      console.log("❌ FAILED: Duplicate employee code was accepted.");
    } catch (error) {
      if (error.code === 11000) {
        console.log("✅ PASSED: MongoDB rejected the duplicate employee code.");
      } else {
        throw error;
      }
    }

  } catch (error) {
    console.error("⚠️ TEST ERROR:", error.message);

  } finally {
    if (firstEmployeeId || secondEmployeeId) {
      await Employee.deleteMany({
        _id: {
          $in: [firstEmployeeId, secondEmployeeId].filter(Boolean)
        }
      });

      console.log("Temporary test records cleaned up.");
    }

    await mongoose.disconnect();
    console.log("MongoDB connection closed.");

    console.log("\n========== TEST COMPLETED ==========\n");
  }
};

runTest();
