const { createHash, randomBytes } = require("node:crypto");
const {
  ensureWasteMeasurementCreate,
  ensureWasteMeasurementRead,
} = require("./authorization");

const WASTE_TYPES = new Set(["Plastic", "Organic", "Mixed", "E-Waste", "Paper", "Glass"]);
const LOCATION_COLUMNS = Object.freeze({
  province: "province",
  district: "district",
  sector: "sector",
  cell: "cell",
  village: "village",
});
const LOCATION_ORDER = Object.keys(LOCATION_COLUMNS);
const SOURCE = "MANUAL_ENTRY";
const UNIT = "kg";
const MAX_DATE_RANGE_DAYS = 366;
const MAX_LIMIT = 100;
const MAX_OFFSET = 10000;
const ISO_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

const validationError = (message) => Object.assign(new Error(message), { status: 400 });

const normalizeTimestamp = (value) => {
  if (typeof value !== "string" || !ISO_TIMESTAMP.test(value)) {
    throw validationError("timestamp must be an ISO-8601 timestamp with an explicit timezone.");
  }
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) throw validationError("timestamp is invalid.");
  if (timestamp > Date.now() + 5 * 60 * 1000) throw validationError("timestamp cannot be in the future.");
  return new Date(timestamp).toISOString();
};

const normalizeLocation = (location, locationType) => {
  if (!location || typeof location !== "object" || Array.isArray(location)) {
    throw validationError("location must be an object from the existing administrative hierarchy.");
  }
  if (!Object.hasOwn(LOCATION_COLUMNS, locationType)) {
    throw validationError("locationType must be province, district, sector, cell, or village.");
  }

  const lastRequiredIndex = LOCATION_ORDER.indexOf(locationType);
  const normalized = {};
  for (let index = 0; index <= lastRequiredIndex; index += 1) {
    const key = LOCATION_ORDER[index];
    const value = location[key];
    if (typeof value !== "string" || !value.trim() || value.trim().length > 120 || /[\u0000-\u001f]/.test(value)) {
      throw validationError(`location.${key} is required and must be valid for ${locationType} scope.`);
    }
    normalized[key] = value.trim();
  }

  for (const key of Object.keys(location)) {
    if (!Object.hasOwn(LOCATION_COLUMNS, key) || LOCATION_ORDER.indexOf(key) > lastRequiredIndex) {
      throw validationError(`location.${key} is not valid for ${locationType} scope.`);
    }
  }

  return normalized;
};

const locationExists = (db, location) => {
  const keys = Object.keys(location);
  const where = keys.map((key) => `${LOCATION_COLUMNS[key]} = ?`).join(" AND ");
  const values = keys.map((key) => location[key]);
  const requestMatch = db.prepare(`SELECT 1 AS found FROM waste_requests WHERE ${where} LIMIT 1`).get(...values);
  if (requestMatch) return true;
  return Boolean(db.prepare(`SELECT 1 AS found FROM users WHERE ${where} LIMIT 1`).get(...values));
};

const normalizeMeasurement = (db, payload = {}) => {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw validationError("Measurement body must be an object.");
  }
  const allowed = new Set(["timestamp", "wasteType", "quantity", "unit", "locationType", "location", "source", "sourceNote", "wasteRequestId"]);
  for (const key of Object.keys(payload)) {
    if (!allowed.has(key)) throw validationError(`Unsupported measurement field: ${key}.`);
  }

  const timestamp = normalizeTimestamp(payload.timestamp);
  if (!WASTE_TYPES.has(payload.wasteType)) throw validationError("wasteType is not supported.");
  if (typeof payload.quantity !== "number" || !Number.isFinite(payload.quantity) || payload.quantity < 0 || payload.quantity > Number.MAX_SAFE_INTEGER) {
    throw validationError("quantity must be a finite number greater than or equal to zero.");
  }
  if (payload.unit !== UNIT) throw validationError("unit must be kg.");

  const location = normalizeLocation(payload.location, payload.locationType);
  if (!locationExists(db, location)) throw validationError("location does not exist in current user or waste-request records.");

  const source = payload.source === undefined ? SOURCE : payload.source;
  if (source !== SOURCE) throw validationError("source must be MANUAL_ENTRY; no other measurement source is currently connected.");
  const sourceNote = payload.sourceNote === undefined ? "" : payload.sourceNote;
  if (typeof sourceNote !== "string" || sourceNote.length > 500) throw validationError("sourceNote must be text no longer than 500 characters.");

  let wasteRequestId = null;
  if (payload.wasteRequestId !== undefined && payload.wasteRequestId !== null && payload.wasteRequestId !== "") {
    if (typeof payload.wasteRequestId !== "string" || payload.wasteRequestId.length > 128) {
      throw validationError("wasteRequestId is invalid.");
    }
    const request = db.prepare(`SELECT id, province, district, sector, cell, village, waste_types
      FROM waste_requests WHERE id = ?`).get(payload.wasteRequestId);
    if (!request) throw validationError("wasteRequestId does not exist.");
    let requestWasteTypes;
    try {
      requestWasteTypes = JSON.parse(request.waste_types);
    } catch {
      throw validationError("The linked waste request has invalid waste type data.");
    }
    if (!Array.isArray(requestWasteTypes) || !requestWasteTypes.includes(payload.wasteType)) {
      throw validationError("wasteType must match the linked waste request.");
    }
    for (const [key, value] of Object.entries(location)) {
      if (request[key] !== value) throw validationError("location must match the linked waste request.");
    }
    wasteRequestId = request.id;
  }

  return {
    timestamp,
    wasteType: payload.wasteType,
    quantity: payload.quantity,
    unit: UNIT,
    locationType: payload.locationType,
    locationId: location[payload.locationType],
    location,
    source,
    sourceNote: sourceNote.trim(),
    wasteRequestId,
  };
};

