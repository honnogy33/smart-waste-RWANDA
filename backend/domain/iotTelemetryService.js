const { randomBytes } = require("node:crypto");
const { ensureCompanyOrAdmin } = require("./authorization");

const normalizeTelemetry = (payload = {}) => {
  if (!payload || typeof payload !== "object") {
    const error = new Error("Telemetry payload must be an object.");
    error.status = 400;
    throw error;
  }

  const deviceId = String(payload.deviceId || "").trim();
  const binId = String(payload.binId || "").trim();
  const recordedAt = payload.recordedAt ? new Date(payload.recordedAt).toISOString() : new Date().toISOString();

  if (!deviceId || !binId) {
    const error = new Error("deviceId and binId are required.");
    error.status = 400;
    throw error;
  }

  const fillLevel = Number(payload.fillLevel ?? 0);
  const batteryLevel = Number(payload.batteryLevel ?? 0);
  const temperature = Number(payload.temperature ?? 0);
  const latitude = Number(payload.latitude ?? 0);
  const longitude = Number(payload.longitude ?? 0);

  if (!Number.isFinite(fillLevel) || fillLevel < 0 || fillLevel > 100) {
    const error = new Error("fillLevel must be a number between 0 and 100.");
    error.status = 400;
    throw error;
  }

  if (!Number.isFinite(batteryLevel) || batteryLevel < 0 || batteryLevel > 100) {
    const error = new Error("batteryLevel must be a number between 0 and 100.");
    error.status = 400;
    throw error;
  }

  return {
    deviceId,
    binId,
    fillLevel,
    batteryLevel,
    temperature,
    latitude,
    longitude,
    recordedAt,
    deviceStatus: String(payload.deviceStatus || "UNKNOWN").trim() || "UNKNOWN",
    receivedAt: new Date().toISOString(),
  };
};

const listSmartBins = (db, currentUser) => {
  ensureCompanyOrAdmin(currentUser, "Company or administrator access");
  return db.prepare("SELECT * FROM smart_bins ORDER BY created_at DESC LIMIT 200").all();
};

const recordTelemetry = (db, currentUser, payload) => {
  ensureCompanyOrAdmin(currentUser, "Company or administrator access");
  const telemetry = normalizeTelemetry(payload);

  db.prepare(`INSERT OR IGNORE INTO iot_devices (id, device_id, name, status, created_at)
    VALUES (?, ?, ?, ?, ?)`)
    .run(`device-${randomBytes(8).toString("hex")}`, telemetry.deviceId, telemetry.deviceId, "SIMULATED", new Date().toISOString());

  db.prepare(`INSERT OR IGNORE INTO smart_bins (id, bin_id, location_name, latitude, longitude, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .run(`bin-${randomBytes(8).toString("hex")}`, telemetry.binId, telemetry.binId, telemetry.latitude, telemetry.longitude, "SIMULATED", new Date().toISOString());

  const telemetryId = `telemetry-${randomBytes(8).toString("hex")}`;
  db.prepare(`INSERT INTO device_telemetry (
      id, device_id, bin_id, fill_level, battery_level, temperature, latitude, longitude, recorded_at, received_at, device_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(
      telemetryId,
      telemetry.deviceId,
      telemetry.binId,
      telemetry.fillLevel,
      telemetry.batteryLevel,
      telemetry.temperature,
      telemetry.latitude,
      telemetry.longitude,
      telemetry.recordedAt,
      telemetry.receivedAt,
      telemetry.deviceStatus,
    );

  return {
    id: telemetryId,
    deviceId: telemetry.deviceId,
    binId: telemetry.binId,
    fillLevel: telemetry.fillLevel,
    batteryLevel: telemetry.batteryLevel,
    temperature: telemetry.temperature,
    latitude: telemetry.latitude,
    longitude: telemetry.longitude,
    deviceStatus: telemetry.deviceStatus,
    recordedAt: telemetry.recordedAt,
    receivedAt: telemetry.receivedAt,
    status: "SIMULATED",
  };
};

module.exports = {
  recordTelemetry,
  listSmartBins,
  normalizeTelemetry,
};
