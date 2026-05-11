const router = require("express").Router();
const { requireAuth, requireRole } = require("../middleware/auth");
const Company = require("../models/Company");

router.get("/", requireAuth, async (_req, res) => {
  res.json(await Company.find().sort({ createdAt: -1 }));
});

router.post("/", requireAuth, requireRole("admin"), async (req, res) => {
  const c = await Company.create(req.body);
  res.status(201).json(c);
});

module.exports = router;
