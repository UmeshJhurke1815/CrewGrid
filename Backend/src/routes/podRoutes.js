
import express from "express";

import { authenticateUser } from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/roleMiddleware.js";
import { validateObjectIdParam } from "../middleware/requestValidation.js";
import { validatePodCreate, validatePodUpdate } from "../middleware/masterDataValidation.js";

import {
    createPodController,
    getAllPodsController,
    getPodByIdController,
    updatePodController,
    deactivatePodController
} from "../controllers/podController.js";

const router = express.Router();

router.use(authenticateUser);

// View all pods.
router.get(
    "/",
    authorizeRoles("admin", "pod_lead", "employee"),
    getAllPodsController
);

// Create a pod.
router.post(
    "/",
    authorizeRoles("admin"),
    validatePodCreate,
    createPodController
);

// View one pod.
router.get(
    "/:podId",
    authorizeRoles("admin", "pod_lead", "employee"),
    validateObjectIdParam("podId"),
    getPodByIdController
);

// Update a pod.
router.patch(
    "/:podId",
    authorizeRoles("admin"),
    validateObjectIdParam("podId"),
    validatePodUpdate,
    updatePodController
);

// Deactivate a pod.
router.patch(
    "/:podId/deactivate",
    authorizeRoles("admin"),
    validateObjectIdParam("podId"),
    deactivatePodController
);

export default router;
