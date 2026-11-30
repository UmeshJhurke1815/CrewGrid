
import mongoose from "mongoose";
import dotenv from "dotenv";
import { Process } from "../models/index.js";

dotenv.config({ path: new URL("../../.env", import.meta.url) });

const runTest = async () => {
  let firstProcessId = null;
  let secondProcessId = null;

  const testCode = `PROC${Date.now()}`;

  try {
    console.log("\n========== PROCESS UNIQUE INDEX TEST ==========\n");

    await mongoose.connect(process.env.MONGODB_TEST_URI);
    console.log("MongoDB Connected Successfully!");

    await Process.init();
    console.log("Process indexes are ready.");

    const firstProcess = await Process.create({
      processName: "First Test Process",
      processCode: testCode
    });

    firstProcessId = firstProcess._id;

    console.log("✅ First process created successfully.");

    try {
      const secondProcess = await Process.create({
        processName: "Second Test Process",
        processCode: testCode
      });

      secondProcessId = secondProcess._id;

      console.log("❌ FAILED: Duplicate process code was accepted.");

    } catch (error) {
      if (error.code === 11000) {
        console.log("✅ PASSED: MongoDB rejected the duplicate process code.");
      } else {
        throw error;
      }
    }

  } catch (error) {
    console.error("⚠️ TEST ERROR:", error.message);

  } finally {
    const ids = [firstProcessId, secondProcessId].filter(Boolean);

    if (ids.length > 0) {
      await Process.deleteMany({ _id: { $in: ids } });
      console.log("Temporary process records cleaned up.");
    }

    await mongoose.disconnect();
    console.log("MongoDB connection closed.");

    console.log("\n========== TEST COMPLETED ==========\n");
  }
};

runTest();
