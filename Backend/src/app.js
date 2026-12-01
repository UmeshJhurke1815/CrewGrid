import express from "express";
import cors from "cors";

import authRoutes from "./routes/authRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import rosterChangeRoutes from "./routes/rosterChangeRoutes.js";

import brandRoutes from "./routes/brandRoutes.js";
import processRoutes from "./routes/processRoutes.js";
import podRoutes from "./routes/podRoutes.js";
import employeeRoutes from "./routes/employeeRoutes.js";
import assignmentRoutes from "./routes/assignmentRoutes.js";
import rosterRoutes from "./routes/rosterRoutes.js";
import rosterEntryRoutes from "./routes/rosterEntryRoutes.js";
import availabilityRoutes from "./routes/availabilityRoutes.js";
import configurationRoutes from "./routes/configurationRoutes.js";


import {
  errorHandler,
  notFoundHandler
} from "./middleware/errorMiddleware.js";

const app = express();
const allowedOrigins = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
const corsOptions = {
  origin(origin, callback) {
    // Server-to-server requests and local tools do not send an Origin header.
    if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error("This origin is not permitted by the API CORS policy."));
  },
  methods: ["GET", "POST", "PATCH", "OPTIONS"],
  allowedHeaders: ["Authorization", "Content-Type"],
  maxAge: 86400
};

// Global middleware
app.use(cors(corsOptions));
app.use(express.json());

// Health check API
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "SRMS Backend is running!"
  });
});

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/users", userRoutes);
app.use("/api/roster-changes", rosterChangeRoutes);
app.use("/api/brands", brandRoutes);
app.use("/api/processes", processRoutes);
app.use("/api/pods", podRoutes);
app.use("/api/employees", employeeRoutes);
app.use("/api/assignments", assignmentRoutes);
app.use("/api/rosters", rosterRoutes);
app.use("/api/roster-entries", rosterEntryRoutes);
app.use("/api/availability", availabilityRoutes);
app.use("/api", configurationRoutes);

// Keep these two handlers after every API route.
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
