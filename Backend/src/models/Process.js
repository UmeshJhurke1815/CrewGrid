
import mongoose from "mongoose";

const processSchema = new mongoose.Schema(
  {
    processName: {
      type: String,
      required: true,
      trim: true
    },

    processCode: {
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

    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

const Process = mongoose.model("Process", processSchema);

export default Process;
