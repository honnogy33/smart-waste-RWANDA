const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const { DatabaseSync } = require("node:sqlite");
const { applyPhase1Schema } = require("./phase1Schema");
const { generatePrediction } = require("./predictionEngine");
const { readPredictionHistory } = require("./predictionDataService");

const openDatabase = () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE users (id TEXT PRIMARY KEY);
    CREATE TABLE waste_requests (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      province TEXT NOT NULL DEFAULT '',
      district TEXT NOT NULL DEFAULT '',
      sector TEXT NOT NULL DEFAULT '',
      cell TEXT NOT NULL DEFAULT '',
      village TEXT NOT NULL DEFAULT '',
      waste_types TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'Pending',
      created_at TEXT NOT NULL
    );
  `);
  applyPhase1Schema(db);
  db.prepare("INSERT INTO users (id) VALUES (?)").run("prediction-admin");
  db.prepare("INSERT INTO user_permissions (user_id, permission) VALUES (?, ?)")
    .run("prediction-admin", "prediction:read");
  return db;
};

const admin = { id: "prediction-admin", role: "admin" };
const isoDay = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);

const addReport = (db, { id, offset, wasteTypes = ["Plastic"], district = "Gasabo", sector = "Kimironko", status = "Pending" }) => {
  db.prepare(`INSERT INTO waste_requests (id, user_id, province, district, sector, waste_types, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(id, "citizen-1", "Kigali City", district, sector, JSON.stringify(wasteTypes), status, `${isoDay(offset)}T12:00:00.000Z`);
};

const databases = new Set();
const createDatabase = () => {
  const db = openDatabase();
  databases.add(db);
  return db;
};

afterEach(() => {
  for (const db of databases) db.close();
  databases.clear();
});

test("history aggregation groups actual request counts by date, location, and waste type", () => {
  const db = createDatabase();
  addReport(db, { id: "a", offset: -20, wasteTypes: ["Plastic"] });
  addReport(db, { id: "b", offset: -20, wasteTypes: ["Organic"] });
  addReport(db, { id: "c", offset: -19, wasteTypes: ["Plastic"] });
  addReport(db, { id: "d", offset: -19, wasteTypes: ["Plastic"], district: "Rwamagana", sector: "Kigabiro" });

  const history = readPredictionHistory(db, admin, {
    horizon: "1d",
    location_type: "district",
    location: "Gasabo",
    waste_type: "Plastic",
  });

  assert.equal(history.totalReports, 2);
  assert.equal(history.dailyHistory.length, 2);
  assert.deepEqual(history.dailyHistory.map((entry) => entry.reportCount), [1, 1]);
  assert.deepEqual(history.locationScope, { type: "district", id: "Gasabo" });
  assert.equal(history.wasteType, "Plastic");
  assert.equal(history.dataAsOf, `${isoDay(-19)}T12:00:00.000Z`);
  assert.deepEqual(history.availableFilters.wasteTypes, ["Organic", "Plastic"]);
  assert.ok(history.availableFilters.locations.some((location) => location.locationType === "sector" && location.locationId === "Kimironko"));
});

test("moving-average baseline is deterministic and available only at horizon-specific history thresholds", () => {
  const db = createDatabase();
  for (let offset = -89; offset <= 0; offset += 1) {
    addReport(db, { id: `daily-${offset}`, offset, wasteTypes: [offset % 2 ? "Plastic" : "Organic"] });
  }

  const first = generatePrediction(db, admin, { horizon: "7d" });
  const second = generatePrediction(db, admin, { horizon: "7d" });
  assert.equal(first.status, "BASELINE");
  assert.equal(first.predictedQuantity, 7);
  assert.equal(first.baselineDailyAverage, 1);
  assert.equal(first.unit, "reports");
  assert.equal(first.confidence, null);
  assert.equal(first.lowerBound, null);
  assert.equal(first.upperBound, null);
  assert.equal(first.modelVersion, "daily-report-moving-average-v1");
  assert.equal(first.source, "local_sqlite.waste_requests");
  assert.equal(first.dataAsOf, `${isoDay(0)}T12:00:00.000Z`);
  assert.equal(first.trainingWindow.calendarDays, 90);
  assert.equal(first.trainingWindow.activeDays, 90);
  assert.equal(first.predictedQuantity, second.predictedQuantity);

  for (const horizon of ["1d", "7d", "14d", "30d"]) {
    assert.equal(generatePrediction(db, admin, { horizon }).status, "BASELINE");
  }
});

test("insufficient history returns no forecast, confidence, or fabricated data timestamp", () => {
  const db = createDatabase();
  addReport(db, { id: "single-day", offset: -1 });

  const result = generatePrediction(db, admin, { horizon: "7d" });

  assert.equal(result.status, "INSUFFICIENT_DATA");
  assert.equal(result.predictedQuantity, null);
  assert.equal(result.baselineDailyAverage, null);
  assert.equal(result.confidence, null);
  assert.equal(result.dataAsOf, `${isoDay(-1)}T12:00:00.000Z`);
  assert.equal(result.trainingWindow.calendarDays, 1);
  assert.match(result.note, /requires at least 28 calendar days and 8 active reporting days/);
});

test("invalid filters are rejected and prediction reads cannot mutate operational records", () => {
  const db = createDatabase();
  addReport(db, { id: "stable-report", offset: -1, status: "Scheduled" });
  const before = db.prepare("SELECT id, status, created_at FROM waste_requests ORDER BY id").all();
  const usersBefore = db.prepare("SELECT COUNT(*) AS count FROM users").get().count;
  const predictionsBefore = db.prepare("SELECT COUNT(*) AS count FROM ai_predictions").get().count;

  const invalidFilters = [
    { horizon: "3d" },
    { waste_type: "Glass-like" },
    { location_type: "zone", location: "north" },
    { location_type: "district" },
    { location_type: "district", location: "Missing" },
    { unsupported: "SELECT * FROM users" },
  ];
  for (const filters of invalidFilters) {
    assert.throws(() => generatePrediction(db, admin, filters), (error) => error.status === 400);
  }

  generatePrediction(db, admin);
  const after = db.prepare("SELECT id, status, created_at FROM waste_requests ORDER BY id").all();
  assert.deepEqual(after, before);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM users").get().count, usersBefore);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM ai_predictions").get().count, predictionsBefore);
});

test("prediction reads require authentication and explicit prediction:read permission", () => {
  const db = createDatabase();
  assert.throws(() => readPredictionHistory(db, null), (error) => error.status === 401);
  assert.throws(() => readPredictionHistory(db, { id: "citizen-1", role: "citizen" }), (error) => error.status === 403);
  assert.throws(() => readPredictionHistory(db, { id: "company-1", role: "company" }), (error) => error.status === 403);
  assert.throws(() => readPredictionHistory(db, { id: "other-admin", role: "admin" }), (error) => error.status === 403);
  assert.equal(readPredictionHistory(db, admin).source, "local_sqlite.waste_requests");
});