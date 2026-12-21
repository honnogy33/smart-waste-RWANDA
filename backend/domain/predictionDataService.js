const { ensurePredictionRead } = require("./authorization");

const LOOKBACK_DAYS = 90;
const HISTORY_SOURCE = "local_sqlite.waste_requests";
const LOCATION_COLUMNS = Object.freeze({
  province: "province",
  district: "district",
  sector: "sector",
  cell: "cell",
  village: "village",
});
const WASTE_TYPES = new Set(["Plastic", "Organic", "Mixed", "E-Waste", "Paper", "Glass"]);
const HORIZONS = Object.freeze({
  "1d": { days: 1, minimumCalendarDays: 14, minimumActiveDays: 5, averageWindowDays: 7 },
  "7d": { days: 7, minimumCalendarDays: 28, minimumActiveDays: 8, averageWindowDays: 7 },
  "14d": { days: 14, minimumCalendarDays: 56, minimumActiveDays: 14, averageWindowDays: 14 },
  "30d": { days: 30, minimumCalendarDays: 90, minimumActiveDays: 20, averageWindowDays: 30 },
});

const invalidParameter = (message) => Object.assign(new Error(message), { status: 400 });

const readParameterEntries = (params) => {
  if (!params) return [];
  if (typeof params.entries === "function") return [...params.entries()];
  if (typeof params !== "object" || Array.isArray(params)) throw invalidParameter("Prediction parameters must be an object.");
  return Object.entries(params).flatMap(([key, value]) => value === undefined ? [] : [[key, String(value)]]);
};

const listAvailableFilters = (db) => {
  const locations = [];
  for (const [locationType, column] of Object.entries(LOCATION_COLUMNS)) {
    const rows = db.prepare(`SELECT DISTINCT ${column} AS id FROM waste_requests
      WHERE ${column} IS NOT NULL AND trim(${column}) <> '' ORDER BY ${column} LIMIT 200`).all();
    rows.forEach((row) => locations.push({ locationType, locationId: row.id }));
  }

  const observedWasteTypes = db.prepare(`SELECT DISTINCT value AS value FROM waste_requests,
      json_each(CASE WHEN json_valid(waste_types) THEN waste_types ELSE '[]' END)
    WHERE value IS NOT NULL ORDER BY value LIMIT 20`).all();

  return {
    locations,
    wasteTypes: observedWasteTypes.map((row) => row.value).filter((value) => WASTE_TYPES.has(value)),
  };
};

const validatePredictionFilters = (db, params = {}) => {
  const allowedParameters = new Set(["waste_type", "location_type", "location", "horizon"]);
  const entries = readParameterEntries(params);
  const values = new Map();
  for (const [key, value] of entries) {
    if (!allowedParameters.has(key)) throw invalidParameter(`Unsupported prediction parameter: ${key}.`);
    if (values.has(key)) throw invalidParameter(`Prediction parameter ${key} may only be provided once.`);
    values.set(key, String(value).trim());
  }

  const horizon = values.get("horizon") || "7d";
  if (!Object.hasOwn(HORIZONS, horizon)) throw invalidParameter("horizon must be one of 1d, 7d, 14d, or 30d.");

  const wasteType = values.get("waste_type") || null;
  if (wasteType && !WASTE_TYPES.has(wasteType)) throw invalidParameter("waste_type is not supported.");

  const locationType = values.get("location_type") || null;
  const locationId = values.get("location") || null;
  if (Boolean(locationType) !== Boolean(locationId)) {
    throw invalidParameter("location_type and location must be provided together.");
  }
  if (locationType && !Object.hasOwn(LOCATION_COLUMNS, locationType)) {
    throw invalidParameter("location_type must be province, district, sector, cell, or village.");
  }
  if (locationId && (locationId.length > 120 || /[\u0000-\u001f]/.test(locationId))) {
    throw invalidParameter("location is invalid.");
  }
  if (locationType) {
    const column = LOCATION_COLUMNS[locationType];
    const exists = db.prepare(`SELECT 1 AS found FROM waste_requests WHERE ${column} = ? LIMIT 1`).get(locationId);
    if (!exists) throw invalidParameter("location does not exist in the historical report data.");
  }

  return { horizon, ...HORIZONS[horizon], wasteType, locationType, locationId };
};

const shiftIsoDate = (isoDate, dayDelta) => {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + dayDelta));
  return date.toISOString().slice(0, 10);
};

const readPredictionHistory = (db, currentUser, params = {}) => {
  ensurePredictionRead(db, currentUser);
  const filters = validatePredictionFilters(db, params);
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const lookbackStart = shiftIsoDate(today, -(LOOKBACK_DAYS - 1));
  const clauses = ["date(created_at) >= ?", "date(created_at) IS NOT NULL"];
  const queryValues = [lookbackStart];

  if (filters.locationType) {
    clauses.push(`${LOCATION_COLUMNS[filters.locationType]} = ?`);
    queryValues.push(filters.locationId);
  }
  if (filters.wasteType) {
    clauses.push(`EXISTS (
      SELECT 1 FROM json_each(CASE WHEN json_valid(waste_types) THEN waste_types ELSE '[]' END)
      WHERE value = ?
    )`);
    queryValues.push(filters.wasteType);
  }

  const rows = db.prepare(`SELECT date(created_at) AS day, COUNT(*) AS report_count, MAX(created_at) AS data_as_of
    FROM waste_requests WHERE ${clauses.join(" AND ")}
    GROUP BY date(created_at) ORDER BY day ASC`).all(...queryValues);
  const dataAsOf = rows.reduce((latest, row) => row.data_as_of > latest ? row.data_as_of : latest, "") || null;
  const firstDate = rows[0]?.day || null;
  const lastDate = rows.at(-1)?.day || null;
  const calendarDays = firstDate && lastDate
    ? Math.floor((Date.parse(`${lastDate}T00:00:00Z`) - Date.parse(`${firstDate}T00:00:00Z`)) / 86400000) + 1
    : 0;
  const dailyCounts = new Map(rows.map((row) => [row.day, row.report_count]));
  const dailyHistory = [];
  if (firstDate && lastDate) {
    for (let date = firstDate; date <= lastDate; date = shiftIsoDate(date, 1)) {
      dailyHistory.push({ date, reportCount: dailyCounts.get(date) || 0 });
    }
  }
  const totalReports = rows.reduce((total, row) => total + row.report_count, 0);
  const ageDays = dataAsOf
    ? Math.max(0, Math.floor((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${dataAsOf.slice(0, 10)}T00:00:00Z`)) / 86400000))
    : null;
  const availableFilters = listAvailableFilters(db);

  return {
    filters,
    source: HISTORY_SOURCE,
    unit: "reports",
    dataState: "DERIVED_FROM_REPORTED_REQUESTS",
    dataAsOf,
    freshness: {
      ageDays,
      status: ageDays === null ? "UNKNOWN" : ageDays > 7 ? "STALE" : "CURRENT",
    },
    locationScope: {
      type: filters.locationType || "national",
      id: filters.locationId || "RW",
    },
    wasteType: filters.wasteType,
    totalReports,
    dailyHistory,
    trainingWindow: {
      startDate: firstDate,
      endDate: lastDate,
      calendarDays,
      activeDays: rows.length,
      lookbackDays: LOOKBACK_DAYS,
    },
    availableFilters,
  };
};

module.exports = {
  HISTORY_SOURCE,
  HORIZONS,
  LOOKBACK_DAYS,
  readPredictionHistory,
  validatePredictionFilters,
};