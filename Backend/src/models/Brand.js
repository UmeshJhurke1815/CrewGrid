
import mongoose from "mongoose";

const brandSchema = new mongoose.Schema(
  {
    brandName: {
      type: String,
      required: true,
      trim: true
    },

    brandCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true
    },

    description: {
      type: String,
      trim: true,
      default: ""
    },

    country: {
      type: String,
      required: true,
      default: "IN",
      trim: true,
      uppercase: true,
      validate: {
        validator: function (value) {
          return /^[A-Z]{2}$/.test(value);
        },
        message: "Country must be a valid two-letter ISO country code."
      }
    },

    region: {
      type: String,
      default: null,
      trim: true,
      uppercase: true
    },

    timezone: {
      type: String,
      default: "Asia/Kolkata",
      validate: {
        validator: function (value) {
          if (typeof value !== "string" || !value.trim()) {
            return false;
          }

          try {
            new Intl.DateTimeFormat("en-US", {
              timeZone: value
            });

            return true;
          } catch {
            return false;
          }
        },
        message: "Please provide a valid timezone."
      }
    },

    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

const Brand = mongoose.model("Brand", brandSchema);

export default Brand;
