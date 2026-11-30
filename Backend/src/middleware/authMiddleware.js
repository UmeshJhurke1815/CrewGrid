
import jwt from "jsonwebtoken";
import { User } from "../models/index.js";

// Verify JWT and authenticate the user.
export const authenticateUser = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    // Check whether Authorization header exists.
    if (!authHeader) {
      return res.status(401).json({
        success: false,
        message: "Authentication token is required."
      });
    }

    // Expected format: Bearer <token>
    const parts = authHeader.split(" ");

    if (
      parts.length !== 2 ||
      parts[0] !== "Bearer" ||
      !parts[1]
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid authorization header format."
      });
    }

    const token = parts[1];

    // Verify JWT secret configuration.
    const secret = process.env.JWT_SECRET;

    if (!secret) {
      console.error("JWT_SECRET is missing.");

      return res.status(500).json({
        success: false,
        message: "Authentication configuration error."
      });
    }

    // Verify token signature and expiration.
    const decoded = jwt.verify(token, secret);

    // Ensure token contains a valid User ID.
    if (
      !decoded.sub ||
      !/^[0-9a-fA-F]{24}$/.test(decoded.sub)
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid authentication token."
      });
    }

    // Fetch current User from database.
    // Do not trust the token alone for current account status.
    const user = await User.findById(decoded.sub);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User account does not exist."
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "User account is inactive."
      });
    }

    // Attach authenticated User to request.
    req.user = {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive
    };

    // Continue to next middleware or controller.
    next();

  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Authentication token has expired."
      });
    }

    if (error.name === "JsonWebTokenError") {
      return res.status(401).json({
        success: false,
        message: "Invalid authentication token."
      });
    }

    console.error("Authentication middleware error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Authentication failed."
    });
  }
};
