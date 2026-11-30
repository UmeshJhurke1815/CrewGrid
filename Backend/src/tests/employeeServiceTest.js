
import mongoose from "mongoose";
import dotenv from "dotenv";

import {
    Employee,
    User,
    Pod,
    Brand,
    Process
} from "../models/index.js";

import { createEmployee } from "../services/employeeService.js";

dotenv.config({ path: new URL("../../.env", import.meta.url) });

const runTest = async () => {
    const createdEmployeeIds = [];
    const createdUserIds = [];
    const createdPodIds = [];
    const createdProcessIds = [];
    const createdBrandIds = [];

    let passed = 0;
    let failed = 0;

    const testResult = (name, success, message = "") => {
        if (success) {
            passed++;
            console.log(`✅ PASSED: ${name}`);
        } else {
            failed++;
            console.log(`❌ FAILED: ${name} ${message}`);
        }
    };

    const expectError = async (testName, callback, expectedMessage) => {
        try {
            await callback();
            testResult(testName, false, "Expected an error but none was thrown.");
        } catch (error) {
            testResult(
                testName,
                error.message === expectedMessage,
                error.message
            );
        }
    };

    try {
        console.log("\n========== EMPLOYEE SERVICE TESTS ==========\n");

        await mongoose.connect(process.env.MONGODB_TEST_URI);
        console.log("MongoDB Connected Successfully!");

        await Promise.all([
            Employee.init(),
            User.init(),
            Pod.init(),
            Brand.init(),
            Process.init()
        ]);

        const uniqueId = Date.now();

        // Prepare temporary Process
        const createdProcess = await Process.create({
            processName: "Service Test Process",
            processCode: `STP${uniqueId}`
        });

        createdProcessIds.push(createdProcess._id);

        // Prepare temporary Brand
        const brand = await Brand.create({
            brandName: "Service Test Brand",
            brandCode: `STB${uniqueId}`
        });

        createdBrandIds.push(brand._id);

        // Prepare active User
        const activeUser = await User.create({
            name: "Active Test User",
            email: `active${uniqueId}@example.com`,
            passwordHash: "temporary-test-hash",
            role: "employee"
        });

        createdUserIds.push(activeUser._id);

        // Prepare inactive User
        const inactiveUser = await User.create({
            name: "Inactive Test User",
            email: `inactive${uniqueId}@example.com`,
            passwordHash: "temporary-test-hash",
            role: "employee",
            isActive: false
        });

        createdUserIds.push(inactiveUser._id);

        // Prepare Pod
        const pod = await Pod.create({
            podName: "Service Test Pod",
            podCode: `STPOD${uniqueId}`,
            podLeadId: new mongoose.Types.ObjectId()
        });

        createdPodIds.push(pod._id);

        // Prepare inactive Pod
        const inactivePod = await Pod.create({
            podName: "Inactive Test Pod",
            podCode: `ITP${uniqueId}`,
            podLeadId: new mongoose.Types.ObjectId(),
            isActive: false
        });

        createdPodIds.push(inactivePod._id);

        console.log("Temporary test data created.\n");

        // TEST 1: Create employee without User account
        try {
            const employee = await createEmployee({
                employeeCode: `EMP1${uniqueId}`,
                fullName: "Employee Without Account",
                userId: null,
                podId: null
            });

            createdEmployeeIds.push(employee._id);

            testResult(
                "Employee created successfully without a User account",
                employee.userId === null
            );
        } catch (error) {
            testResult("Employee created without a User account", false, error.message);
        }

        // TEST 2: Reject duplicate employee code
        const duplicateCode = `EMP2${uniqueId}`;

        const firstEmployee = await createEmployee({
            employeeCode: duplicateCode,
            fullName: "First Duplicate Test Employee"
        });

        createdEmployeeIds.push(firstEmployee._id);

        await expectError(
            "Duplicate employee code rejected",
            () =>
                createEmployee({
                    employeeCode: duplicateCode,
                    fullName: "Second Duplicate Test Employee"
                }),
            "Employee code already exists."
        );

        // TEST 3: Reject non-existent User ID
        await expectError(
            "Non-existent User ID rejected",
            () =>
                createEmployee({
                    employeeCode: `EMP3${uniqueId}`,
                    fullName: "Invalid User Employee",
                    userId: new mongoose.Types.ObjectId()
                }),
            "User account does not exist."
        );

        // TEST 4: Reject inactive User
        await expectError(
            "Inactive User account rejected",
            () =>
                createEmployee({
                    employeeCode: `EMP4${uniqueId}`,
                    fullName: "Inactive User Employee",
                    userId: inactiveUser._id
                }),
            "User account is inactive."
        );

        // TEST 5: Reject non-existent Pod
        await expectError(
            "Non-existent Pod ID rejected",
            () =>
                createEmployee({
                    employeeCode: `EMP5${uniqueId}`,
                    fullName: "Invalid Pod Employee",
                    podId: new mongoose.Types.ObjectId()
                }),
            "Pod does not exist."
        );

        // TEST 6: Reject inactive Pod
        await expectError(
            "Inactive Pod rejected",
            () =>
                createEmployee({
                    employeeCode: `EMP6${uniqueId}`,
                    fullName: "Inactive Pod Employee",
                    podId: inactivePod._id
                }),
            "Pod is inactive."
        );

        // TEST 7: Reject non-existent Process capability
        await expectError(
            "Non-existent Process capability rejected",
            () =>
                createEmployee({
                    employeeCode: `EMP7${uniqueId}`,
                    fullName: "Invalid Process Employee",
                    processCapabilities: [
                        {
                            process: new mongoose.Types.ObjectId(),
                            proficiency: "basic"
                        }
                    ]
                }),
            "One or more processes do not exist or are inactive."
        );

        // TEST 8: Reject duplicate Process capabilities
        await expectError(
            "Duplicate Process capabilities rejected",
            () =>
                createEmployee({
                    employeeCode: `EMP8${uniqueId}`,
                    fullName: "Duplicate Process Employee",
                    processCapabilities: [
                        {
                            process: createdProcess._id,
                            proficiency: "basic"
                        },
                        {
                            process: createdProcess._id,
                            proficiency: "advanced"
                        }
                    ]
                }),
            "Duplicate process capabilities are not allowed."
        );


        // TEST 9: Create employee with valid references
        try {
            const employee = await createEmployee({
                employeeCode: `EMP9${uniqueId}`,
                fullName: "Fully Linked Employee",
                userId: activeUser._id,
                podId: pod._id,
                processCapabilities: [
                    {
                        process: createdProcess._id,
                        proficiency: "advanced"
                    }
                ]
            });

            createdEmployeeIds.push(employee._id);

            // Display the returned reference values
            console.log("\nReturned Employee References:");
            console.log("Employee ID:", employee._id);
            console.log("User ID:", employee.userId);
            console.log("Expected User ID:", activeUser._id);
            console.log("Pod ID:", employee.podId);
            console.log("Expected Pod ID:", pod._id);

            const validReferences =
                employee.userId &&
                employee.podId &&
                employee.userId.toString() === activeUser._id.toString() &&
                employee.podId.toString() === pod._id.toString();

            testResult(
                "Employee created with valid User, Pod and Process references",
                Boolean(validReferences)
            );

        } catch (error) {
            testResult(
                "Employee created with valid references",
                false,
                error.message
            );
        }


    } catch (error) {
        console.error("\n⚠️ TEST ERROR:", error.message);

    } finally {
        console.log("\nCleaning temporary test records...");

        if (createdEmployeeIds.length) {
            await Employee.deleteMany({
                _id: { $in: createdEmployeeIds }
            });
        }

        if (createdPodIds.length) {
            await Pod.deleteMany({
                _id: { $in: createdPodIds }
            });
        }

        if (createdBrandIds.length) {
            await Brand.deleteMany({
                _id: { $in: createdBrandIds }
            });
        }

        if (createdProcessIds.length) {
            await Process.deleteMany({
                _id: { $in: createdProcessIds }
            });
        }

        if (createdUserIds.length) {
            await User.deleteMany({
                _id: { $in: createdUserIds }
            });
        }

        console.log("Temporary records cleaned up.");

        if (mongoose.connection.readyState !== 0) {
            await mongoose.disconnect();
        }

        console.log("MongoDB connection closed.");

        console.log("\n========== TEST SUMMARY ==========");
        console.log(`Passed: ${passed}`);
        console.log(`Failed: ${failed}`);
        console.log(`Total: ${passed + failed}`);
        console.log("==================================\n");
    }
};

runTest();
