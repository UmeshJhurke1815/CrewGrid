
import { PublicHoliday } from "../models/index.js";

const testValidation = async (testName, data, shouldPass) => {
  try {
    await new PublicHoliday(data).validate();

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

const baseHoliday = {
  holidayName: "Independence Day",
  holidayDate: new Date("2026-08-15T00:00:00.000Z"),
  country: "IN",
  region: null,
  description: "National holiday",
  isActive: true
};

const runTests = async () => {
  console.log("\n========== PUBLIC HOLIDAY VALIDATION TESTS ==========\n");

  await testValidation("Valid national holiday", { ...baseHoliday }, true);

  await testValidation(
    "Holiday without name",
    { ...baseHoliday, holidayName: undefined },
    false
  );

  await testValidation(
    "Holiday without date",
    { ...baseHoliday, holidayDate: undefined },
    false
  );

  await testValidation(
    "Holiday without country",
    { ...baseHoliday, country: undefined },
    false
  );

  await testValidation(
    "Holiday with empty name",
    { ...baseHoliday, holidayName: "   " },
    false
  );

  await testValidation(
    "Holiday with empty country",
    { ...baseHoliday, country: "   " },
    false
  );

  await testValidation(
    "Valid regional holiday",
    { ...baseHoliday, region: "Maharashtra" },
    true
  );

  await testValidation(
    "Holiday with inactive status",
    { ...baseHoliday, isActive: false },
    true
  );

  console.log("\n========== PUBLIC HOLIDAY TESTS COMPLETED ==========\n");
};

runTests();
