
import express from "express";

import { authenticateUser } from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/roleMiddleware.js";

import {
  validateObjectIdParam
} from "../middleware/requestValidation.js";
import { validateBrandCreate, validateBrandUpdate } from "../middleware/masterDataValidation.js";

import {
  createBrandController,
  getAllBrandsController,
  getBrandByIdController,
  updateBrandController,
  deactivateBrandController
} from "../controllers/brandController.js";

const router = express.Router();

// All Brand routes require authentication.
router.use(authenticateUser);

// GET all brands.
// Admin, Pod Lead and Employee can view brands.
router.get(
  "/",
  authorizeRoles("admin", "pod_lead", "employee"),
  getAllBrandsController
);

// CREATE brand.
// Only Admin can create brands.
router.post(
  "/",
  authorizeRoles("admin"),
  validateBrandCreate,
  createBrandController
);

// GET one brand.
router.get(
  "/:brandId",
  authorizeRoles("admin", "pod_lead", "employee"),
  validateObjectIdParam("brandId"),
  getBrandByIdController
);

// UPDATE brand.
// Only Admin can update brands.
router.patch(
  "/:brandId",
  authorizeRoles("admin"),
  validateObjectIdParam("brandId"),
  validateBrandUpdate,
  updateBrandController
);

// DEACTIVATE brand.
// Only Admin can deactivate brands.
router.patch(
  "/:brandId/deactivate",
  authorizeRoles("admin"),
  validateObjectIdParam("brandId"),
  deactivateBrandController
);

export default router;
