
import express from "express";

import { authenticateUser } from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/roleMiddleware.js";

import {
  getCurrentUser,
  getAdminDashboard,
  getPodLeadDashboard
} from "../controllers/userController.js";

const router = express.Router();

// Any authenticated user can access this route.
router.get(
  "/me",
  authenticateUser,
  getCurrentUser
);

// Only Admin can access this route.
router.get(
  "/admin-dashboard",
  authenticateUser,
  authorizeRoles("admin"),
  getAdminDashboard
);

// Only Pod Lead can access this route.
router.get(
  "/pod-lead-dashboard",
  authenticateUser,
  authorizeRoles("pod_lead"),
  getPodLeadDashboard
);

export default router;
