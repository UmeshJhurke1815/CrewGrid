
import mongoose from "mongoose";

// Reusable shift structure
const shiftSchema = new mongoose.Schema(
  {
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
      type: Boolean,
      default: false
    }
  },
  { _id: false }
);

const operatingRuleSchema = new mongoose.Schema(
  {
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

    operatingDays: {
      type: [Number],
      required: true,
      validate: {
        validator: function (days) {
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
        message: "Operating days must be unique numbers from 0 to 6."
      }
    },

    operatesOnPublicHolidays: {
      type: Boolean,
      default: false
    },

    shifts: {
      type: [shiftSchema],
      required: true,
      validate: {
        validator: function (shifts) {
          return (
            shifts.length > 0 &&
            new Set(
              shifts.map((shift) =>
                String(shift.shiftName || "").trim().toLowerCase()
              )
            ).size === shifts.length
          );
        },
        message: "At least one shift is required and shift names must be unique."
      }
    },


    staffingRequirements: {
      type: [
        {
          dayOfWeek: {
            type: Number,
            min: 0,
            max: 6,
            required: true
          },

          shiftName: {
            type: String,
            required: true,
            trim: true
          },

          minimumEmployees: {
            type: Number,
            required: true,
            min: 1,
            validate: Number.isInteger
          }
        }
      ],

      validate: {
        validator: function (requirements) {
          return requirements.every((requirement) => {
            const isOperatingDay = this.operatingDays.includes(
              requirement.dayOfWeek
            );

            const shiftExists = this.shifts.some(
              (shift) =>
                shift.shiftName.toLowerCase() ===
                requirement.shiftName.toLowerCase()
            );

            return isOperatingDay && shiftExists;
          });
        },

        message: "Staffing requirements must use operating days and existing shifts."
      }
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

// One operating rule per brand-process combination
operatingRuleSchema.index(
  { brandId: 1, processId: 1 },
  { unique: true }
);

const OperatingRule = mongoose.model(
  "OperatingRule",
  operatingRuleSchema
);

export default OperatingRule;
