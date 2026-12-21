const { ensureAdmin } = require("./authorization");

const buildAnalyticsOverview = (db, currentUser) => {
  ensureAdmin(currentUser, "Administrator access");

  const citizens = db.prepare("SELECT COUNT(*) AS total FROM users WHERE role = 'citizen'").get().total;
  const totalRequests = db.prepare("SELECT COUNT(*) AS total FROM waste_requests").get().total;
  const pendingReports = db.prepare("SELECT COUNT(*) AS total FROM waste_requests WHERE status = 'Pending'").get().total;
  const scheduledReports = db.prepare("SELECT COUNT(*) AS total FROM waste_requests WHERE status = 'Scheduled'").get().total;
  const completedReports = db.prepare("SELECT COUNT(*) AS total FROM waste_requests WHERE status = 'Completed'").get().total;
  const devices = db.prepare("SELECT COUNT(*) AS total FROM iot_devices").get().total;
  const bins = db.prepare("SELECT COUNT(*) AS total FROM smart_bins").get().total;
  const predictions = db.prepare("SELECT COUNT(*) AS total FROM ai_predictions").get().total;
  const recommendations = db.prepare("SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'PENDING_REVIEW' THEN 1 ELSE 0 END) AS pending FROM ai_recommendations").get();

  return {
    status: "OK",
    generatedAt: new Date().toISOString(),
    metrics: [
      { name: "citizens", value: citizens, state: "MEASURED" },
      { name: "waste_requests", value: totalRequests, state: "MEASURED" },
      { name: "pending_reports", value: pendingReports, state: "MEASURED" },
      { name: "scheduled_reports", value: scheduledReports, state: "MEASURED" },
      { name: "completed_reports", value: completedReports, state: "MEASURED" },
      { name: "iot_devices", value: devices, state: devices > 0 ? "MEASURED" : "INSUFFICIENT_DATA" },
      { name: "smart_bins", value: bins, state: bins > 0 ? "MEASURED" : "INSUFFICIENT_DATA" },
      { name: "ai_predictions", value: predictions, state: predictions > 0 ? "MEASURED" : "INSUFFICIENT_DATA" },
      { name: "recommendations_pending_review", value: recommendations.pending || 0, state: "MEASURED" },
    ],
    totals: {
      citizens,
      wasteRequests: totalRequests,
      pendingReports,
      scheduledReports,
      completedReports,
      devices,
      bins,
      predictions,
      recommendationsPendingReview: recommendations.pending || 0,
    },
  };
};

module.exports = { buildAnalyticsOverview };
