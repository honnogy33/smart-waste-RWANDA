const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const sign = (user) =>
  jwt.sign({ sub: user._id.toString(), role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });

exports.register = async (req, res) => {
  const { fullName, nationalId, phone, password, role, ...rest } = req.body;
  if (!fullName || !nationalId || !phone || !password)
    return res.status(400).json({ error: "Missing required fields" });
  const exists = await User.findOne({ $or: [{ nationalId }, { phone }] });
  if (exists) return res.status(409).json({ error: "User already exists" });
  const passwordHash = await bcrypt.hash(password, 12);
  // First user becomes admin
  const count = await User.countDocuments();
  const finalRole = count === 0 ? "admin" : role === "company" ? "company" : "citizen";
  const user = await User.create({ fullName, nationalId, phone, passwordHash, role: finalRole, ...rest });
  res.status(201).json({ token: sign(user), user: sanitize(user) });
};

exports.login = async (req, res) => {
  const { phone, nationalId, password } = req.body;
  const user = await User.findOne(phone ? { phone } : { nationalId });
  if (!user) return res.status(401).json({ error: "Invalid credentials" });
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return res.status(401).json({ error: "Invalid credentials" });
  res.json({ token: sign(user), user: sanitize(user) });
};

const sanitize = (u) => ({
  id: u._id, fullName: u.fullName, nationalId: u.nationalId, phone: u.phone, email: u.email,
  role: u.role, province: u.province, district: u.district, sector: u.sector,
  cell: u.cell, village: u.village, houseNumber: u.houseNumber, ecoPoints: u.ecoPoints,
});
exports.sanitize = sanitize;
