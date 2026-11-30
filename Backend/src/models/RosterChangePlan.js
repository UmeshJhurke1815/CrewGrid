
import mongoose from "mongoose";

// Stores a proposed replacement allocation
const proposedAllocationSchema = new mongoose.Schema(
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
      required: true
    },

    startTime: {
      type: String,
      required: true
    },

    endTime: {
      type: String,
      required: true
    },

    crossesMidnight: {
      type: Boolean
    },

    allocatedHours: {
      type: Number,
      required: true,
      min: 0
    },

    allocationType: {
      type: String,
      enum: ["primary", "replacement", "temporary"],
      default: "replacement"
    }
  },
  { _id: false }
);

// Describes one proposed change to the existing roster
const planChangeSchema = new mongoose.Schema(
  {
    action: {
      type: String,
      enum: ["replace", "add", "remove"],
      required: true
    },

    // Existing roster entry being changed, if applicable
    rosterEntryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "RosterEntry",
      default: null
    },

    // New allocation for replace/add actions
    newAllocation: {
      type: proposedAllocationSchema,
      default: null
    },

    reason: {
      type: String,
      trim: true,
      default: ""
    }
  },
  { _id: false }
);

// Snapshot of a conflict found while generating the plan
const planConflictSchema = new mongoose.Schema(
  {
    conflictType: {
      type: String,
      required: true
    },

    severity: {
      type: String,
      enum: ["critical", "high", "medium", "low"],
      required: true
    },

    description: {
      type: String,
      required: true
    },

    suggestedResolution: {
      type: String,
      default: ""
    }
  },
  { _id: false }
);

const rosterChangePlanSchema = new mongoose.Schema(
  {
    // The request for which this plan was generated
    changeRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "RosterChangeRequest",
      required: true
    },

    // The roster this plan proposes to modify
    rosterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Roster",
      required: true
    },

    planName: {
      type: String,
      required: true,
      trim: true
    },

    description: {
      type: String,
      trim: true,
      default: ""
    },

    // Proposed changes; these are not applied immediately
    changes: {
      type: [planChangeSchema],
      default: []
    },

    // Conflicts identified during plan generation
    conflicts: {
      type: [planConflictSchema],
      default: []
    },

    // Slots that could not be filled by this plan
    unfilledSlots: {
      type: [mongoose.Schema.Types.Mixed],
      default: []
    },

    // Overall plan evaluation score
    score: {
      type: Number,
      default: 0
    },

    // Rank among plans generated for the same request
    rank: {
      type: Number,
      min: 1,
      default: null
    },

    isRecommended: {
      type: Boolean,
      default: false
    },

    // Roster version when this plan was generated
    rosterVersionAtGeneration: {
      type: Number,
      required: true
    },

    rosterRevisionAtGeneration: {
      type: Number,
      required: true,
      min: 1
    },

    status: {
      type: String,
      enum: [
        "generated",
        "recommended",
        "approved",
        "rejected",
        "applied",
        "stale",
        "invalid"
      ],
      default: "generated"
    },

    // Pod lead approval details
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    approvedAt: {
      type: Date,
      default: null
    },

    // Application details
    appliedAt: {
      type: Date,
      default: null
    },

    appliedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    }
  },
  {
    timestamps: true
  }
);

// Find all plans generated for a particular request
rosterChangePlanSchema.index({
  changeRequestId: 1,
  status: 1
});

// A change request may have only one approved alternative at a time.
rosterChangePlanSchema.index(
  { changeRequestId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "approved" }
  }
);

// Find plans belonging to a roster
rosterChangePlanSchema.index({
  rosterId: 1,
  createdAt: -1
});

const RosterChangePlan = mongoose.model(
  "RosterChangePlan",
  rosterChangePlanSchema
);

export default RosterChangePlan;
