
import dotenv from "dotenv";
import path from "path";
import mongoose from "mongoose";
import { fileURLToPath } from "url";

import connectDB from "../config/db.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({
  path: path.resolve(__dirname, "../../.env")
});

const testDatabase = async () => {
  try {
    await connectDB(true);

    const result = await mongoose.connection.db.admin().ping();

    if (result.ok === 1) {
      console.log("✅ MongoDB Ping Successful!");
      console.log("✅ Database:", mongoose.connection.name);
      console.log("✅ Database connection test passed!");
    }
  } catch (error) {
    process.exitCode = 1;
    console.error("❌ Database test failed:", error.message);
  } finally {
    await mongoose.disconnect();
    console.log("MongoDB connection closed.");
  }
};

testDatabase();
