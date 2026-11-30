
import {
  createBrand,
  getAllBrands,
  getBrandById,
  updateBrand,
  deactivateBrand
} from "../services/brandService.js";

import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";

// Convert known Brand service errors into HTTP errors.
const handleBrandError = (error) => {
  if (error.message === "Brand not found.") {
    throw new ApiError(404, error.message, {
      code: "BRAND_NOT_FOUND"
    });
  }

  if (error.message === "Brand code already exists.") {
    throw new ApiError(409, error.message, {
      code: "DUPLICATE_BRAND_CODE"
    });
  }

  if (
    error.message === "Invalid country code provided." ||
    error.message === "Invalid region provided." ||
    error.message === "Invalid timezone provided."
  ) {
    throw new ApiError(400, error.message, {
      code: "INVALID_BRAND_DATA"
    });
  }

  throw error;
};

// CREATE BRAND
export const createBrandController = asyncHandler(
  async (req, res) => {
    try {
      const brand = await createBrand(req.body);

      return res.status(201).json({
        success: true,
        message: "Brand created successfully.",
        data: brand
      });
    } catch (error) {
      handleBrandError(error);
    }
  }
);

// GET ALL BRANDS
export const getAllBrandsController = asyncHandler(
  async (req, res) => {
    const brands = await getAllBrands();

    return res.status(200).json({
      success: true,
      count: brands.length,
      data: brands
    });
  }
);

// GET BRAND BY ID
export const getBrandByIdController = asyncHandler(
  async (req, res) => {
    try {
      const brand = await getBrandById(req.params.brandId);

      return res.status(200).json({
        success: true,
        data: brand
      });
    } catch (error) {
      handleBrandError(error);
    }
  }
);

// UPDATE BRAND
export const updateBrandController = asyncHandler(
  async (req, res) => {
    try {
      const brand = await updateBrand(
        req.params.brandId,
        req.body
      );

      return res.status(200).json({
        success: true,
        message: "Brand updated successfully.",
        data: brand
      });
    } catch (error) {
      handleBrandError(error);
    }
  }
);

// DEACTIVATE BRAND
export const deactivateBrandController = asyncHandler(
  async (req, res) => {
    try {
      const brand = await deactivateBrand(req.params.brandId);

      return res.status(200).json({
        success: true,
        message: "Brand deactivated successfully.",
        data: brand
      });
    } catch (error) {
      handleBrandError(error);
    }
  }
);
