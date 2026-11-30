
import mongoose from "mongoose";
import dotenv from "dotenv";
import { Brand } from "../models/index.js";

dotenv.config({ path: new URL("../../.env", import.meta.url) });

const runTest = async () => {
  let firstBrandId = null;
  let secondBrandId = null;

  const testCode = `BRAND${Date.now()}`;

  try {
    console.log("\n========== BRAND UNIQUE INDEX TEST ==========\n");

    await mongoose.connect(process.env.MONGODB_TEST_URI);
    console.log("MongoDB Connected Successfully!");

    await Brand.init();
    console.log("Brand indexes are ready.");

    const firstBrand = await Brand.create({
      brandName: "First Test Brand",
      brandCode: testCode
    });

    firstBrandId = firstBrand._id;

    console.log("✅ First brand created successfully.");

    try {
      const secondBrand = await Brand.create({
        brandName: "Second Test Brand",
        brandCode: testCode
      });

      secondBrandId = secondBrand._id;

      console.log("❌ FAILED: Duplicate brand code was accepted.");

    } catch (error) {
      if (error.code === 11000) {
        console.log("✅ PASSED: MongoDB rejected the duplicate brand code.");
      } else {
        throw error;
      }
    }

  } catch (error) {
    console.error("⚠️ TEST ERROR:", error.message);

  } finally {
    const ids = [firstBrandId, secondBrandId].filter(Boolean);

    if (ids.length > 0) {
      await Brand.deleteMany({ _id: { $in: ids } });
      console.log("Temporary brand records cleaned up.");
    }

    await mongoose.disconnect();
    console.log("MongoDB connection closed.");

    console.log("\n========== TEST COMPLETED ==========\n");
  }
};

runTest();
