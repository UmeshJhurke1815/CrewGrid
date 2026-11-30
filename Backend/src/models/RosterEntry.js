
import mongoose from "mongoose";

const rosterEntrySchema = new mongoose.Schema(
  {
    rosterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Roster",
      required: true
    },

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

    assignmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Assignment",
      default: null
    },

    workDate: {
      type: Date,
      required: true
    },

    shiftName: {
      type: String,
      required: true,
      trim: true
    },

    startTime: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):[0-5]\d$/
    },

    endTime: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):[0-5]\d$/
    },

    crossesMidnight: {
      type: Boolean
    },

    allocatedHours: {
      type: Number,
      required: true,
      min: 0.01
    },

    allocationType: {
      type: String,
      enum: ["primary", "replacement", "temporary"],
      default: "primary"
    },

    source: {
      type: String,
      enum: ["auto_generated", "manual"],
      default: "auto_generated"
    },

    status: {
      type: String,
      enum: ["scheduled", "cancelled", "completed"],
      default: "scheduled"
    },

    notes: {
      type: String,
      trim: true,
      default: ""
    }
  },
  {
    timestamps: true
  }
);

rosterEntrySchema.index({
  rosterId: 1,
  workDate: 1,
  employeeId: 1
});

rosterEntrySchema.index({
  rosterId: 1,
  brandId: 1,
  processId: 1,
  workDate: 1
});

const RosterEntry = mongoose.model(
  "RosterEntry",
  rosterEntrySchema
);

export default RosterEntry;
