
import express from "express";

import { authenticateUser } from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/roleMiddleware.js";
import { validateObjectIdParam } from "../middleware/requestValidation.js";
import { validateProcessCreate, validateProcessUpdate } from "../middleware/masterDataValidation.js";

import {
    createProcessController,
    getAllProcessesController,
    getProcessByIdController,
    updateProcessController,
    deactivateProcessController
} from "../controllers/processController.js";

const router = express.Router();

// All process routes require authentication.
router.use(authenticateUser);

// GET /api/processes
// All authenticated roles can view processes.
router.get(
    "/",
    authorizeRoles("admin", "pod_lead", "employee"),
    getAllProcessesController
);

// POST /api/processes
// Only admin can create a process.
router.post(
    "/",
    authorizeRoles("admin"),
    validateProcessCreate,
    createProcessController
);

// GET /api/processes/:processId
// All authenticated roles can view a specific process.
router.get(
    "/:processId",
    authorizeRoles("admin", "pod_lead", "employee"),
    validateObjectIdParam("processId"),
    getProcessByIdController
);

// PATCH /api/processes/:processId
// Only admin can update a process.
router.patch(
    "/:processId",
    authorizeRoles("admin"),
    validateObjectIdParam("processId"),
    validateProcessUpdate,
    updateProcessController
);

// PATCH /api/processes/:processId/deactivate
// Only admin can deactivate a process.
router.patch(
    "/:processId/deactivate",
    authorizeRoles("admin"),
    validateObjectIdParam("processId"),
    deactivateProcessController
);

export default router;
