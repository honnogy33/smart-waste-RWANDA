/**
 * Minimal *123# USSD gateway entrypoint.
 * Compatible with most African telco USSD aggregators (Africa's Talking style):
 *   POST /api/ussd  body: { sessionId, phoneNumber, text }
 *   Response: plain text starting with "CON " (continue) or "END " (terminate)
 */
const router = require("express").Router();
const User = require("../models/User");
const WasteRequest = require("../models/WasteRequest");

router.post("/", async (req, res) => {
  const { phoneNumber, text = "" } = req.body;
  const steps = text.split("*").filter(Boolean);
  res.set("Content-Type", "text/plain");

  if (steps.length === 0) {
    return res.send("CON Welcome to Smart Waste Rwanda\n1. Report waste\n2. Check status\n3. Book collection\n0. Exit");
  }

  const user = await User.findOne({ phone: phoneNumber });

  if (steps[0] === "1") {
    if (steps.length === 1) return res.send("CON Choose waste type:\n1. Plastic\n2. Organic\n3. Mixed\n4. E-Waste");
    const map = { "1": "Plastic", "2": "Organic", "3": "Mixed", "4": "E-Waste" };
    const t = map[steps[1]];
    if (t && user) {
      await WasteRequest.create({
        user: user._id, fullName: user.fullName, phone: user.phone,
        province: user.province, district: user.district, sector: user.sector,
        wasteTypes: [t], description: "Submitted via USSD",
      });
      return res.send(`END ${t} pickup requested. We'll call you shortly.`);
    }
    return res.send("END Could not submit. Please register first.");
  }

  if (steps[0] === "2") {
    if (!user) return res.send("END No account found for this number.");
    const last = await WasteRequest.findOne({ user: user._id }).sort({ createdAt: -1 });
    if (!last) return res.send("END No requests on file.");
    return res.send(`END Latest request ${last._id.toString().slice(-6).toUpperCase()} is ${last.status}.`);
  }

  if (steps[0] === "3") {
    if (steps.length === 1) return res.send("CON Confirm pickup tomorrow morning?\n1. Yes\n2. No");
    if (steps[1] === "1" && user) {
      const tomorrow = new Date(Date.now() + 86400000);
      await WasteRequest.create({
        user: user._id, fullName: user.fullName, phone: user.phone,
        province: user.province, district: user.district, sector: user.sector,
        wasteTypes: ["Mixed"], scheduledDate: tomorrow, timeSlot: "Morning (8:00 - 12:00)",
        status: "Scheduled",
      });
      return res.send("END Pickup booked for tomorrow morning.");
    }
    return res.send("END Booking cancelled.");
  }

  if (steps[0] === "0") return res.send("END Goodbye.");
  res.send("END Invalid choice.");
});

module.exports = router;
