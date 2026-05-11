const router = require("express").Router();
const { requireAuth } = require("../middleware/auth");
const { sanitize } = require("../controllers/authController");

router.get("/me", requireAuth, (req, res) => res.json(sanitize(req.user)));

module.exports = router;
