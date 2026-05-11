const mongoose = require("mongoose");

const companySchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    name: { type: String, required: true },
    phone: { type: String, required: true },
    district: { type: String, required: true },
    sector: String,
  },
  { timestamps: true }
);

module.exports = mongoose.model("Company", companySchema);
