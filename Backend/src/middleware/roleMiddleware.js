
const validRoles = ["admin", "pod_lead", "employee"];

// ROLE-BASED AUTHORIZATION
export const authorizeRoles = (...allowedRoles) => {

  // Validate configured roles when middleware is created.
  const invalidRoles = allowedRoles.filter(
    (role) => !validRoles.includes(role)
  );

  if (allowedRoles.length === 0 || invalidRoles.length > 0) {
    throw new Error("Invalid or missing authorization roles.");
  }

  return (req, res, next) => {

    // Authentication must happen before authorization.
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required."
      });
    }

    // Check whether the user's role is allowed.
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to access this resource."
      });
    }

    // User has permission.
    next();
  };
};
