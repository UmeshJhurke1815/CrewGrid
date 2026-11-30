
// GET CURRENT LOGGED-IN USER
export const getCurrentUser = (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      message: "User details retrieved successfully.",
      data: {
        user: req.user
      }
    });

  } catch (error) {
    console.error("Get Current User Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve user details."
    });
  }
};

// ADMIN-ONLY TEST CONTROLLER
export const getAdminDashboard = (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Welcome to the Admin Dashboard.",
    data: {
      role: req.user.role
    }
  });
};

// POD LEAD-ONLY TEST CONTROLLER
export const getPodLeadDashboard = (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Welcome to the Pod Lead Dashboard.",
    data: {
      role: req.user.role
    }
  });
};
