import express from "express";

import { loginController } from "../controllers/authController.js";
import { validateLoginBody } from "../middleware/requestValidation.js";

const router = express.Router();

// POST /api/auth/login
router.post("/login", validateLoginBody, loginController);

export default router;