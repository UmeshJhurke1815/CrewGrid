
import dotenv from "dotenv";
dotenv.config({ path: new URL("../../.env", import.meta.url) });
import assert from "assert";
import mongoose from "mongoose";

import {
  Brand
} from "../models/index.js";

import {
  createBrand,
  updateBrand
} from "../services/brandService.js";

let passed = 0;
let failed = 0;

const testPrefix = `location${Date.now()}`;

const createdBrandCodes = [];

const test = async (name, callback) => {
  try {
    await callback();
    passed++;
    console.log(`✅ PASSED: ${name}`);
  } catch (error) {
    failed++;
    console.log(`❌ FAILED: ${name}`);
    console.log("Reason:", error.message);
  }
};

const runTests = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_TEST_URI);

    console.log("\n========== BRAND LOCATION FIELD TESTS ==========\n");
    console.log("MongoDB Connected Successfully!");

    // Test 1: Default country
    await test("Default country is IN", async () => {
      const brand = await createBrand({
        brandName: "Default Country Brand",
        brandCode: `${testPrefix}01`
      });

      createdBrandCodes.push(brand.brandCode);

      if (brand.country !== "IN") {
        throw new Error("Default country should be IN.");
      }
    });

    // Test 2: Default region
    await test("Default region is null", async () => {
      const brand = await Brand.findOne({
        brandCode: `${testPrefix}01`
      });

      if (brand.region !== null) {
        throw new Error("Default region should be null.");
      }
    });

    // Test 3: Country and region normalization
    await test("Country and region are stored in uppercase", async () => {
      const brand = await createBrand({
        brandName: "Maharashtra Brand",
        brandCode: `${testPrefix}02`,
        country: "in",
        region: "mh"
      });

      createdBrandCodes.push(brand.brandCode);

      if (brand.country !== "IN" || brand.region !== "MH") {
        throw new Error("Country or region was not normalized.");
      }
    });

    // Test 4: Invalid country length
    await test("Three-letter country code is rejected", async () => {
      await assert.rejects(
        () => createBrand({
          brandName: "Invalid Country Brand",
          brandCode: `${testPrefix}03`,
          country: "IND"
        }),
        /Invalid country code/
      );
    });

    // Test 5: Invalid country characters
    await test("Invalid country characters are rejected", async () => {
      await assert.rejects(
        () => createBrand({
          brandName: "Invalid Country Brand",
          brandCode: `${testPrefix}04`,
          country: "1N"
        }),
        /Invalid country code/
      );
    });

    // Test 6: Empty region
    await test("Empty region is rejected", async () => {
      await assert.rejects(
        () => createBrand({
          brandName: "Invalid Region Brand",
          brandCode: `${testPrefix}05`,
          country: "IN",
          region: ""
        }),
        /Invalid region/
      );
    });

    // Test 7: Update country
    await test("Country can be updated successfully", async () => {
      const brand = await updateBrand(
        (await Brand.findOne({
          brandCode: `${testPrefix}01`
        }))._id,
        { country: "us" }
      );

      if (brand.country !== "US") {
        throw new Error("Country update failed.");
      }
    });

    // Test 8: Update region
    await test("Region can be updated successfully", async () => {
      const brand = await updateBrand(
        (await Brand.findOne({
          brandCode: `${testPrefix}01`
        }))._id,
        { region: "ny" }
      );

      if (brand.region !== "NY") {
        throw new Error("Region update failed.");
      }
    });

    // Test 9: Invalid country during update
    await test("Invalid country during update is rejected", async () => {
      const brand = await Brand.findOne({
        brandCode: `${testPrefix}01`
      });

      await assert.rejects(
        () => updateBrand(brand._id, {
          country: "USA"
        }),
        /Invalid country code/
      );
    });

    // Test 10: Empty region during update
    await test("Empty region during update is rejected", async () => {
      const brand = await Brand.findOne({
        brandCode: `${testPrefix}01`
      });

      await assert.rejects(
        () => updateBrand(brand._id, {
          region: ""
        }),
        /Invalid region/
      );
    });

    // Test 11: Region can be reset to null
    await test("Region can be reset to null", async () => {
      const brand = await Brand.findOne({
        brandCode: `${testPrefix}01`
      });

      const updatedBrand = await updateBrand(
        brand._id,
        { region: null }
      );

      if (updatedBrand.region !== null) {
        throw new Error("Region should be null.");
      }
    });

  } catch (error) {
    console.error("\nTest setup error:", error);
    process.exitCode = 1;

  } finally {
    // Remove temporary test brands.
    await Brand.deleteMany({
      brandCode: {
        $in: createdBrandCodes
      }
    });

    // Also clean up in case a test created a record
    // but failed before saving its code in the array.
    await Brand.deleteMany({
      brandCode: {
        $regex: `^${testPrefix}`
      }
    });

    console.log("\n========== TEST SUMMARY ==========");
    console.log(`Total Passed: ${passed}`);
    console.log(`Total Failed: ${failed}`);

    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }

    if (failed === 0) {
      console.log("\n🎉 ALL BRAND LOCATION FIELD TESTS PASSED!");
    } else {
      console.log("\n⚠️ SOME TESTS FAILED.");
      process.exitCode = 1;
    }
  }
};

runTests();
