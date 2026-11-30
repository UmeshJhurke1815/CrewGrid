
import express from "express";

import { authenticateUser } from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/roleMiddleware.js";
import { validateEmployeeCreate, validateEmployeeUpdate } from "../middleware/masterDataValidation.js";
import { validateObjectIdParam } from "../middleware/requestValidation.js";

import {
    createEmployeeController,
    deactivateEmployeeController,
    getAllEmployeesController,
    getEmployeeByIdController,
    updateEmployeeController
} from "../controllers/employeeController.js";

const router = express.Router();

router.use(authenticateUser);

router.get("/", authorizeRoles("admin"), getAllEmployeesController);

// Only admin can create employees.
router.post(
    "/",
    authorizeRoles("admin"),
    validateEmployeeCreate,
    createEmployeeController
);

router.get("/:employeeId", authorizeRoles("admin"), validateObjectIdParam("employeeId"), getEmployeeByIdController);
router.patch("/:employeeId", authorizeRoles("admin"), validateObjectIdParam("employeeId"), validateEmployeeUpdate, updateEmployeeController);
router.patch("/:employeeId/deactivate", authorizeRoles("admin"), validateObjectIdParam("employeeId"), deactivateEmployeeController);

export default router;
