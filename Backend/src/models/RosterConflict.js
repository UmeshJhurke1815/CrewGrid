
import mongoose from "mongoose";

const rosterConflictSchema = new mongoose.Schema(
  {
    rosterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Roster",
      required: true
    },

    conflictType: {
      type: String,
      enum: [
        "coverage_gap",
        "insufficient_staffing",
        "employee_unavailable",
        "shift_overlap",
        "capacity_exceeded",
        "weekly_off_violation",
        "preference_violation"
      ],
      required: true
    },

    severity: {
      type: String,
      enum: ["critical", "high", "medium", "low"],
      required: true
    },

    constraintType: {
      type: String,
      enum: ["hard", "soft"],
      required: true
    },

    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      default: null
    },

    brandId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Brand",
      default: null
    },

    processId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Process",
      default: null
    },

    rosterEntryIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "RosterEntry"
      }
    ],

    conflictDate: {
      type: Date,
      required: true
    },

    description: {
      type: String,
      required: true,
      trim: true
    },

    suggestedResolution: {
      type: String,
      trim: true,
      default: ""
    },

    status: {
      type: String,
      enum: [
        "open",
        "under_review",
        "resolved",
        "unresolved",
        "ignored"
      ],
      default: "open"
    },

    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    resolvedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

rosterConflictSchema.index({
  rosterId: 1,
  status: 1,
  conflictDate: 1
});

rosterConflictSchema.pre("validate", function () {
  if (
    this.status === "resolved" &&
    (!this.resolvedBy || !this.resolvedAt)
  ) {
    this.invalidate(
      "resolvedBy",
      "Resolved conflicts must have a resolver and resolution date."
    );
  }
});

const RosterConflict = mongoose.model(
  "RosterConflict",
  rosterConflictSchema
);

export default RosterConflict;