const normalizeIdempotencyKey = (key) => {
  if (typeof key !== "string" || !/^[A-Za-z0-9._:-]{16,128}$/.test(key)) {
    throw validationError("Idempotency-Key header must contain 16 to 128 valid characters.");
  }
  return key;
};

const measurementFromRow = (row, idempotentReplay = false) => ({
  measurementId: row.measurement_id,
  timestamp: row.measured_at,
  wasteType: row.waste_type,
  quantity: row.quantity,
  unit: row.unit,
  locationType: row.location_type,
  locationId: row.location_id,
  location: Object.fromEntries(LOCATION_ORDER.flatMap((key) => row[key] ? [[key, row[key]]] : [])),
  source: row.source,
  sourceNote: row.source_note,
  wasteRequestId: row.waste_request_id,
  createdBy: row.created_by,
  createdAt: row.created_at,
  dataQuality: "MEASURED",
  ...(idempotentReplay ? { idempotentReplay: true } : {}),
});

const fingerprintMeasurement = (measurement) => createHash("sha256").update(JSON.stringify(measurement)).digest("hex");

const findIdempotentMeasurement = (db, currentUser, idempotencyKey, fingerprint) => {
  const existing = db.prepare("SELECT * FROM waste_measurements WHERE idempotency_key = ?").get(idempotencyKey);
  if (!existing) return null;
  if (existing.created_by !== currentUser.id || existing.request_fingerprint !== fingerprint) {
    throw Object.assign(new Error("Idempotency-Key has already been used for a different measurement."), { status: 409 });
  }
  return measurementFromRow(existing, true);
};

