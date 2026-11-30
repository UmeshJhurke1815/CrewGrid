
import mongoose from "mongoose";

const publicHolidaySchema = new mongoose.Schema(
  {
    holidayName: {
      type: String,
      required: true,
      trim: true
    },

    holidayDate: {
      type: Date,
      required: true
    },

    country: {
      type: String,
      required: true,
      trim: true,
      uppercase: true
    },

    region: {
      type: String,
      trim: true,
      default: null
    },

    description: {
      type: String,
      trim: true,
      default: ""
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

publicHolidaySchema.index(
  { holidayDate: 1, country: 1, region: 1 },
  { unique: true }
);

const PublicHoliday = mongoose.model(
  "PublicHoliday",
  publicHolidaySchema
);

export default PublicHoliday;
