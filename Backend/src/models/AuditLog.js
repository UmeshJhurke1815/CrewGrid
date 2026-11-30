
import mongoose from "mongoose";

const auditLogSchema = new mongoose.Schema(
  {
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    action: {
      type: String,
      enum: [
        "created",
        "updated",
        "deleted",
        "approved",
        "rejected",
        "roster_generated",
        "roster_published",
        "roster_modified",
        "conflict_resolved"
      ],
      required: true
    },

    entityType: {
      type: String,
      required: true,
      trim: true
    },

    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true
    },

    oldValues: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },

    newValues: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },

    description: {
      type: String,
      trim: true,
      default: ""
    }
  },
  {
    timestamps: true
  }
);

auditLogSchema.index({
  entityType: 1,
  entityId: 1,
  createdAt: -1
});

auditLogSchema.index({
  performedBy: 1,
  createdAt: -1
});

const AuditLog = mongoose.model("AuditLog", auditLogSchema);

export default AuditLog;
