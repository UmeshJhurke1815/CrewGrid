
import mongoose from "mongoose";
import dotenv from "dotenv";
import { Pod } from "../models/index.js";

dotenv.config({ path: new URL("../../.env", import.meta.url) });

const runTest = async () => {
  let firstPodId = null;
  let secondPodId = null;

  const testCode = `POD${Date.now()}`;

  try {
    console.log("\n========== POD UNIQUE INDEX TEST ==========\n");

    await mongoose.connect(process.env.MONGODB_TEST_URI);
    console.log("MongoDB Connected Successfully!");

    // Ensure the Pod indexes exist
    await Pod.init();
    console.log("Pod indexes are ready.");

    // Create first Pod
    const firstPod = await Pod.create({
      podName: "First Test Pod",
      podCode: testCode,
      podLeadId: new mongoose.Types.ObjectId()
    });

    firstPodId = firstPod._id;

    console.log("✅ First pod created successfully.");

    // Try creating another Pod with the same code
    try {
      const secondPod = await Pod.create({
        podName: "Second Test Pod",
        podCode: testCode,
        podLeadId: new mongoose.Types.ObjectId()
      });

      secondPodId = secondPod._id;

      console.log("❌ FAILED: Duplicate pod code was accepted.");

    } catch (error) {
      if (error.code === 11000) {
        console.log("✅ PASSED: MongoDB rejected the duplicate pod code.");
      } else {
        throw error;
      }
    }

  } catch (error) {
    console.error("⚠️ TEST ERROR:", error.message);

  } finally {
    const ids = [firstPodId, secondPodId].filter(Boolean);

    if (ids.length > 0) {
      await Pod.deleteMany({ _id: { $in: ids } });
      console.log("Temporary pod records cleaned up.");
    }

    await mongoose.disconnect();
    console.log("MongoDB connection closed.");

    console.log("\n========== TEST COMPLETED ==========\n");
  }
};

runTest();
