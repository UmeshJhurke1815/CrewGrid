import express from "express";
import { getDashboardSummaryController } from "../controllers/dashboardController.js";
import { authenticateUser } from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/roleMiddleware.js";

const router = express.Router();

router.get(
  "/summary",
  authenticateUser,
  authorizeRoles("admin", "employee"),
  getDashboardSummaryController
);

export default router;
