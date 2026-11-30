
import mongoose from "mongoose";
import dotenv from "dotenv";

dotenv.config({ path: new URL("../../.env", import.meta.url) });

import { Brand } from "../models/index.js";

import {
  createBrand,
  getAllBrands,
  getBrandById,
  updateBrand,
  deactivateBrand
} from "../services/brandService.js";

const runTests = async () => {
  let passed = 0;
  let failed = 0;

  const testBrandIds = [];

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

    await Brand.init();

    console.log("\n========== BRAND SERVICE TESTS ==========\n");

    // Create a Brand for testing
    const firstBrand = await createBrand({
      brandName: "Test Brand One",
      brandCode: `${uniqueCode}A`,
      description: "Brand created for service testing",
      timezone: "Asia/Kolkata"
    });

    testBrandIds.push(firstBrand._id);

    // Create another Brand for duplicate update testing
    const secondBrand = await Brand.create({
      brandName: "Test Brand Two",
      brandCode: `${uniqueCode}B`,
      timezone: "Asia/Kolkata"
    });

    testBrandIds.push(secondBrand._id);

    console.log("Temporary test Brands created.\n");

    // Test 1: Create Brand
    await test("Brand created successfully", async () => {
      if (!firstBrand._id) {
        throw new Error("Brand was not created.");
      }

      if (firstBrand.brandName !== "Test Brand One") {
        throw new Error("Brand name does not match.");
      }
    });

    // Test 2: Duplicate Brand code
    await test("Duplicate Brand code rejected", async () => {
      try {
        await createBrand({
          brandName: "Duplicate Brand",
          brandCode: `${uniqueCode}A`,
          timezone: "Asia/Kolkata"
        });

        throw new Error("Duplicate Brand code was accepted.");
      } catch (error) {
        if (error.message !== "Brand code already exists.") {
          throw error;
        }
      }
    });

    // Test 3: Invalid timezone during creation
    await test("Invalid timezone rejected during creation", async () => {
      try {
        await createBrand({
          brandName: "Invalid Timezone Brand",
          brandCode: `${uniqueCode}C`,
          timezone: "Invalid/Timezone"
        });

        throw new Error("Invalid timezone was accepted.");
      } catch (error) {
        if (error.message !== "Invalid timezone provided.") {
          throw error;
        }
      }
    });

    // Test 4: Get Brand by ID
    await test("Brand retrieved successfully by ID", async () => {
      const brand = await getBrandById(firstBrand._id);

      if (brand._id.toString() !== firstBrand._id.toString()) {
        throw new Error("Incorrect Brand returned.");
      }
    });

    // Test 5: Non-existent Brand
    await test("Non-existent Brand rejected", async () => {
      try {
        await getBrandById(new mongoose.Types.ObjectId());

        throw new Error("Non-existent Brand was accepted.");
      } catch (error) {
        if (error.message !== "Brand not found.") {
          throw error;
        }
      }
    });

    // Test 6: Get all Brands
    await test("All Brands retrieved successfully", async () => {
      const brands = await getAllBrands();

      if (!brands.some(
        (brand) => brand._id.toString() === firstBrand._id.toString()
      )) {
        throw new Error("Test Brand was not found in the result.");
      }
    });

    // Test 7: Update Brand details
    await test("Brand details updated successfully", async () => {
      const updatedBrand = await updateBrand(firstBrand._id, {
        brandName: "Updated Test Brand",
        description: "Updated description",
        timezone: "Europe/London"
      });

      if (updatedBrand.brandName !== "Updated Test Brand") {
        throw new Error("Brand name was not updated.");
      }

      if (updatedBrand.timezone !== "Europe/London") {
        throw new Error("Timezone was not updated.");
      }
    });

    // Test 8: Duplicate Brand code during update
    await test("Duplicate Brand code rejected during update", async () => {
      try {
        await updateBrand(firstBrand._id, {
          brandCode: secondBrand.brandCode
        });

        throw new Error("Duplicate Brand code was accepted.");
      } catch (error) {
        if (error.message !== "Brand code already exists.") {
          throw error;
        }
      }
    });

    // Test 9: Invalid timezone during update
    await test("Invalid timezone rejected during update", async () => {
      try {
        await updateBrand(firstBrand._id, {
          timezone: "Invalid/Timezone"
        });

        throw new Error("Invalid timezone was accepted.");
      } catch (error) {
        if (error.message !== "Invalid timezone provided.") {
          throw error;
        }
      }
    });

    // Test 10: Deactivate Brand
    await test("Brand deactivated successfully", async () => {
      const deactivatedBrand = await deactivateBrand(firstBrand._id);

      if (deactivatedBrand.isActive !== false) {
        throw new Error("Brand was not deactivated.");
      }
    });

    // Test 11: Update non-existent Brand
    await test("Updating non-existent Brand rejected", async () => {
      try {
        await updateBrand(new mongoose.Types.ObjectId(), {
          brandName: "Unknown Brand"
        });

        throw new Error("Non-existent Brand was updated.");
      } catch (error) {
        if (error.message !== "Brand not found.") {
          throw error;
        }
      }
    });

    // Test 12: Deactivate non-existent Brand
    await test("Deactivating non-existent Brand rejected", async () => {
      try {
        await deactivateBrand(new mongoose.Types.ObjectId());

        throw new Error("Non-existent Brand was deactivated.");
      } catch (error) {
        if (error.message !== "Brand not found.") {
          throw error;
        }
      }
    });

  } catch (error) {
    console.error("\nTest setup error:", error.message);

  } finally {
    console.log("\nCleaning temporary test records...");

    if (testBrandIds.length > 0) {
      await Brand.deleteMany({
        _id: { $in: testBrandIds }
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
