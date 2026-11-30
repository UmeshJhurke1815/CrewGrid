
import "dotenv/config";

import app from "./app.js";
import connectDB from "./config/db.js";

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is required.");
    }
    if (process.env.NODE_ENV === "production" && !process.env.CORS_ORIGINS) {
      throw new Error("CORS_ORIGINS is required in production.");
    }
    // Connect to MongoDB first
    await connectDB();

    // Start Express server after successful DB connection
    app.listen(PORT, () => {
      console.log(`SRMS Server running on port ${PORT}`);
    });

  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
