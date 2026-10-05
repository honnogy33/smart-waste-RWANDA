const { ensureAnalyticsRead } = require("./authorization");

const DEFAULT_CONFIG = Object.freeze({
  minimumMeasurements: 5,
  minimumActiveDays: 3,
  minimumCalendarDays: 7,
  minimumTotalQuantityKg: 0.01,
  minimumDailyCoverageRatio: 0.5,
  minimumWeeklyCoverageRatio: 0.5,
});

const STATUS = {
  INSUFFICIENT_DATA: "INSUFFICIENT_DATA",
  READY_FOR_BASELINE: "READY_FOR_BASELINE",
  READY_FOR_QUANTITY_FORECAST: "READY_FOR_QUANTITY_FORECAST",
};

const LEVEL = {
  VALID: "VALID",
  WARNING: "WARNING",
  ERROR: "ERROR",
  UNAVAILABLE: "UNAVAILABLE",
};

const parseUnix = (value) => {
  if (typeof value !== "string" || !value) return Number.NaN;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
};

const normalizeNumber = (value) => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return Number.NaN;
};

const rowToQualityCheck = (name, status, details, severity = "info") => ({
  name,
  status,
  details,
  severity,
});

const getMeasurementReadiness = (db, currentUser, config = DEFAULT_CONFIG) => {
  ensureAnalyticsRead(db, currentUser);

  const totalMeasurementCount = db.prepare("SELECT COUNT(*) AS total FROM waste_measurements").get().total;
  if (totalMeasurementCount === 0) {
    return {
      status: STATUS.INSUFFICIENT_DATA,
      readinessState: STATUS.INSUFFICIENT_DATA,
      reasons: ["No real measured records are currently available for quantity readiness evaluation."],
      summary: {
        totalMeasurementCount: 0,
        totalMeasuredQuantityKg: 0,
        firstMeasuredAt: null,
        latestMeasuredAt: null,
        activeMeasurementDays: 0,
        calendarDayCoverage: 0,
        weeklyCoverage: 0,
      },
      qualityChecks: [
        rowToQualityCheck("missing_required_fields", LEVEL.ERROR, "No measured records exist; quality analysis cannot compute field integrity yet.", "error"),
      ],
      okay: false,
      generatedAt: new Date().toISOString(),
      metadata: {
        source: "local_sqlite.waste_measurements",
        quantityUnit: "kg",
        thresholdConfig: config,
      },
      qualitySummary: { warningCount: 0, errorCount: 1 },
    };
  }

  const summary = db.prepare(`
    SELECT
      COUNT(*) AS total_measurement_count,
      COALESCE(SUM(quantity), 0) AS total_measured_quantity_kg,
      MIN(measured_at) AS first_measured_at,
      MAX(measured_at) AS latest_measured_at,
      COUNT(DISTINCT date(measured_at)) AS active_measurement_days,
      MIN(date(measured_at)) AS earliest_day,
      MAX(date(measured_at)) AS latest_day
    FROM waste_measurements
  `).get();

  const totalQuantity = Number(summary.total_measured_quantity_kg) || 0;
  const earliestDay = summary.earliest_day;
  const latestDay = summary.latest_day;
  const activeMeasurementDays = Number(summary.active_measurement_days || 0);
  const calendarDayCoverage = earliestDay && latestDay
    ? Math.max(1, Math.floor((parseUnix(`${latestDay}T00:00:00.000Z`) - parseUnix(`${earliestDay}T00:00:00.000Z`)) / 86400000) + 1)
    : 0;

  const validWasteTypeCount = db.prepare(`SELECT COUNT(*) AS total FROM waste_measurements WHERE waste_type IN ('Plastic', 'Organic', 'Mixed', 'E-Waste', 'Paper', 'Glass')`).get().total;
  const validLocationCount = db.prepare(`SELECT COUNT(*) AS total FROM waste_measurements WHERE location_type IN ('province', 'district', 'sector', 'cell', 'village') AND trim(location_id) <> ''`).get().total;
  const duplicateIdempotencyEntries = db.prepare(`SELECT COUNT(*) AS total FROM (
    SELECT idempotency_key, COUNT(*) AS count FROM waste_measurements GROUP BY idempotency_key HAVING COUNT(*) > 1
  )`).get().total;
  const invalidTimestampCount = db.prepare("SELECT COUNT(*) AS total FROM waste_measurements WHERE measured_at IS NULL OR datetime(measured_at) IS NULL OR date(measured_at) > date('now')").get().total;
  const invalidQuantityCount = db.prepare("SELECT COUNT(*) AS total FROM waste_measurements WHERE quantity IS NULL OR quantity < 0 OR NOT typeof(quantity) IN ('real', 'integer')").get().total;
  const invalidUnitCount = db.prepare("SELECT COUNT(*) AS total FROM waste_measurements WHERE unit <> 'kg'").get().total;
  const invalidWasteTypeCount = db.prepare("SELECT COUNT(*) AS total FROM waste_measurements WHERE waste_type NOT IN ('Plastic', 'Organic', 'Mixed', 'E-Waste', 'Paper', 'Glass')").get().total;
  const missingLocationFieldCount = db.prepare("SELECT COUNT(*) AS total FROM waste_measurements WHERE trim(COALESCE(province, '')) = '' OR trim(COALESCE(district, '')) = '' OR trim(COALESCE(sector, '')) = ''").get().total;
  const linkedRequestCount = db.prepare("SELECT COUNT(*) AS total FROM waste_measurements WHERE waste_request_id IS NOT NULL").get().total;
  const unlinkedCount = totalMeasurementCount - linkedRequestCount;
  const sourceDistribution = db.prepare("SELECT source, COUNT(*) AS total FROM waste_measurements GROUP BY source ORDER BY total DESC").all();
  const wasteTypeCoverage = db.prepare("SELECT waste_type, COUNT(*) AS total FROM waste_measurements GROUP BY waste_type ORDER BY total DESC").all();
  const locationCoverage = db.prepare("SELECT location_type, location_id, COUNT(*) AS total FROM waste_measurements GROUP BY location_type, location_id ORDER BY total DESC LIMIT 20").all();

  const qualityChecks = [
    rowToQualityCheck("duplicate_idempotency_keys", duplicateIdempotencyEntries > 0 ? LEVEL.WARNING : LEVEL.VALID, duplicateIdempotencyEntries > 0 ? `Found ${duplicateIdempotencyEntries} idempotency anomalies.` : "No duplicate idempotency keys detected.", duplicateIdempotencyEntries > 0 ? "warn" : "ok"),
    rowToQualityCheck("invalid_timestamps", invalidTimestampCount > 0 ? LEVEL.ERROR : LEVEL.VALID, invalidTimestampCount > 0 ? `Found ${invalidTimestampCount} invalid or future timestamps.` : "No invalid timestamps detected.", invalidTimestampCount > 0 ? "error" : "ok"),
    rowToQualityCheck("invalid_quantities", invalidQuantityCount > 0 ? LEVEL.ERROR : LEVEL.VALID, invalidQuantityCount > 0 ? `Found ${invalidQuantityCount} invalid quantity values.` : "No invalid quantities detected.", invalidQuantityCount > 0 ? "error" : "ok"),
    rowToQualityCheck("invalid_units", invalidUnitCount > 0 ? LEVEL.ERROR : LEVEL.VALID, invalidUnitCount > 0 ? `Found ${invalidUnitCount} unsupported units.` : "Units are valid.", invalidUnitCount > 0 ? "error" : "ok"),
    rowToQualityCheck("invalid_waste_types", invalidWasteTypeCount > 0 ? LEVEL.ERROR : LEVEL.VALID, invalidWasteTypeCount > 0 ? `Found ${invalidWasteTypeCount} unsupported waste types.` : "Waste-type coverage is valid.", invalidWasteTypeCount > 0 ? "error" : "ok"),
    rowToQualityCheck("missing_location_fields", missingLocationFieldCount > 0 ? LEVEL.WARNING : LEVEL.VALID, missingLocationFieldCount > 0 ? `Missing location fields in ${missingLocationFieldCount} rows.` : "Location coverage looks complete.", missingLocationFieldCount > 0 ? "warn" : "ok"),
    rowToQualityCheck("source_distribution", sourceDistribution.length > 0 ? LEVEL.VALID : LEVEL.UNAVAILABLE, sourceDistribution.length > 0 ? JSON.stringify(sourceDistribution) : "No source distribution available.", "ok"),
    rowToQualityCheck("waste_type_coverage", validWasteTypeCount === totalMeasurementCount ? LEVEL.VALID : LEVEL.WARNING, validWasteTypeCount === totalMeasurementCount ? `All ${totalMeasurementCount} records use supported waste types.` : `${totalMeasurementCount - validWasteTypeCount} records use unsupported or missing waste types.`, validWasteTypeCount === totalMeasurementCount ? "ok" : "warn"),
    rowToQualityCheck("location_coverage", validLocationCount === totalMeasurementCount ? LEVEL.VALID : LEVEL.WARNING, validLocationCount === totalMeasurementCount ? `All ${totalMeasurementCount} records include valid locations.` : `${totalMeasurementCount - validLocationCount} records are missing valid location information.`, validLocationCount === totalMeasurementCount ? "ok" : "warn"),
    rowToQualityCheck("linked_request_count", linkedRequestCount >= 0 ? LEVEL.VALID : LEVEL.UNAVAILABLE, `Linked requests: ${linkedRequestCount}; unlinked: ${unlinkedCount}.`, "ok"),
  ];

  const reasons = [];
  if (totalMeasurementCount < config.minimumMeasurements) reasons.push(`Insufficient measured history: only ${totalMeasurementCount} real measurement record(s) are available; minimum is ${config.minimumMeasurements}.`);
  if (activeMeasurementDays < config.minimumActiveDays) reasons.push(`Insufficient active measurement days: found ${activeMeasurementDays}; minimum is ${config.minimumActiveDays}.`);
  if (calendarDayCoverage < config.minimumCalendarDays) reasons.push(`Insufficient calendar-day coverage: found ${calendarDayCoverage} day(s); minimum is ${config.minimumCalendarDays}.`);
  if (totalQuantity < config.minimumTotalQuantityKg) reasons.push(`Insufficient measured quantity: total recorded mass is ${totalQuantity.toFixed(2)} kg; minimum is ${config.minimumTotalQuantityKg} kg.`);
  if (invalidTimestampCount > 0) reasons.push(`Measured history contains ${invalidTimestampCount} invalid or future timestamps.`);
  if (invalidQuantityCount > 0) reasons.push(`Measured history contains ${invalidQuantityCount} invalid quantity values.`);
  if (invalidWasteTypeCount > 0) reasons.push(`Measured history contains ${invalidWasteTypeCount} unsupported waste types.`);
  if (missingLocationFieldCount > 0) reasons.push(`Measured history contains ${missingLocationFieldCount} records with incomplete location fields.`);
  if (invalidUnitCount > 0) reasons.push(`Measured history contains ${invalidUnitCount} unsupported units.`);
  if (reasons.length === 0) {
    reasons.push("Sufficient historical quantity data exists for a deterministic baseline and quantity readiness review.");
  }

  const dailyCoverageRatio = calendarDayCoverage > 0 ? activeMeasurementDays / calendarDayCoverage : 0;
  const weeklyCoverageRatio = calendarDayCoverage > 0 ? Math.min(1, activeMeasurementDays / Math.max(7, calendarDayCoverage)) : 0;

  const readiness =
    totalMeasurementCount >= config.minimumMeasurements &&
    activeMeasurementDays >= config.minimumActiveDays &&
    calendarDayCoverage >= config.minimumCalendarDays &&
    totalQuantity >= config.minimumTotalQuantityKg &&
    dailyCoverageRatio >= config.minimumDailyCoverageRatio &&
    weeklyCoverageRatio >= config.minimumWeeklyCoverageRatio &&
    invalidTimestampCount === 0 &&
    invalidQuantityCount === 0 &&
    invalidUnitCount === 0 &&
    invalidWasteTypeCount === 0
      ? STATUS.READY_FOR_QUANTITY_FORECAST
      : totalMeasurementCount >= config.minimumMeasurements && activeMeasurementDays >= config.minimumActiveDays && calendarDayCoverage >= config.minimumCalendarDays && totalQuantity > 0
        ? STATUS.READY_FOR_BASELINE
        : STATUS.INSUFFICIENT_DATA;

  return {
    status: readiness,
    readinessState: readiness,
    reasons,
    summary: {
      totalMeasurementCount,
      totalMeasuredQuantityKg: Number(totalQuantity.toFixed(2)),
      firstMeasuredAt: summary.first_measured_at || null,
      latestMeasuredAt: summary.latest_measured_at || null,
      activeMeasurementDays,
      calendarDayCoverage,
      weeklyCoverage: Number((weeklyCoverageRatio * 100).toFixed(2)),
      dailyCoverage: Number((dailyCoverageRatio * 100).toFixed(2)),
      linkedRequestCount: linkedRequestCount,
      unlinkedMeasurementCount: unlinkedCount,
      sourceDistribution,
      wasteTypeCoverage,
      locationCoverage,
    },
    qualityChecks,
    okay: readiness !== STATUS.INSUFFICIENT_DATA,
    generatedAt: new Date().toISOString(),
    metadata: {
      source: "local_sqlite.waste_measurements",
      quantityUnit: "kg",
      thresholdConfig: config,
    },
    qualitySummary: {
      warningCount: qualityChecks.filter((item) => item.status === LEVEL.WARNING).length,
      errorCount: qualityChecks.filter((item) => item.status === LEVEL.ERROR).length,
    },
  };
};

