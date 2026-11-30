
import mongoose from "mongoose";

const podSchema = new mongoose.Schema(
  {
    podName: {
      type: String,
      required: true,
      trim: true
    },

    podCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true
    },

    podLeadId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: true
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

const Pod = mongoose.model("Pod", podSchema);

export default Pod;
