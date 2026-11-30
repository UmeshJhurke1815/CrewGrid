
import mongoose from "mongoose";

const availabilitySchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: true
    },

    availabilityType: {
      type: String,
      enum: ["weekly_off", "leave", "comp_off", "unavailable"],
      required: true
    },

    daysOfWeek: {
      type: [Number],
      default: [],
      validate: {
        validator: function (days) {
          if (this.availabilityType !== "weekly_off") {
            return days.length === 0;
          }

          return (
            days.length > 0 &&
            days.every(
              (day) =>
                Number.isInteger(day) &&
                day >= 0 &&
                day <= 6
            ) &&
            new Set(days).size === days.length
          );
        },
        message: "Weekly off days must be unique numbers from 0 to 6."
      }
    },

    startDate: {
      type: Date,
      required: true
    },

    endDate: {
      type: Date,
      required: true,
      validate: {
        validator: function (endDate) {
          return endDate >= this.startDate;
        },
        message: "End date cannot be earlier than start date."
      }
    },

    isFullDay: {
      type: Boolean,
      default: true
    },

    startTime: {
      type: String,
      default: null,
      required: function () {
        return !this.isFullDay;
      },
      match: /^([01]\d|2[0-3]):[0-5]\d$/
    },

    endTime: {
      type: String,
      default: null,
      required: function () {
        return !this.isFullDay;
      },
      match: /^([01]\d|2[0-3]):[0-5]\d$/,
      validate: {
        validator: function (endTime) {
          if (this.isFullDay || !endTime || !this.startTime) {
            return true;
          }

          const startMinutes =
            Number(this.startTime.split(":")[0]) * 60 +
            Number(this.startTime.split(":")[1]);

          const endMinutes =
            Number(endTime.split(":")[0]) * 60 +
            Number(endTime.split(":")[1]);

          return endMinutes > startMinutes;
        },
        message: "End time must be later than start time."
      }
    },

    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "cancelled"],
      default: "pending"
    },

    reason: {
      type: String,
      trim: true,
      default: ""
    },

    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    // Approval is intentionally not rolled back if asynchronous Engine 2
    // processing cannot complete.  Persist the resulting error so API clients
    // can distinguish an approved request from a successfully redistributed one.
    redistributionError: {
      type: String,
      default: null
    }
  },
  {
    timestamps: true
  }
);

availabilitySchema.index({
  employeeId: 1,
  startDate: 1,
  endDate: 1,
  status: 1
});

const Availability = mongoose.model(
  "Availability",
  availabilitySchema
);

export default Availability;
