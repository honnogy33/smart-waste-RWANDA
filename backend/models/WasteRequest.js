const mongoose = require("mongoose");

const wasteRequestSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    fullName: String,
    phone: String,
    province: String,
    district: { type: String, index: true },
    sector: String,
    wasteTypes: [{ type: String }],
    description: String,
    scheduledDate: Date,
    timeSlot: String,
    status: { type: String, enum: ["Pending", "Scheduled", "In Progress", "Completed"], default: "Pending", index: true },
    company: { type: mongoose.Schema.Types.ObjectId, ref: "Company", default: null },
    collector: String,
  },
  { timestamps: true }
);

module.exports = mongoose.model("WasteRequest", wasteRequestSchema);
