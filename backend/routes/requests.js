const router = require("express").Router();
const { requireAuth, requireRole } = require("../middleware/auth");
const WasteRequest = require("../models/WasteRequest");
const Notification = require("../models/Notification");
const Company = require("../models/Company");

// LIST — citizens see own, companies see assigned, admin sees all
router.get("/", requireAuth, async (req, res) => {
  let filter = { user: req.user._id };
  if (req.user.role === "admin") filter = {};
  if (req.user.role === "company") {
    const cos = await Company.find({ owner: req.user._id }).select("_id");
    filter = { company: { $in: cos.map((c) => c._id) } };
  }
  const list = await WasteRequest.find(filter).sort({ createdAt: -1 }).limit(200);
  res.json(list);
});

// CREATE
router.post("/", requireAuth, async (req, res) => {
  const r = await WasteRequest.create({
    user: req.user._id, fullName: req.user.fullName, phone: req.user.phone,
    province: req.user.province, district: req.user.district, sector: req.user.sector,
    ...req.body,
    status: req.body.scheduledDate ? "Scheduled" : "Pending",
  });
  await Notification.create({
    user: req.user._id,
    title: "Request received",
    message: `Your request ${r._id.toString().slice(-6).toUpperCase()} has been received.`,
  });
  res.status(201).json(r);
});

// UPDATE — admin or assigned company
router.patch("/:id", requireAuth, async (req, res) => {
  const r = await WasteRequest.findById(req.params.id);
  if (!r) return res.status(404).json({ error: "Not found" });

  const isAdmin = req.user.role === "admin";
  const isAssignedCompany =
    req.user.role === "company" &&
    r.company &&
    (await Company.exists({ _id: r.company, owner: req.user._id }));

  if (!isAdmin && !isAssignedCompany) return res.status(403).json({ error: "Forbidden" });

  const allowed = ["status", "company", "collector", "scheduledDate", "timeSlot"];
  for (const k of allowed) if (k in req.body) r[k] = req.body[k];
  await r.save();
  // Notify citizen
  await Notification.create({
    user: r.user,
    title: "Pickup update",
    message: `Your request ${r._id.toString().slice(-6).toUpperCase()} is now ${r.status}.`,
  });
  res.json(r);
});

module.exports = router;
