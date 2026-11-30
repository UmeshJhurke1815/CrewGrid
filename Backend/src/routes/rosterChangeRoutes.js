import express from "express";

import {
    authenticateUser
} from "../middleware/authMiddleware.js";

import {
    validateObjectIdParam
} from "../middleware/requestValidation.js";

import {
    approvePlanController,
    applyPlanController
} from "../controllers/planApprovalController.js";
import {
    listChangeRequestsController, getChangeRequestController, processChangeRequestController,
    listPlansController, getPlanController, getPlansForRequestController
} from "../controllers/rosterChangeController.js";
import { authorizeRoles } from "../middleware/roleMiddleware.js";

const router = express.Router();

// All roster-change routes require authentication.
router.use(authenticateUser);

router.get("/", authorizeRoles("admin", "pod_lead", "employee"), listChangeRequestsController);
router.get("/plans", authorizeRoles("admin", "pod_lead", "employee"), listPlansController);
router.get("/:changeRequestId/plans", authorizeRoles("admin", "pod_lead", "employee"), validateObjectIdParam("changeRequestId"), getPlansForRequestController);
router.post("/:changeRequestId/process", authorizeRoles("admin", "pod_lead"), validateObjectIdParam("changeRequestId"), processChangeRequestController);
router.get("/:changeRequestId", authorizeRoles("admin", "pod_lead", "employee"), validateObjectIdParam("changeRequestId"), getChangeRequestController);
router.get("/plans/:planId", authorizeRoles("admin", "pod_lead", "employee"), validateObjectIdParam("planId"), getPlanController);

// Only pod leads can approve a replacement plan.
router.patch(
    "/plans/:planId/approve",
    validateObjectIdParam("planId"),
    (req, res, next) => {
        if (req.user.role !== "pod_lead") {
            return res.status(403).json({
                success: false,
                message: "Only pod leads can approve replacement plans."
            });
        }

        next();
    },
    approvePlanController
);

// Only pod leads can apply an approved replacement plan.
router.patch(
    "/plans/:planId/apply",
    validateObjectIdParam("planId"),
    (req, res, next) => {
        if (req.user.role !== "pod_lead") {
            return res.status(403).json({
                success: false,
                message: "Only pod leads can apply replacement plans."
            });
        }

        next();
    },
    applyPlanController
);

export default router;
