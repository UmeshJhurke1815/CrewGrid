
import mongoose from "mongoose";

const assignmentSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: true
    },

    brandId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Brand",
      required: true
    },

    processId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Process",
      required: true
    },

    allocationPercentage: {
      type: Number,
      required: true,
      min: 1,
      max: 100
    },

    assignmentType: {
      type: String,
      enum: ["primary", "backup"],
      default: "primary"
    },

    effectiveFrom: {
      type: Date,
      required: true
    },

    effectiveUntil: {
      type: Date,
      default: null,
      validate: {
        validator: function (value) {
          return !value || value >= this.effectiveFrom;
        },
        message: "Effective until must be after or equal to effective from."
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

const Assignment = mongoose.model(
  "Assignment",
  assignmentSchema
);

export default Assignment;