const calculateMeasurementQuantityBaseline = (db, currentUser, config = DEFAULT_CONFIG) => {
  const readiness = getMeasurementReadiness(db, currentUser, config);
  if (readiness.status === STATUS.INSUFFICIENT_DATA) {
    return {
      status: STATUS.INSUFFICIENT_DATA,
      note: readiness.reasons.join(" "),
      baselineQuantityKg: null,
      method: "daily-average-measured-kg",
      sampleSize: readiness.summary.totalMeasurementCount,
      sourceDateRange: readiness.summary.firstMeasuredAt && readiness.summary.latestMeasuredAt
        ? `${readiness.summary.firstMeasuredAt} to ${readiness.summary.latestMeasuredAt}`
        : null,
      forecastHorizon: "7d",
      generatedAt: new Date().toISOString(),
    };
  }

  const rows = db.prepare(`SELECT date(measured_at) AS day, SUM(quantity) AS measured_kg, COUNT(*) AS measurement_count
    FROM waste_measurements WHERE measured_at IS NOT NULL
    GROUP BY date(measured_at)
    ORDER BY day ASC`).all();
  const total = rows.reduce((sum, row) => sum + Number(row.measured_kg || 0), 0);
  const baselineDailyAverageKg = rows.length > 0 ? total / rows.length : 0;

  return {
    status: STATUS.READY_FOR_BASELINE,
    note: "Deterministic baseline based on average daily measured kg; this is not a machine-learning forecast.",
    baselineQuantityKg: Number((baselineDailyAverageKg * 7).toFixed(2)),
    method: "daily-average-measured-kg",
    sampleSize: rows.reduce((count, row) => count + Number(row.measurement_count || 0), 0),
    sourceDateRange: rows.length > 0 ? `${rows[0].day} to ${rows[rows.length - 1].day}` : null,
    forecastHorizon: "7d",
    averageDailyMeasuredKg: Number(baselineDailyAverageKg.toFixed(2)),
    generatedAt: new Date().toISOString(),
  };
};

module.exports = {
  DEFAULT_CONFIG,
  STATUS,
  LEVEL,
  getMeasurementReadiness,
  calculateMeasurementQuantityBaseline,
};
