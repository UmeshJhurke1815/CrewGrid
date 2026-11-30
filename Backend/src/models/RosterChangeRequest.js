
import mongoose from "mongoose";

const rosterChangeRequestSchema = new mongoose.Schema(
  {
    // The roster that needs to be changed
    rosterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Roster",
      required: true
    },

    // What caused the roster change?
    changeType: {
      type: String,
      enum: [
        "availability_approved",
        "employee_unavailable",
        "manual_roster_change",
        "employee_added",
        "assignment_changed",
        "process_changed"
      ],
      required: true
    },

    // If the change was triggered by an approved leave/availability
    sourceAvailabilityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Availability",
      default: null
    },

    // Existing roster entries that may need replacement
    affectedEntryIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "RosterEntry"
      }
    ],

    // Employees whose roster assignments are affected
    affectedEmployeeIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Employee"
      }
    ],

    // User who triggered the change (if applicable)
    triggeredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    // Whether the request was created automatically or manually
    triggerSource: {
      type: String,
      enum: ["system", "user"],
      default: "system"
    },

    // Explanation of why this change is required
    reason: {
      type: String,
      trim: true,
      required: true
    },

    // Current processing stage of this request
    status: {
      type: String,
      enum: [
        "pending",
        "processing",
        "plans_generated",
        "no_valid_plan",
        "completed",
        "failed",
        "cancelled"
      ],
      default: "pending"
    },

    // When automatic redistribution processing begins
    processingStartedAt: {
      type: Date,
      default: null
    },

    // When processing finishes
    processedAt: {
      type: Date,
      default: null
    },

    // Stores an error message if processing fails
    failureReason: {
      type: String,
      default: null
    },

    // Additional information related to a particular change
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    }
  },
  {
    timestamps: true
  }
);

// Find change requests belonging to a roster
rosterChangeRequestSchema.index({
  rosterId: 1,
  status: 1,
  createdAt: -1
});

// Find requests triggered by a particular availability record
rosterChangeRequestSchema.index({
  sourceAvailabilityId: 1
});

rosterChangeRequestSchema.index(
  {
    sourceAvailabilityId: 1,
    rosterId: 1
  },
  {
    unique: true,
    partialFilterExpression: {
      sourceAvailabilityId: { $type: "objectId" }
    }
  }
);


const RosterChangeRequest = mongoose.model(
  "RosterChangeRequest",
  rosterChangeRequestSchema
);

export default RosterChangeRequest;
