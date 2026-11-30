
import express from "express";

import { authenticateUser } from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/roleMiddleware.js";
import { validateObjectIdParam } from "../middleware/requestValidation.js";
import { validateAssignmentCreate } from "../middleware/masterDataValidation.js";

import {
    createAssignmentController,
    getAllAssignmentsController,
    getAssignmentByIdController,
    deactivateAssignmentController
} from "../controllers/assignmentController.js";

const router = express.Router();

router.use(authenticateUser);

// View all assignments.
router.get(
    "/",
    authorizeRoles("admin", "pod_lead", "employee"),
    getAllAssignmentsController
);

// Create an assignment.
router.post(
    "/",
    authorizeRoles("admin"),
    validateAssignmentCreate,
    createAssignmentController
);

// View one assignment.
router.get(
    "/:assignmentId",
    authorizeRoles("admin", "pod_lead", "employee"),
    validateObjectIdParam("assignmentId"),
    getAssignmentByIdController
);

// Deactivate an assignment.
router.patch(
    "/:assignmentId/deactivate",
    authorizeRoles("admin"),
    validateObjectIdParam("assignmentId"),
    deactivateAssignmentController
);

export default router;
