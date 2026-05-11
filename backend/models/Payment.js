const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    request: { type: mongoose.Schema.Types.ObjectId, ref: "WasteRequest" },
    amount: { type: Number, required: true },
    method: { type: String, enum: ["MTN MoMo", "Airtel Money", "Cash"], required: true },
    phone: String,
    status: { type: String, enum: ["pending", "paid", "failed"], default: "pending" },
    reference: { type: String, default: () => "PAY-" + Math.random().toString(36).slice(2, 10).toUpperCase() },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Payment", paymentSchema);
