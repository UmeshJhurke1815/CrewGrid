
import mongoose from "mongoose";

const rosterSchema = new mongoose.Schema(
  {
    rosterName: {
      type: String,
      required: true,
      trim: true
    },

    month: {
      type: Number,
      required: true,
      min: 1,
      max: 12
    },

    year: {
      type: Number,
      required: true,
      min: 2000
    },

    periodStart: {
      type: Date,
      required: true
    },

    periodEnd: {
      type: Date,
      required: true,
      validate: {
        validator: function (value) {
          if (!this.periodStart || !value) {
            return true;
          }

          const start = this.periodStart;
          const end = value;

          const startYear = start.getUTCFullYear();
          const startMonth = start.getUTCMonth() + 1;

          const endYear = end.getUTCFullYear();
          const endMonth = end.getUTCMonth() + 1;

          const lastDay = new Date(
            Date.UTC(this.year, this.month, 0)
          ).getUTCDate();

          return (
            startYear === this.year &&
            startMonth === this.month &&
            start.getUTCDate() === 1 &&
            endYear === this.year &&
            endMonth === this.month &&
            end.getUTCDate() === lastDay &&
            end >= start
          );
        },
        message: "Roster dates must cover the specified complete month."
      }
    },

    status: {
      type: String,
      enum: ["draft", "published", "archived"],
      default: "draft"
    },

    // Version identifies a generated monthly roster; revision tracks edits to its entries.
    version: {
      type: Number,
      default: 1,
      min: 1
    },

    revision: {
      type: Number,
      default: 1,
      min: 1
    },

    generatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    publishedAt: {
      type: Date,
      default: null
    },

    // This is deliberately stored on the roster so a browser can reconnect or
    // refresh while the generator is running and still show its real stage.
    generationProgress: {
      state: { type: String, enum: ["idle", "running", "completed", "failed"], default: "idle" },
      percent: { type: Number, default: 0, min: 0, max: 100 },
      stage: { type: String, default: "Ready to generate" },
      updatedAt: { type: Date, default: null }
    }
  },
  {
    timestamps: true
  }
);

// Ensure each roster version is unique for a given month and year
rosterSchema.index(
  { month: 1, year: 1, version: 1 },
  { unique: true }
);

const Roster = mongoose.model("Roster", rosterSchema);

export default Roster;
