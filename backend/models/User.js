const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true },
    nationalId: { type: String, required: true, unique: true, index: true },
    phone: { type: String, required: true, unique: true, index: true },
    email: String,
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["citizen", "company", "admin"], default: "citizen" },
    province: String,
    district: String,
    sector: String,
    cell: String,
    village: String,
    houseNumber: String,
    ecoPoints: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);
