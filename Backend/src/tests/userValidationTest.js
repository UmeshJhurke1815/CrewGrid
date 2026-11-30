
import { User } from "../models/index.js";

const testValidation = async (testName, data, shouldPass) => {
  try {
    await new User(data).validate();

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

const baseUser = {
  name: "Test User",
  email: "test@example.com",
  passwordHash: "sample_hashed_password",
  role: "employee"
};

const runTests = async () => {
  console.log("\n========== USER VALIDATION TESTS ==========\n");

  await testValidation("Valid employee user", { ...baseUser }, true);

  await testValidation(
    "User without name",
    { ...baseUser, name: undefined },
    false
  );

  await testValidation(
    "User without email",
    { ...baseUser, email: undefined },
    false
  );

  await testValidation(
    "User without password hash",
    { ...baseUser, passwordHash: undefined },
    false
  );

  await testValidation(
    "User without role",
    { ...baseUser, role: undefined },
    false
  );

  await testValidation(
    "User with invalid email",
    { ...baseUser, email: "umesh@" },
    false
  );

  await testValidation(
    "User with invalid role",
    { ...baseUser, role: "manager" },
    false
  );

  await testValidation(
    "Admin role accepted",
    { ...baseUser, role: "admin" },
    true
  );

  await testValidation(
    "Pod lead role accepted",
    { ...baseUser, role: "pod_lead" },
    true
  );

  await testValidation(
    "Inactive user accepted",
    { ...baseUser, isActive: false },
    true
  );

  console.log("\n========== USER TESTS COMPLETED ==========\n");
};

runTests();

