const router = require("express").Router();
const { requireAuth } = require("../middleware/auth");
const Notification = require("../models/Notification");

router.get("/", requireAuth, async (req, res) => {
  res.json(await Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50));
});

router.patch("/read-all", requireAuth, async (req, res) => {
  await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
  res.json({ ok: true });
});

module.exports = router;
