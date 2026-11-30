
import mongoose from "mongoose";
import dotenv from "dotenv";

dotenv.config({ path: new URL("../../.env", import.meta.url) });

import {
    OperatingRule,
    Brand,
    Process
} from "../models/index.js";

import {
    createOperatingRule,
    getAllOperatingRules,
    getOperatingRuleById,
    updateOperatingRule,
    deactivateOperatingRule
} from "../services/operatingRuleService.js";

const runTests = async () => {

    let passed = 0;
    let failed = 0;

    const brandIds = [];
    const processIds = [];
    const ruleIds = [];

    const uniqueCode = `RULE${Date.now()}`;

    let brand;
    let secondBrand;
    let inactiveBrand;

    let createdProcess;
    let inactiveProcess;

    let firstRule;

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

        await OperatingRule.init();

        console.log("\n========== OPERATING RULE SERVICE TESTS ==========\n");

        // ==========================================
        // CREATE TEMPORARY BRANDS
        // ==========================================

        brand = await Brand.create({
            brandName: "Operating Rule Test Brand",
            brandCode: `${uniqueCode}B1`
        });

        secondBrand = await Brand.create({
            brandName: "Second Operating Rule Test Brand",
            brandCode: `${uniqueCode}B2`
        });

        inactiveBrand = await Brand.create({
            brandName: "Inactive Operating Rule Brand",
            brandCode: `${uniqueCode}B3`,
            isActive: false
        });

        brandIds.push(
            brand._id,
            secondBrand._id,
            inactiveBrand._id
        );


        // ==========================================
        // CREATE TEMPORARY PROCESSES
        // ==========================================

        createdProcess = await Process.create({
            processName: "Operating Rule Test Process",
            processCode: `${uniqueCode}P1`
        });

        inactiveProcess = await Process.create({
            processName: "Inactive Operating Rule Process",
            processCode: `${uniqueCode}P2`,
            isActive: false
        });

        processIds.push(
            createdProcess._id,
            inactiveProcess._id
        );

        console.log("Temporary test data created.\n");


        // ==========================================
        // VALID OPERATING RULE DATA
        // ==========================================

        const validRule = {
            brandId: brand._id,
            processId: createdProcess._id,

            operatingDays: [1, 2, 3, 4, 5, 6],

            shifts: [
                {
                    shiftName: "Morning",
                    startTime: "09:00",
                    endTime: "17:00",
                    crossesMidnight: false
                },
                {
                    shiftName: "Night",
                    startTime: "17:00",
                    endTime: "01:00",
                    crossesMidnight: true
                }
            ],

            staffingRequirements: [
                {
                    dayOfWeek: 1,
                    shiftName: "Morning",
                    minimumEmployees: 2
                },
                {
                    dayOfWeek: 1,
                    shiftName: "Night",
                    minimumEmployees: 3
                },
                {
                    dayOfWeek: 2,
                    shiftName: "Morning",
                    minimumEmployees: 2
                }
            ]
        };


        // ==========================================
        // TEST 1: CREATE VALID OPERATING RULE
        // ==========================================

        await test("Valid Operating Rule created successfully", async () => {

            firstRule = await createOperatingRule(validRule);

            ruleIds.push(firstRule._id);

            if (!firstRule._id) {
                throw new Error("Operating Rule was not created.");
            }

            if (firstRule.shifts.length !== 2) {
                throw new Error("Incorrect number of shifts.");
            }
        });


        // ==========================================
        // TEST 2: NON-EXISTENT BRAND
        // ==========================================

        await test("Non-existent Brand rejected", async () => {

            try {

                await createOperatingRule({
                    ...validRule,
                    brandId: new mongoose.Types.ObjectId(),
                    processId: createdProcess._id
                });

                throw new Error("Non-existent Brand was accepted.");

            } catch (error) {

                if (error.message !== "Brand does not exist.") {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 3: INACTIVE BRAND
        // ==========================================

        await test("Inactive Brand rejected", async () => {

            try {

                await createOperatingRule({
                    ...validRule,
                    brandId: inactiveBrand._id
                });

                throw new Error("Inactive Brand was accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "Cannot create rules for an inactive brand."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 4: NON-EXISTENT PROCESS
        // ==========================================

        await test("Non-existent Process rejected", async () => {

            try {

                await createOperatingRule({
                    ...validRule,
                    brandId: secondBrand._id,
                    processId: new mongoose.Types.ObjectId()
                });

                throw new Error("Non-existent Process was accepted.");

            } catch (error) {

                if (error.message !== "Process does not exist.") {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 5: INACTIVE PROCESS
        // ==========================================

        await test("Inactive Process rejected", async () => {

            try {

                await createOperatingRule({
                    ...validRule,
                    brandId: secondBrand._id,
                    processId: inactiveProcess._id
                });

                throw new Error("Inactive Process was accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "Cannot create rules for an inactive process."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 6: DUPLICATE OPERATING RULE
        // ==========================================

        await test("Duplicate Brand-Process rule rejected", async () => {

            try {

                await createOperatingRule(validRule);

                throw new Error("Duplicate Operating Rule was accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "An operating rule already exists for this Brand and Process."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 7: EMPTY OPERATING DAYS
        // ==========================================

        await test("Empty operating days rejected", async () => {

            try {

                await createOperatingRule({
                    ...validRule,
                    brandId: secondBrand._id,
                    operatingDays: []
                });

                throw new Error("Empty operating days were accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "At least one operating day is required."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 8: DUPLICATE OPERATING DAYS
        // ==========================================

        await test("Duplicate operating days rejected", async () => {

            try {

                await createOperatingRule({
                    ...validRule,
                    brandId: secondBrand._id,
                    operatingDays: [1, 1, 2, 3]
                });

                throw new Error("Duplicate operating days were accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "Duplicate operating days are not allowed."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 9: INVALID OPERATING DAY
        // ==========================================

        await test("Invalid operating day rejected", async () => {

            try {

                await createOperatingRule({
                    ...validRule,
                    brandId: secondBrand._id,
                    operatingDays: [1, 2, 7]
                });

                throw new Error("Invalid operating day was accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "Operating days must be between 0 and 6."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 10: EMPTY SHIFTS
        // ==========================================

        await test("Empty shifts rejected", async () => {

            try {

                await createOperatingRule({
                    ...validRule,
                    brandId: secondBrand._id,
                    shifts: []
                });

                throw new Error("Empty shifts were accepted.");

            } catch (error) {

                if (error.message !== "At least one shift is required.") {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 11: DUPLICATE SHIFT NAMES
        // ==========================================

        await test("Duplicate shift names rejected", async () => {

            try {

                await createOperatingRule({
                    ...validRule,
                    brandId: secondBrand._id,
                    shifts: [
                        {
                            shiftName: "Morning",
                            startTime: "09:00",
                            endTime: "17:00",
                            crossesMidnight: false
                        },
                        {
                            shiftName: "morning",
                            startTime: "17:00",
                            endTime: "01:00",
                            crossesMidnight: true
                        }
                    ]
                });

                throw new Error("Duplicate shift names were accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "Duplicate shift names are not allowed."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 12: INVALID SHIFT TIME
        // ==========================================

        await test("Invalid shift time format rejected", async () => {

            try {

                await createOperatingRule({
                    ...validRule,
                    brandId: secondBrand._id,
                    shifts: [
                        {
                            shiftName: "Morning",
                            startTime: "9AM",
                            endTime: "17:00",
                            crossesMidnight: false
                        }
                    ]
                });

                throw new Error("Invalid shift time was accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "Invalid shift time format. Use HH:mm."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 13: SAME START AND END TIME
        // ==========================================

        await test("Same shift start and end time rejected", async () => {

            try {

                await createOperatingRule({
                    ...validRule,
                    brandId: secondBrand._id,
                    shifts: [
                        {
                            shiftName: "Morning",
                            startTime: "09:00",
                            endTime: "09:00",
                            crossesMidnight: false
                        }
                    ]
                });

                throw new Error("Zero-duration shift was accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "Shift start and end times cannot be the same."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 14: INCORRECT OVERNIGHT FLAG
        // ==========================================

        await test("Incorrect overnight shift flag rejected", async () => {

            try {

                await createOperatingRule({
                    ...validRule,
                    brandId: secondBrand._id,
                    shifts: [
                        {
                            shiftName: "Night",
                            startTime: "17:00",
                            endTime: "01:00",
                            crossesMidnight: false
                        }
                    ]
                });

                throw new Error("Incorrect overnight flag was accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "Shift crossesMidnight value does not match its time range."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 15: STAFFING DAY NOT OPERATING DAY
        // ==========================================

        await test("Staffing requirement on non-operating day rejected", async () => {

            try {

                await createOperatingRule({
                    ...validRule,
                    brandId: secondBrand._id,
                    staffingRequirements: [
                        {
                            dayOfWeek: 0,
                            shiftName: "Morning",
                            minimumEmployees: 2
                        }
                    ]
                });

                throw new Error("Non-operating staffing day was accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "Staffing requirement day must be an operating day."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 16: UNKNOWN SHIFT
        // ==========================================

        await test("Unknown staffing shift rejected", async () => {

            try {

                await createOperatingRule({
                    ...validRule,
                    brandId: secondBrand._id,
                    staffingRequirements: [
                        {
                            dayOfWeek: 1,
                            shiftName: "Evening",
                            minimumEmployees: 2
                        }
                    ]
                });

                throw new Error("Unknown staffing shift was accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "Staffing requirement references an unknown shift."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 17: INVALID MINIMUM EMPLOYEES
        // ==========================================

        await test("Invalid minimum employee count rejected", async () => {

            try {

                await createOperatingRule({
                    ...validRule,
                    brandId: secondBrand._id,
                    staffingRequirements: [
                        {
                            dayOfWeek: 1,
                            shiftName: "Morning",
                            minimumEmployees: 0
                        }
                    ]
                });

                throw new Error("Invalid minimum staffing was accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "Minimum employees must be a positive integer."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 18: DUPLICATE STAFFING REQUIREMENT
        // ==========================================

        await test("Duplicate day and shift staffing requirement rejected", async () => {

            try {

                await createOperatingRule({
                    ...validRule,
                    brandId: secondBrand._id,
                    staffingRequirements: [
                        {
                            dayOfWeek: 1,
                            shiftName: "Morning",
                            minimumEmployees: 2
                        },
                        {
                            dayOfWeek: 1,
                            shiftName: "Morning",
                            minimumEmployees: 3
                        }
                    ]
                });

                throw new Error("Duplicate staffing requirement was accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "Duplicate staffing requirements are not allowed for the same day and shift."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 19: GET OPERATING RULE BY ID
        // ==========================================

        await test("Operating Rule retrieved successfully by ID", async () => {

            const result = await getOperatingRuleById(firstRule._id);

            if (result._id.toString() !== firstRule._id.toString()) {
                throw new Error("Incorrect Operating Rule returned.");
            }

            if (!result.brandId.brandName) {
                throw new Error("Brand reference was not populated.");
            }

            if (!result.processId.processName) {
                throw new Error("Process reference was not populated.");
            }
        });


        // ==========================================
        // TEST 20: GET ALL OPERATING RULES
        // ==========================================

        await test("All Operating Rules retrieved successfully", async () => {

            const rules = await getAllOperatingRules();

            const found = rules.some(
                (rule) =>
                    rule._id.toString() === firstRule._id.toString()
            );

            if (!found) {
                throw new Error("Test Operating Rule was not found.");
            }
        });


        // ==========================================
        // TEST 21: UPDATE OPERATING RULE
        // ==========================================

        await test("Operating Rule updated successfully", async () => {

            const result = await updateOperatingRule(firstRule._id, {
                operatingDays: [1, 2, 3, 4, 5],
                staffingRequirements: [
                    {
                        dayOfWeek: 1,
                        shiftName: "Morning",
                        minimumEmployees: 4
                    },
                    {
                        dayOfWeek: 1,
                        shiftName: "Night",
                        minimumEmployees: 3
                    }
                ]
            });

            if (result.operatingDays.length !== 5) {
                throw new Error("Operating days were not updated.");
            }

            if (
                result.staffingRequirements[0].minimumEmployees !== 4
            ) {
                throw new Error("Staffing requirement was not updated.");
            }
        });


        // ==========================================
        // TEST 22: INVALID UPDATE
        // ==========================================

        await test("Invalid Operating Rule update rejected", async () => {

            try {

                await updateOperatingRule(firstRule._id, {
                    operatingDays: [1, 2, 3, 4, 5],
                    staffingRequirements: [
                        {
                            dayOfWeek: 0,
                            shiftName: "Morning",
                            minimumEmployees: 2
                        }
                    ]
                });

                throw new Error("Invalid update was accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "Staffing requirement day must be an operating day."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 23: CHANGE BRAND OR PROCESS
        // ==========================================

        await test("Changing Brand or Process through update rejected", async () => {

            try {

                await updateOperatingRule(firstRule._id, {
                    brandId: secondBrand._id
                });

                throw new Error("Brand change was accepted.");

            } catch (error) {

                if (
                    error.message !==
                    "Brand and Process cannot be changed. Create a separate operating rule instead."
                ) {
                    throw error;
                }
            }
        });


        // ==========================================
        // TEST 24: DEACTIVATE OPERATING RULE
        // ==========================================

        await test("Operating Rule deactivated successfully", async () => {

            const result = await deactivateOperatingRule(firstRule._id);

            if (result.isActive !== false) {
                throw new Error("Operating Rule was not deactivated.");
            }
        });


        // ==========================================
        // TEST 25: NON-EXISTENT OPERATING RULE
        // ==========================================

        await test("Non-existent Operating Rule rejected", async () => {

            try {

                await getOperatingRuleById(
                    new mongoose.Types.ObjectId()
                );

                throw new Error("Non-existent Operating Rule was accepted.");

            } catch (error) {

                if (error.message !== "Operating rule not found.") {
                    throw error;
                }
            }
        });


    } catch (error) {

        console.error("\nTest setup error:", error.message);

    } finally {

        // ==========================================
        // CLEANUP TEMPORARY TEST DATA
        // ==========================================

        console.log("\nCleaning temporary test records...");

        if (ruleIds.length > 0) {
            await OperatingRule.deleteMany({
                _id: { $in: ruleIds }
            });
        }

        if (brandIds.length > 0) {
            await Brand.deleteMany({
                _id: { $in: brandIds }
            });
        }

        if (processIds.length > 0) {
            await Process.deleteMany({
                _id: { $in: processIds }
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
