
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { User } from "../models/index.js";

// JWT configuration
const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("JWT_SECRET is missing from environment variables.");
  }

  return secret;
};

// Validate password
const validatePassword = (password) => {
  if (typeof password !== "string") {
    throw new Error("Password must be a string.");
  }

  const passwordLength = Buffer.byteLength(password, "utf8");

  if (passwordLength < 8) {
    throw new Error("Password must contain at least 8 bytes.");
  }

  if (passwordLength > 72) {
    throw new Error("Password cannot exceed 72 bytes.");
  }
};

// HASH PASSWORD
export const hashPassword = async (password) => {
  validatePassword(password);

  const saltRounds = 12;

  return await bcrypt.hash(password, saltRounds);
};

// VERIFY PASSWORD
export const verifyPassword = async (password, passwordHash) => {
  if (
    typeof password !== "string" ||
    typeof passwordHash !== "string" ||
    !passwordHash
  ) {
    return false;
  }

  return await bcrypt.compare(password, passwordHash);
};

// GENERATE JWT TOKEN
export const generateToken = (user) => {
  if (!user || !user._id) {
    throw new Error("Valid User is required to generate a token.");
  }

  const secret = getJwtSecret();

  return jwt.sign(
    {
      role: user.role
    },
    secret,
    {
      subject: user._id.toString(),
      expiresIn: process.env.JWT_EXPIRES_IN || "1d"
    }
  );
};

// USER LOGIN
export const loginUser = async (email, password) => {
  if (
    typeof email !== "string" ||
    email.trim() === ""
  ) {
    throw new Error("Email is required.");
  }

  if (
    typeof password !== "string" ||
    password === ""
  ) {
    throw new Error("Password is required.");
  }

  // Ensure JWT configuration is available before login.
  getJwtSecret();

  const normalizedEmail = email.trim().toLowerCase();

  // passwordHash has select:false in User model.
  // We explicitly include it for password comparison.
  const user = await User.findOne({
    email: normalizedEmail
  }).select("+passwordHash");

  if (!user) {
    throw new Error("Invalid email or password.");
  }

  if (!user.isActive) {
    throw new Error("User account is inactive.");
  }

  const passwordMatches = await verifyPassword(
    password,
    user.passwordHash
  );

  if (!passwordMatches) {
    throw new Error("Invalid email or password.");
  }

  // Update last login time.
  user.lastLoginAt = new Date();
  await user.save();

  // Generate JWT token.
  const token = generateToken(user);

  // Never return passwordHash to the client.
  const safeUser = user.toObject();
  delete safeUser.passwordHash;

  return {
    token,
    user: safeUser
  };
};
