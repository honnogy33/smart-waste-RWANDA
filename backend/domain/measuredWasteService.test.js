const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const { DatabaseSync } = require("node:sqlite");
const { applyPhase1Schema } = require("./phase1Schema");
const { applyPhase2BSchema } = require("./phase2bSchema");
const { generatePrediction } = require("./predictionEngine");
const { createMeasuredWaste, listMeasuredWaste, parseMeasurementFilters } = require("./measuredWasteService");

const databases = new Set();
const createDatabase = () => {
  const db = new DatabaseSync(":memory:");
  databases.add(db);
  db.exec(`
    CREATE TABLE users (
      id TEXT PRIMARY KEY,
      province TEXT NOT NULL DEFAULT '', district TEXT NOT NULL DEFAULT '', sector TEXT NOT NULL DEFAULT '',
      cell TEXT NOT NULL DEFAULT '', village TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE waste_requests (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL,
      province TEXT NOT NULL, district TEXT NOT NULL, sector TEXT NOT NULL,
      cell TEXT NOT NULL DEFAULT '', village TEXT NOT NULL DEFAULT '',
      waste_types TEXT NOT NULL DEFAULT '[]', status TEXT NOT NULL DEFAULT 'Pending', created_at TEXT NOT NULL
    );
  `);
  applyPhase1Schema(db);
  applyPhase2BSchema(db);
  db.prepare(`INSERT INTO users (id, province, district, sector, cell, village)
    VALUES (?, ?, ?, ?, ?, ?)`)
    .run("admin-test", "Kigali City", "Gasabo", "Kimironko", "Bibare", "Ruhanga");
  db.prepare(`INSERT INTO user_permissions (user_id, permission) VALUES (?, ?), (?, ?), (?, ?)`)
    .run("admin-test", "waste:measurement:create", "admin-test", "waste:measurement:read", "admin-test", "prediction:read");
  db.prepare(`INSERT INTO users (id, province, district, sector, cell, village)
    VALUES (?, ?, ?, ?, ?, ?)`)
    .run("citizen-test", "Kigali City", "Gasabo", "Kimironko", "Bibare", "Ruhanga");
  db.prepare(`INSERT INTO waste_requests (id, user_id, province, district, sector, cell, village, waste_types, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run("request-test", "citizen-test", "Kigali City", "Gasabo", "Kimironko", "Bibare", "Ruhanga", JSON.stringify(["Plastic"]), "Completed", "2026-10-01T10:00:00.000Z");
  return db;
};

const admin = { id: "admin-test", role: "admin" };
const citizen = { id: "citizen-test", role: "citizen" };
const measurementPayload = (overrides = {}) => ({
  timestamp: "2026-10-01T09:00:00.000Z",
  wasteType: "Plastic",
  quantity: 12.5,
  unit: "kg",
  locationType: "sector",
  location: { province: "Kigali City", district: "Gasabo", sector: "Kimironko" },
  source: "MANUAL_ENTRY",
  sourceNote: "Scale ticket 14",
  wasteRequestId: "request-test",
  ...overrides,
});

afterEach(() => {
  for (const db of databases) db.close();
  databases.clear();
});

test("creates and persists validated measured kg with an atomic audit entry", () => {
  const db = createDatabase();
  const beforeReports = db.prepare("SELECT id, status, created_at FROM waste_requests").all();
  const result = createMeasuredWaste(db, admin, measurementPayload(), "measure-idempotency-0001");

  assert.equal(result.wasteType, "Plastic");
  assert.equal(result.quantity, 12.5);
  assert.equal(result.unit, "kg");
  assert.equal(result.source, "MANUAL_ENTRY");
  assert.equal(result.locationId, "Kimironko");
  assert.equal(result.wasteRequestId, "request-test");
  assert.equal(result.dataQuality, "MEASURED");

  const audit = db.prepare(`SELECT actor_id, action, previous_state, new_state, recorded_at
    FROM waste_measurement_events WHERE measurement_id = ?`).get(result.measurementId);
  assert.equal(audit.actor_id, admin.id);
  assert.equal(audit.action, "CREATE");
  assert.equal(audit.previous_state, null);
  assert.equal(JSON.parse(audit.new_state).quantity, 12.5);
  assert.ok(audit.recorded_at);
  assert.deepEqual(db.prepare("SELECT id, status, created_at FROM waste_requests").all(), beforeReports);
});

test("allows zero and rejects invalid quantities, units, types, timestamps, sources, and locations", () => {
  const db = createDatabase();
  const zero = createMeasuredWaste(db, admin, measurementPayload({ quantity: 0 }), "measure-idempotency-zero");
  assert.equal(zero.quantity, 0);

  const invalidPayloads = [
    { quantity: -1 },
    { quantity: "3" },
    { quantity: Number.NaN },
    { unit: "tonne" },
    { wasteType: "Unknown" },
    { timestamp: "tomorrow-ish" },
    { timestamp: "2099-01-01T00:00:00.000Z" },
    { source: "IOT_SCALE" },
    { location: { province: "Unknown", district: "Gasabo", sector: "Kimironko" } },
    { wasteRequestId: "missing-request" },
    { wasteRequestId: "request-test", wasteType: "Paper" },
    { locationType: "zone", location: { province: "Kigali City" } },
  ];
  for (const override of invalidPayloads) {
    assert.throws(() => createMeasuredWaste(db, admin, measurementPayload(override), `measure-invalid-${Math.random().toString(36).slice(2)}-key`), (error) => error.status === 400);
  }
});

test("idempotency replays the original create without duplicating measurement or audit", () => {
  const db = createDatabase();
  const first = createMeasuredWaste(db, admin, measurementPayload(), "measurement-idempotency-001");
  const replay = createMeasuredWaste(db, admin, measurementPayload(), "measurement-idempotency-001");
  assert.equal(replay.measurementId, first.measurementId);
  assert.equal(replay.idempotentReplay, true);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM waste_measurements").get().count, 1);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM waste_measurement_events").get().count, 1);
  assert.throws(
    () => createMeasuredWaste(db, admin, measurementPayload({ quantity: 13 }), "measurement-idempotency-001"),
    (error) => error.status === 409,
  );
});

test("reading measured records is bounded, filterable, and returns only stored values", () => {
  const db = createDatabase();
  createMeasuredWaste(db, admin, measurementPayload(), "measurement-filter-001");
  createMeasuredWaste(db, admin, measurementPayload({ timestamp: "2026-10-02T09:00:00.000Z", quantity: 2, wasteRequestId: null }), "measurement-filter-002");

  const result = listMeasuredWaste(db, admin, {
    from: "2026-10-01",
    to: "2026-10-01",
    location_type: "sector",
    location: "Kimironko",
    waste_type: "Plastic",
    source: "MANUAL_ENTRY",
    limit: "1",
  });
  assert.equal(result.status, "MEASURED");
  assert.equal(result.summary.measurementCount, 1);
  assert.equal(result.summary.totalQuantity, 12.5);
  assert.equal(result.summary.unit, "kg");
  assert.equal(result.measurements[0].quantity, 12.5);
  assert.equal(result.measurements[0].dataQuality, "MEASURED");
  assert.equal(result.pagination.hasMore, false);

  const empty = listMeasuredWaste(db, admin, { waste_type: "Glass" });
  assert.equal(empty.status, "NO_MEASURED_WASTE_DATA");
  assert.equal(empty.summary.totalQuantity, null);
  assert.equal(empty.measurements.length, 0);
});

test("rejects unauthorized users and invalid or excessive read filters", () => {
  const db = createDatabase();
  assert.throws(() => createMeasuredWaste(db, null, measurementPayload(), "measurement-unauth-0001"), (error) => error.status === 401);
  assert.throws(() => createMeasuredWaste(db, citizen, measurementPayload(), "measurement-citizen-0001"), (error) => error.status === 403);
  assert.throws(() => listMeasuredWaste(db, null), (error) => error.status === 401);
  assert.throws(() => listMeasuredWaste(db, citizen), (error) => error.status === 403);

  const invalidFilters = [
    { from: "2025-09-30", to: "2026-10-01" },
    { from: "2026-02-30", to: "2026-03-01" },
    { from: "2026-10-02", to: "2026-10-01" },
    { from: "2026-10-01" },
    { location_type: "zone", location: "north" },
    { location_type: "district" },
    { location_type: "district", location: "Unknown" },
    { waste_type: "Other" },
    { source: "IOT_SCALE" },
    { limit: "1000" },
    { unsafe: "SELECT" },
  ];
  for (const filters of invalidFilters) assert.throws(() => listMeasuredWaste(db, admin, filters), (error) => error.status === 400);
  assert.throws(() => parseMeasurementFilters(db, { offset: "10001" }), (error) => error.status === 400);
});

test("measurement quantities do not enter the Phase 2A report-count prediction path", () => {
  const db = createDatabase();
  createMeasuredWaste(db, admin, measurementPayload({ quantity: 500 }), "measurement-prediction-isolation");
  const prediction = generatePrediction(db, admin);
  assert.equal(prediction.source, "local_sqlite.waste_requests");
  assert.equal(prediction.unit, "reports");
  assert.equal(prediction.trainingWindow.activeDays, 1);
  assert.equal(prediction.trainingWindow.startDate, "2026-10-01");
  assert.equal(prediction.predictedQuantity, null);
});