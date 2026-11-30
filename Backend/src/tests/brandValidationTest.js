
import { Brand } from "../models/index.js";

const testValidation = async (testName, data, shouldPass) => {
  try {
    await new Brand(data).validate();

    if (shouldPass) {
      console.log(`✅ PASSED: ${testName}`);
    } else {
      console.log(`❌ FAILED: ${testName} was accepted unexpectedly`);
    }
  } catch (error) {
    if (error.name === "ValidationError") {
      if (!shouldPass) {
        console.log(`✅ PASSED: ${testName} was rejected correctly`);
      } else {
        console.log(`❌ FAILED: ${testName} was rejected unexpectedly`);
        console.log(error.message);
      }
    } else {
      console.log(`⚠️ ERROR: ${testName}`, error.message);
    }
  }
};

const baseBrand = {
  brandName: "Test Brand",
  brandCode: "BRAND001",
  description: "A test brand",
  timezone: "Asia/Kolkata",
  isActive: true
};

const runTests = async () => {
  console.log("\n========== BRAND VALIDATION TESTS ==========\n");

  await testValidation("Valid brand", { ...baseBrand }, true);

  await testValidation(
    "Brand without brand name",
    { ...baseBrand, brandName: undefined },
    false
  );

  await testValidation(
    "Brand without brand code",
    { ...baseBrand, brandCode: undefined },
    false
  );

  await testValidation(
    "Brand with empty brand name",
    { ...baseBrand, brandName: "   " },
    false
  );

  await testValidation(
    "Brand with empty brand code",
    { ...baseBrand, brandCode: "   " },
    false
  );

  await testValidation(
    "Brand with invalid timezone",
    { ...baseBrand, timezone: "Invalid/Timezone" },
    false
  );

  await testValidation(
    "Brand with valid London timezone",
    { ...baseBrand, timezone: "Europe/London" },
    true
  );

  await testValidation(
    "Brand with inactive status",
    { ...baseBrand, isActive: false },
    true
  );

  console.log("\n========== BRAND TESTS COMPLETED ==========\n");
};

runTests();
