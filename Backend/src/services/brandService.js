
import { Brand } from "../models/index.js";

// Validate country code
const validateCountry = (country) => {
  if (typeof country !== "string" || !/^[A-Za-z]{2}$/.test(country.trim())) {
    throw new Error("Invalid country code provided.");
  }
};

// Validate region
const validateRegion = (region) => {
  if (
    region !== null &&
    region !== undefined &&
    (typeof region !== "string" || !region.trim())
  ) {
    throw new Error("Invalid region provided.");
  }
};


// Create a new Brand
export const createBrand = async (brandData) => {

  // Step 1: Check duplicate Brand code
  const existingBrand = await Brand.findOne({
    brandCode: brandData.brandCode
  });

  if (existingBrand) {
    throw new Error("Brand code already exists.");
  }

  // Step 2: Validate country
  if (brandData.country !== undefined) {
    validateCountry(brandData.country);
  }

  // Step 3: Validate region
  if (brandData.region !== undefined) {
    validateRegion(brandData.region);
  }

  // Step 4: Validate timezone
  if (brandData.timezone) {
    try {
      new Intl.DateTimeFormat("en-US", {
        timeZone: brandData.timezone
      });
    } catch {
      throw new Error("Invalid timezone provided.");
    }
  }

  // Step 5: Normalize country and region
  const normalizedBrandData = {
    ...brandData,
    ...(brandData.country && {
      country: brandData.country.trim().toUpperCase()
    }),
    ...(typeof brandData.region === "string" && {
      region: brandData.region.trim().toUpperCase()
    })
  };

  // Step 6: Create Brand
  const brand = await Brand.create(normalizedBrandData);

  return brand;
};


// Get all Brands
export const getAllBrands = async () => {

  return await Brand.find()
    .sort({ createdAt: -1 });
};


// Get Brand by ID
export const getBrandById = async (brandId) => {

  const brand = await Brand.findById(brandId);

  if (!brand) {
    throw new Error("Brand not found.");
  }

  return brand;
};


// Update Brand
export const updateBrand = async (brandId, updateData) => {

  // Step 1: Find Brand
  const brand = await Brand.findById(brandId);

  if (!brand) {
    throw new Error("Brand not found.");
  }

  // Step 2: Check duplicate Brand code if changed
  if (updateData.brandCode) {

    const existingBrand = await Brand.findOne({
      brandCode: updateData.brandCode,
      _id: { $ne: brandId }
    });

    if (existingBrand) {
      throw new Error("Brand code already exists.");
    }
  }

  // Step 3: Validate country if changed
  if (updateData.country !== undefined) {
    validateCountry(updateData.country);
    updateData.country = updateData.country.trim().toUpperCase();
  }

  // Step 4: Validate region if changed
  if (updateData.region !== undefined) {
    validateRegion(updateData.region);

    if (typeof updateData.region === "string") {
      updateData.region = updateData.region.trim().toUpperCase();
    }
  }

  // Step 5: Validate timezone if changed
  if (updateData.timezone) {
    try {
      new Intl.DateTimeFormat("en-US", {
        timeZone: updateData.timezone
      });
    } catch {
      throw new Error("Invalid timezone provided.");
    }
  }

  // Step 6: Apply updated values
  Object.assign(brand, updateData);

  // Step 7: Save updated Brand
  await brand.save();

  return brand;
};


// Deactivate Brand
export const deactivateBrand = async (brandId) => {

  const brand = await Brand.findById(brandId);

  if (!brand) {
    throw new Error("Brand not found.");
  }

  brand.isActive = false;

  await brand.save();

  return brand;
};
