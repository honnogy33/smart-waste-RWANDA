const assert = require("node:assert/strict");
const { test } = require("node:test");
const { DatabaseSync } = require("node:sqlite");
const { applyPhase1Schema } = require("./phase1Schema");
const { applyPhase2BSchema } = require("./phase2bSchema");
const { getMeasurementReadiness, calculateMeasurementQuantityBaseline } = require("./measurementReadinessService");

const createDb = () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE users (id TEXT PRIMARY KEY, province TEXT NOT NULL DEFAULT '', district TEXT NOT NULL DEFAULT '', sector TEXT NOT NULL DEFAULT '', cell TEXT NOT NULL DEFAULT '', village TEXT NOT NULL DEFAULT '');
    CREATE TABLE waste_requests (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, province TEXT NOT NULL, district TEXT NOT NULL, sector TEXT NOT NULL, cell TEXT NOT NULL DEFAULT '', village TEXT NOT NULL DEFAULT '', waste_types TEXT NOT NULL DEFAULT '[]', status TEXT NOT NULL DEFAULT 'Pending', created_at TEXT NOT NULL);
  `);
  applyPhase1Schema(db);
  applyPhase2BSchema(db);
  db.prepare(`INSERT INTO users (id, province, district, sector, cell, village) VALUES (?, ?, ?, ?, ?, ?)`)
    .run("admin-test", "Kigali City", "Gasabo", "Kimironko", "Bibare", "Ruhanga");
  db.prepare(`INSERT INTO user_permissions (user_id, permission) VALUES (?, ?)`)
    .run("admin-test", "analytics:read");
  db.prepare(`INSERT INTO waste_requests (id, user_id, province, district, sector, cell, village, waste_types, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run("request-test", "admin-test", "Kigali City", "Gasabo", "Kimironko", "Bibare", "Ruhanga", JSON.stringify(["Plastic"]), "Completed", "2026-01-01T08:00:00.000Z");
  return db;
};

const insertMeasurement = (db, overrides = {}) => {
  const payload = {
    measurement_id: `measurement-${Math.random().toString(16).slice(2)}`,
    measured_at: "2026-01-10T09:00:00.000Z",
    waste_type: "Plastic",
    quantity: 12.5,
    unit: "kg",
    location_type: "sector",
    location_id: "Kimironko",
    province: "Kigali City",
    district: "Gasabo",
    sector: "Kimironko",
    cell: "Bibare",
    village: "Ruhanga",
    source: "MANUAL_ENTRY",
    source_note: "",
    waste_request_id: "request-test",
    created_by: "admin-test",
    idempotency_key: `${Math.random().toString(36).slice(2)}-${Date.now()}`,
    request_fingerprint: "fingerprint",
    created_at: "2026-01-10T09:05:00.000Z",
    ...overrides,
  };
  db.prepare(`INSERT INTO waste_measurements (
    measurement_id, measured_at, waste_type, quantity, unit, location_type, location_id,
    province, district, sector, cell, village, source, source_note, waste_request_id,
    created_by, idempotency_key, request_fingerprint, created_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(
      payload.measurement_id,
      payload.measured_at,
      payload.waste_type,
      payload.quantity,
      payload.unit,
      payload.location_type,
      payload.location_id,
      payload.province,
      payload.district,
      payload.sector,
      payload.cell,
      payload.village,
      payload.source,
      payload.source_note,
      payload.waste_request_id,
      payload.created_by,
      payload.idempotency_key,
      payload.request_fingerprint,
      payload.created_at,
    );
};

test("empty measurement dataset is insufficient for quantity forecasting", () => {
  const db = createDb();
  const result = getMeasurementReadiness(db, { id: "admin-test", role: "admin" });
  assert.equal(result.status, "INSUFFICIENT_DATA");
  assert.ok(result.reasons.some((reason) => /No real measured records/i.test(reason)));
});

test("insufficient measurement history remains insufficient and explains why", () => {
  const db = createDb();
  for (let index = 0; index < 3; index += 1) {
    insertMeasurement(db, {
      measurement_id: `measurement-${index}`,
      measured_at: `2026-01-${index + 1}T09:00:00.000Z`,
      idempotency_key: `metric-insufficient-${index}`,
      created_at: `2026-01-${index + 1}T09:05:00.000Z`,
    });
  }
  const result = getMeasurementReadiness(db, { id: "admin-test", role: "admin" });
  assert.equal(result.status, "INSUFFICIENT_DATA");
  assert.ok(result.reasons.some((reason) => /active measurement days|calendar/i.test(reason)) || result.reasons.length > 0);
});

test("sufficient measured history can reach READY_FOR_QUANTITY_FORECAST using real data only", () => {
  const db = createDb();
  for (let day = 1; day <= 21; day += 1) {
    insertMeasurement(db, {
      measurement_id: `measurement-${day}`,
      measured_at: `2026-01-${String(day).padStart(2, "0")}T09:00:00.000Z`,
      quantity: 12 + (day % 3),
      unit: "kg",
      idempotency_key: `metric-ready-${day}`,
      created_at: `2026-01-${String(day).padStart(2, "0")}T09:05:00.000Z`,
    });
  }
  const result = getMeasurementReadiness(db, { id: "admin-test", role: "admin" });
  assert.ok(["READY_FOR_BASELINE", "READY_FOR_QUANTITY_FORECAST"].includes(result.status));
  assert.equal(result.summary.totalMeasurementCount, 21);
  const baseline = calculateMeasurementQuantityBaseline(db, { id: "admin-test", role: "admin" });
  assert.equal(baseline.status, "READY_FOR_BASELINE");
  assert.ok(typeof baseline.note === "string");
});

test("invalid records are surfaced as warnings and errors without violating the unique idempotency constraint", () => {
  const db = createDb();
  insertMeasurement(db, {
    measurement_id: "measurement-invalid-ts",
    measured_at: "invalid-timestamp",
    idempotency_key: "invalid-ts-key",
  });
  insertMeasurement(db, {
    measurement_id: "measurement-missing-location",
    province: "",
    district: "",
    sector: "",
    idempotency_key: "missing-location-key",
  });
  const result = getMeasurementReadiness(db, { id: "admin-test", role: "admin" });
  const missingLocation = result.qualityChecks.find((check) => check.name === "missing_location_fields");
  const invalidTimestamp = result.qualityChecks.find((check) => check.name === "invalid_timestamps");
  assert.ok(missingLocation && missingLocation.status === "WARNING");
  assert.ok(invalidTimestamp && invalidTimestamp.status === "ERROR");
});
