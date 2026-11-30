import express from "express";
import { authenticateUser } from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/roleMiddleware.js";
import { validateObjectIdParam } from "../middleware/requestValidation.js";
import * as controller from "../controllers/availabilityController.js";

const router = express.Router();
router.use(authenticateUser);
router.get("/", authorizeRoles("admin", "pod_lead", "employee"), controller.listAvailabilityController);
router.post("/", authorizeRoles("admin", "pod_lead", "employee"), controller.createAvailabilityController);
router.get("/employee/:employeeId", authorizeRoles("admin", "pod_lead", "employee"), validateObjectIdParam("employeeId"), controller.getEmployeeAvailabilityController);
router.get("/:availabilityId", authorizeRoles("admin", "pod_lead", "employee"), validateObjectIdParam("availabilityId"), controller.getAvailabilityController);
router.patch("/:availabilityId", authorizeRoles("admin", "pod_lead", "employee"), validateObjectIdParam("availabilityId"), controller.updateAvailabilityController);
router.patch("/:availabilityId/approve", authorizeRoles("admin", "pod_lead"), validateObjectIdParam("availabilityId"), controller.approveAvailabilityController);
router.patch("/:availabilityId/reject", authorizeRoles("admin", "pod_lead"), validateObjectIdParam("availabilityId"), controller.rejectAvailabilityController);
router.patch("/:availabilityId/cancel", authorizeRoles("admin", "pod_lead", "employee"), validateObjectIdParam("availabilityId"), controller.cancelAvailabilityController);
export default router;
