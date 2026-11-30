
import mongoose from "mongoose";
import dotenv from "dotenv";
import {
  Brand,
  Process,
  OperatingRule
} from "../models/index.js";

dotenv.config({ path: new URL("../../.env", import.meta.url) });

const runTest = async () => {
  let brandId = null;
  let processId = null;

  try {
    console.log("\n========== OPERATING RULE UNIQUE INDEX TEST ==========\n");

    await mongoose.connect(process.env.MONGODB_TEST_URI);
    console.log("MongoDB Connected Successfully!");

    await Brand.init();
    await Process.init();
    await OperatingRule.init();

    console.log("Required indexes are ready.");

    const uniqueId = Date.now();

    // Step 1: Create a temporary Brand
    const brand = await Brand.create({
      brandName: "Test Brand",
      brandCode: `TB${uniqueId}`
    });

    brandId = brand._id;

    // Step 2: Create a temporary Process
    const createdProcess = await Process.create({
      processName: "Test Process",
      processCode: `TP${uniqueId}`
    });

    processId = createdProcess._id;

    console.log("✅ Temporary Brand and Process created.");

    // Step 3: Create the first OperatingRule
    const firstRule = await OperatingRule.create({
      brandId,
      processId,
      operatingDays: [1, 2, 3, 4, 5],
      shifts: [
        {
          shiftName: "Morning",
          startTime: "09:00",
          endTime: "17:00"
        }
      ]
    });

    console.log("✅ First OperatingRule created successfully.");

    // Step 4: Try creating another rule for the same combination
    try {
      await OperatingRule.create({
        brandId,
        processId,
        operatingDays: [1, 2, 3, 4, 5],
        shifts: [
          {
            shiftName: "Evening",
            startTime: "17:00",
            endTime: "23:00"
          }
        ]
      });

      console.log("❌ FAILED: Duplicate Brand-Process rule was accepted.");

    } catch (error) {
      if (error.code === 11000) {
        console.log(
          "✅ PASSED: MongoDB rejected the duplicate Brand-Process combination."
        );
      } else {
        throw error;
      }
    }

  } catch (error) {
    console.error("⚠️ TEST ERROR:", error.message);

  } finally {
    if (brandId && processId) {
      await OperatingRule.deleteMany({ brandId, processId });
    }

    if (processId) {
      await Process.deleteMany({ _id: processId });
    }

    if (brandId) {
      await Brand.deleteMany({ _id: brandId });
    }

    console.log("Temporary records cleaned up.");

    await mongoose.disconnect();
    console.log("MongoDB connection closed.");

    console.log("\n========== TEST COMPLETED ==========\n");
  }
};

runTest();
