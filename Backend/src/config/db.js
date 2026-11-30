
import mongoose from "mongoose";

const connectDB = async (useTestDatabase = false) => {
  try {
    const mongoURI = useTestDatabase
      ? process.env.MONGODB_TEST_URI
      : process.env.MONGODB_URI;

    if (!mongoURI) {
      throw new Error("MongoDB connection string is missing!");
    }

    await mongoose.connect(mongoURI);

    console.log(
      useTestDatabase
        ? "Test MongoDB Connected Successfully!"
        : "MongoDB Connected Successfully!"
    );
  } catch (error) {
    console.error("MongoDB Connection Failed:", error.message);
    process.exit(1);
  }
};

export default connectDB;
