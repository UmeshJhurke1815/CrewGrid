import {
    approveReplacementPlan,
    applyApprovedReplacementPlan
} from "../services/redistribution/planApprovalService.js";

// Convert service errors into appropriate HTTP responses
const handleControllerError = (res, error) => {
    console.error("Plan approval controller error:", error);

    const message = error.message || "An unexpected error occurred.";

    if (error.code === 11000) {
        return res.status(409).json({
            success: false,
            message: "Another replacement plan has already been approved for this request."
        });
    }

    if (
        message.toLowerCase().includes("not found") ||
        message.toLowerCase().includes("does not exist")
    ) {
        return res.status(404).json({
            success: false,
            message
        });
    }

    if (
        message.toLowerCase().includes("unauthorized") ||
        message.toLowerCase().includes("not authorized") ||
        message.toLowerCase().includes("pod lead")
    ) {
        return res.status(403).json({
            success: false,
            message
        });
    }

    if (
        message.toLowerCase().includes("stale") ||
        message.toLowerCase().includes("already") ||
        message.toLowerCase().includes("cannot be") ||
        message.toLowerCase().includes("must be")
    ) {
        return res.status(409).json({
            success: false,
            message
        });
    }

    return res.status(400).json({
        success: false,
        message
    });
};

// Approve a generated replacement plan
export const approvePlanController = async (req, res) => {
    try {
        const { planId } = req.params;
        const userId = req.user?._id;

        if (!planId) {
            return res.status(400).json({
                success: false,
                message: "Replacement plan ID is required."
            });
        }

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication is required."
            });
        }

        const result = await approveReplacementPlan({
            planId,
            userId
        });

        if (!result?.success) {
            return res.status(409).json({
                success: false,
                message: result?.message || "Replacement plan could not be approved.",
                data: result
            });
        }

        return res.status(200).json({
            success: true,
            message: result.message,
            data: result
        });

    } catch (error) {
        return handleControllerError(res, error);
    }
};

// Apply an approved replacement plan to the roster
export const applyPlanController = async (req, res) => {
    try {
        const { planId } = req.params;
        const userId = req.user?._id;

        if (!planId) {
            return res.status(400).json({
                success: false,
                message: "Replacement plan ID is required."
            });
        }

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication is required."
            });
        }

        const result = await applyApprovedReplacementPlan({
            planId,
            userId
        });

        if (!result?.success) {
            return res.status(409).json({
                success: false,
                message: result?.message || "Replacement plan could not be applied.",
                data: result
            });
        }

        return res.status(200).json({
            success: true,
            message: result.message,
            data: result
        });

    } catch (error) {
        return handleControllerError(res, error);
    }
};