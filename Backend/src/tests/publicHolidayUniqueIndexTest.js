
import mongoose from "mongoose";
import dotenv from "dotenv";
import { PublicHoliday } from "../models/index.js";

dotenv.config({ path: new URL("../../.env", import.meta.url) });

const runTest = async () => {
  let firstHolidayId = null;
  let secondHolidayId = null;

  try {
    console.log("\n========== PUBLIC HOLIDAY UNIQUE INDEX TEST ==========\n");

    await mongoose.connect(process.env.MONGODB_TEST_URI);
    console.log("MongoDB Connected Successfully!");

    await PublicHoliday.init();
    console.log("PublicHoliday indexes are ready.");

    const uniqueId = Date.now();

    const holidayData = {
      holidayName: "Test Public Holiday",
      holidayDate: new Date("2099-01-01T00:00:00.000Z"),
      country: "IN",
      region: `TEST_REGION_${uniqueId}`
    };

    // Step 1: Create the first PublicHoliday
    const firstHoliday = await PublicHoliday.create(holidayData);

    firstHolidayId = firstHoliday._id;

    console.log("✅ First PublicHoliday created successfully.");

    // Step 2: Try creating a duplicate PublicHoliday
    try {
      const secondHoliday = await PublicHoliday.create(holidayData);

      secondHolidayId = secondHoliday._id;

      console.log("❌ FAILED: Duplicate PublicHoliday was accepted.");

    } catch (error) {
      if (error.code === 11000) {
        console.log(
          "✅ PASSED: MongoDB rejected the duplicate Date-Country-Region combination."
        );
      } else {
        throw error;
      }
    }

  } catch (error) {
    console.error("⚠️ TEST ERROR:", error.message);

  } finally {
    const ids = [firstHolidayId, secondHolidayId].filter(Boolean);

    if (ids.length > 0) {
      await PublicHoliday.deleteMany({
        _id: { $in: ids }
      });

      console.log("Temporary holiday records cleaned up.");
    }

    await mongoose.disconnect();
    console.log("MongoDB connection closed.");

    console.log("\n========== TEST COMPLETED ==========\n");
  }
};

runTest();
