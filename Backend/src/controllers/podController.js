
import {
    createPod,
    getAllPods,
    getPodById,
    updatePod,
    deactivatePod
} from "../services/podService.js";

import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";

const handlePodError = (error) => {
    if (error.message === "Pod not found.") {
        throw new ApiError(404, error.message, { code: "POD_NOT_FOUND" });
    } else if (
        error.message === "Pod Lead employee does not exist." ||
        error.message === "New Pod Lead employee does not exist."
    ) {
        throw new ApiError(404, error.message, {
            code: "RELATED_RESOURCE_NOT_FOUND"
        });
    } else if (
        error.message === "Pod code already exists." ||
        error.message === "Pod name already exists."
    ) {
        throw new ApiError(409, error.message, { code: "DUPLICATE_POD" });
    } else if (
        error.message.includes("inactive") ||
        error.message.includes("already belongs")
    ) {
        throw new ApiError(409, error.message, {
            code: "POD_RELATIONSHIP_CONFLICT"
        });
    }

    throw error;
};

export const createPodController = asyncHandler(async (req, res) => {
    try {
        const pod = await createPod(req.body);

        res.status(201).json({
            success: true,
            message: "Pod created successfully.",
            data: pod
        });
    } catch (error) {
        handlePodError(error);
    }
});

export const getAllPodsController = asyncHandler(async (req, res) => {
    const pods = await getAllPods();

    res.status(200).json({
        success: true,
        count: pods.length,
        data: pods
    });
});

export const getPodByIdController = asyncHandler(async (req, res) => {
    try {
        const pod = await getPodById(req.params.podId);

        res.status(200).json({
            success: true,
            data: pod
        });
    } catch (error) {
        handlePodError(error);
    }
});

export const updatePodController = asyncHandler(async (req, res) => {
    try {
        const pod = await updatePod(req.params.podId, req.body);

        res.status(200).json({
            success: true,
            message: "Pod updated successfully.",
            data: pod
        });
    } catch (error) {
        handlePodError(error);
    }
});

export const deactivatePodController = asyncHandler(async (req, res) => {
    try {
        const pod = await deactivatePod(req.params.podId);

        res.status(200).json({
            success: true,
            message: "Pod deactivated successfully.",
            data: pod
        });
    } catch (error) {
        handlePodError(error);
    }
});
