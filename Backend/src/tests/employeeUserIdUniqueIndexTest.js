
import mongoose from "mongoose";
import dotenv from "dotenv";
import { Employee, User } from "../models/index.js";

dotenv.config({ path: new URL("../../.env", import.meta.url) });

const runTest = async () => {
  let testUserId = null;
  const createdEmployeeIds = [];

  const uniqueCode = `TEST${Date.now()}`;

  try {
    console.log("\n========== EMPLOYEE USER ID INDEX TEST ==========\n");

    await mongoose.connect(process.env.MONGODB_TEST_URI);
    console.log("MongoDB Connected Successfully!");

    await Employee.init();
    await User.init();

    console.log("Employee and User indexes are ready.");

    // STEP 1: Create a User account
    const user = await User.create({
      name: "Index Test User",
      email: `index_test_${Date.now()}@example.com`,
      passwordHash: "test_hash_123",
      role: "employee"
    });

    testUserId = user._id;

    console.log("✅ Test user account created.");

    // STEP 2: Create two employees without login accounts
    const employeeOne = await Employee.create({
      employeeCode: `${uniqueCode}A`,
      fullName: "Employee Without Account One",
      userId: null
    });

    createdEmployeeIds.push(employeeOne._id);

    const employeeTwo = await Employee.create({
      employeeCode: `${uniqueCode}B`,
      fullName: "Employee Without Account Two",
      userId: null
    });

    createdEmployeeIds.push(employeeTwo._id);

    console.log("✅ Two employees with null userId were accepted.");

    // STEP 3: Link the first employee to the User account
    const employeeThree = await Employee.create({
      employeeCode: `${uniqueCode}C`,
      fullName: "Employee With Account",
      userId: testUserId
    });

    createdEmployeeIds.push(employeeThree._id);

    console.log("✅ First employee linked to User account.");

    // STEP 4: Try linking another employee to the same User
    try {
      const employeeFour = await Employee.create({
        employeeCode: `${uniqueCode}D`,
        fullName: "Duplicate Account Employee",
        userId: testUserId
      });

      createdEmployeeIds.push(employeeFour._id);

      console.log("❌ FAILED: Duplicate userId was accepted.");

    } catch (error) {
      if (error.code === 11000) {
        console.log("✅ PASSED: Duplicate userId was rejected.");
      } else {
        throw error;
      }
    }

  } catch (error) {
    console.error("⚠️ TEST ERROR:", error.message);

  } finally {
    if (createdEmployeeIds.length > 0) {
      await Employee.deleteMany({
        _id: { $in: createdEmployeeIds }
      });

      console.log("Temporary employee records cleaned up.");
    }

    if (testUserId) {
      await User.deleteOne({ _id: testUserId });
      console.log("Temporary user record cleaned up.");
    }

    await mongoose.disconnect();

    console.log("MongoDB connection closed.");
    console.log("\n========== TEST COMPLETED ==========\n");
  }
};

runTest();