const createMeasuredWaste = (db, currentUser, payload, requestKey) => {
  ensureWasteMeasurementCreate(db, currentUser);
  const measurement = normalizeMeasurement(db, payload);
  const idempotencyKey = normalizeIdempotencyKey(requestKey);
  const requestFingerprint = fingerprintMeasurement(measurement);
  const existing = findIdempotentMeasurement(db, currentUser, idempotencyKey, requestFingerprint);
  if (existing) return existing;

  const measurementId = `measurement-${randomBytes(12).toString("hex")}`;
  const createdAt = new Date().toISOString();
  const record = {
    ...measurement,
    measurementId,
    createdBy: currentUser.id,
    createdAt,
    dataQuality: "MEASURED",
  };
  const eventId = `measurement-event-${randomBytes(12).toString("hex")}`;
  const location = measurement.location;

  db.exec("BEGIN IMMEDIATE");
  try {
    const racedExisting = findIdempotentMeasurement(db, currentUser, idempotencyKey, requestFingerprint);
    if (racedExisting) {
      db.exec("COMMIT");
      return racedExisting;
    }
    db.prepare(`INSERT INTO waste_measurements (
      measurement_id, measured_at, waste_type, quantity, unit, location_type, location_id,
      province, district, sector, cell, village, source, source_note, waste_request_id,
      created_by, idempotency_key, request_fingerprint, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(
        measurementId,
        measurement.timestamp,
        measurement.wasteType,
        measurement.quantity,
        measurement.unit,
        measurement.locationType,
        measurement.locationId,
        location.province || null,
        location.district || null,
        location.sector || null,
        location.cell || null,
        location.village || null,
        measurement.source,
        measurement.sourceNote,
        measurement.wasteRequestId,
        currentUser.id,
        idempotencyKey,
        requestFingerprint,
        createdAt,
      );
    db.prepare(`INSERT INTO waste_measurement_events
      (event_id, measurement_id, actor_id, action, previous_state, new_state, recorded_at)
      VALUES (?, ?, ?, 'CREATE', NULL, ?, ?)`)
      .run(eventId, measurementId, currentUser.id, JSON.stringify(record), createdAt);
    db.exec("COMMIT");
    return record;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
};

const dateOnly = (value, field) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw validationError(`${field} must be a valid YYYY-MM-DD date.`);
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw validationError(`${field} must be a valid YYYY-MM-DD date.`);
  }
  return value;
};

const parseMeasurementFilters = (db, params = {}) => {
  const allowed = new Set(["from", "to", "location_type", "location", "waste_type", "source", "limit", "offset"]);
  const entries = typeof params.entries === "function" ? [...params.entries()] : Object.entries(params);
  const values = new Map();
  for (const [key, value] of entries) {
    if (!allowed.has(key)) throw validationError(`Unsupported measurement filter: ${key}.`);
    if (values.has(key)) throw validationError(`Measurement filter ${key} may only be provided once.`);
    values.set(key, String(value).trim());
  }

  const from = values.has("from") ? dateOnly(values.get("from"), "from") : null;
  const to = values.has("to") ? dateOnly(values.get("to"), "to") : null;
  if (Boolean(from) !== Boolean(to)) throw validationError("from and to must be provided together.");
  if (from && to) {
    if (from > to) throw validationError("from must be on or before to.");
    const rangeDays = Math.floor((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000) + 1;
    if (rangeDays > MAX_DATE_RANGE_DAYS) throw validationError(`date range cannot exceed ${MAX_DATE_RANGE_DAYS} days.`);
  }

  const locationType = values.get("location_type") || null;
  const locationId = values.get("location") || null;
  if (Boolean(locationType) !== Boolean(locationId)) throw validationError("location_type and location must be provided together.");
  if (locationType && !Object.hasOwn(LOCATION_COLUMNS, locationType)) throw validationError("location_type is unsupported.");
  if (locationId && (locationId.length > 120 || /[\u0000-\u001f]/.test(locationId))) throw validationError("location is invalid.");
  if (locationType) {
    const column = LOCATION_COLUMNS[locationType];
    const known = db.prepare(`SELECT 1 AS found FROM waste_measurements WHERE location_type = ? AND location_id = ? LIMIT 1`).get(locationType, locationId) ||
      db.prepare(`SELECT 1 AS found FROM waste_requests WHERE ${column} = ? LIMIT 1`).get(locationId) ||
      db.prepare(`SELECT 1 AS found FROM users WHERE ${column} = ? LIMIT 1`).get(locationId);
    if (!known) throw validationError("location does not exist in current user, request, or measured data.");
  }

  const wasteType = values.get("waste_type") || null;
  if (wasteType && !WASTE_TYPES.has(wasteType)) throw validationError("waste_type is unsupported.");
  const source = values.get("source") || null;
  if (source && source !== SOURCE) throw validationError("source is unsupported.");

  const limit = values.has("limit") ? Number(values.get("limit")) : 50;
  const offset = values.has("offset") ? Number(values.get("offset")) : 0;
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) throw validationError(`limit must be an integer from 1 to ${MAX_LIMIT}.`);
  if (!Number.isInteger(offset) || offset < 0 || offset > MAX_OFFSET) throw validationError(`offset must be an integer from 0 to ${MAX_OFFSET}.`);

  return { from, to, locationType, locationId, wasteType, source, limit, offset };
};

const whereForFilters = (filters) => {
  const clauses = [];
  const values = [];
  if (filters.from) {
    clauses.push("date(measured_at) >= ?", "date(measured_at) <= ?");
    values.push(filters.from, filters.to);
  }
  if (filters.locationType) {
    clauses.push("location_type = ?", "location_id = ?");
    values.push(filters.locationType, filters.locationId);
  }
  if (filters.wasteType) {
    clauses.push("waste_type = ?");
    values.push(filters.wasteType);
  }
  if (filters.source) {
    clauses.push("source = ?");
    values.push(filters.source);
  }
  return { sql: clauses.length ? `WHERE ${clauses.join(" AND ")}` : "", values };
};

const listMeasuredWaste = (db, currentUser, params = {}) => {
  ensureWasteMeasurementRead(db, currentUser);
  const filters = parseMeasurementFilters(db, params);
  const where = whereForFilters(filters);
  const rows = db.prepare(`SELECT * FROM waste_measurements ${where.sql}
    ORDER BY measured_at DESC, measurement_id DESC LIMIT ? OFFSET ?`)
    .all(...where.values, filters.limit + 1, filters.offset);
  const hasMore = rows.length > filters.limit;
  const measurements = rows.slice(0, filters.limit).map((row) => measurementFromRow(row));
  const summary = db.prepare(`SELECT COUNT(*) AS measurement_count,
      COALESCE(SUM(quantity), 0) AS total_quantity, MIN(measured_at) AS first_measured_at,
      MAX(measured_at) AS latest_measured_at
    FROM waste_measurements ${where.sql}`).get(...where.values);

  return {
    status: summary.measurement_count > 0 ? "MEASURED" : "NO_MEASURED_WASTE_DATA",
    dataQuality: summary.measurement_count > 0 ? "MEASURED" : "UNKNOWN",
    summary: {
      measurementCount: summary.measurement_count,
      totalQuantity: summary.measurement_count > 0 ? summary.total_quantity : null,
      unit: summary.measurement_count > 0 ? UNIT : null,
      firstMeasurementAt: summary.first_measured_at,
      latestMeasurementAt: summary.latest_measured_at,
    },
    filters,
    measurements,
    pagination: { limit: filters.limit, offset: filters.offset, hasMore },
  };
};

module.exports = {
  MAX_DATE_RANGE_DAYS,
  MAX_LIMIT,
  SOURCE,
  UNIT,
  WASTE_TYPES,
  createMeasuredWaste,
  listMeasuredWaste,
  normalizeMeasurement,
  parseMeasurementFilters,
};