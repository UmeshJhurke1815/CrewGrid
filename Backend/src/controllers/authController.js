import { loginUser } from "../services/authService.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

// LOGIN CONTROLLER
export const loginController = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  let result;

  try {
    result = await loginUser(email, password);
  } catch (error) {
    // Translate known authentication failures into HTTP-aware errors.
    if (error.message === "Invalid email or password.") {
      throw new ApiError(401, "Invalid email or password.", {
        code: "INVALID_CREDENTIALS"
      });
    }

    if (error.message === "User account is inactive.") {
      throw new ApiError(403, "User account is inactive.", {
        code: "ACCOUNT_INACTIVE"
      });
    }

    if (
      error.message === "Email is required." ||
      error.message === "Password is required."
    ) {
      throw new ApiError(400, error.message, {
        code: "INVALID_LOGIN_INPUT"
      });
    }

    // Configuration and unexpected errors go to centralized error handling.
    throw error;
  }

  return res.status(200).json({
    success: true,
    message: "Login successful.",
    data: {
      token: result.token,
      user: result.user
    }
  });
});