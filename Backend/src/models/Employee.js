
import mongoose from "mongoose";

const employeeSchema = new mongoose.Schema(
  {
    employeeCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true
    },

    fullName: {
      type: String,
      required: true,
      trim: true
    },

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    podId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Pod",
      default: null
    },

    processCapabilities: [
      {
        process: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Process",
          required: true
        },

        proficiency: {
          type: String,
          enum: ["basic", "intermediate", "advanced"],
          default: "intermediate"
        }
      }
    ],

    maxDailyHours: {
      type: Number,
      default: 8,
      min: 0,
      max: 24
    },

    maxWeeklyHours: {
      type: Number,
      default: 40,
      min: 0,
      max: 168
    },

    employmentStatus: {
      type: String,
      enum: ["active", "inactive"],
      default: "active"
    },

    timezone: {
      type: String,
      default: "Asia/Kolkata"
    },

    joiningDate: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true
  }
);

employeeSchema.index(
  { userId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      userId: { $type: "objectId" }
    }
  }
);
const Employee = mongoose.model("Employee", employeeSchema);

export default Employee;
