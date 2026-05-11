/**
 * Smart Waste Rwanda — Express + MongoDB backend
 * Self-hostable alternative to the managed Lovable Cloud backend used by the React frontend.
 *
 * Run: npm install && cp .env.example .env && npm run dev
 */
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const morgan = require("morgan");
const mongoose = require("mongoose");

const authRoutes = require("./routes/auth");
const userRoutes = require("./routes/users");
const requestRoutes = require("./routes/requests");
const companyRoutes = require("./routes/companies");
const paymentRoutes = require("./routes/payments");
const notifRoutes = require("./routes/notifications");
const ussdRoutes = require("./routes/ussd");

const app = express();
app.use(cors({ origin: process.env.CORS_ORIGIN || "*" }));
app.use(express.json({ limit: "1mb" }));
app.use(morgan("dev"));

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "smart-waste-rwanda" }));
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/requests", requestRoutes);
app.use("/api/companies", companyRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/notifications", notifRoutes);
app.use("/api/ussd", ussdRoutes);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || "Server error" });
});

const PORT = process.env.PORT || 5000;
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    app.listen(PORT, () => console.log(`✅ API on http://localhost:${PORT}`));
  })
  .catch((e) => {
    console.error("❌ MongoDB connection failed:", e.message);
    process.exit(1);
  });
