const router = require("express").Router();
const { requireAuth } = require("../middleware/auth");
const Payment = require("../models/Payment");

// List own payments
router.get("/", requireAuth, async (req, res) => {
  const filter = req.user.role === "admin" ? {} : { user: req.user._id };
  res.json(await Payment.find(filter).sort({ createdAt: -1 }));
});

// Simulate Mobile Money payment
router.post("/", requireAuth, async (req, res) => {
  const p = await Payment.create({ ...req.body, user: req.user._id });
  // Simulate MoMo confirmation after 2s
  setTimeout(async () => {
    p.status = "paid";
    await p.save();
  }, 2000);
  res.status(201).json(p);
});

module.exports = router;
