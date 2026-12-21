const { createServer } = require("node:http");
const { createHmac, randomBytes, scryptSync, timingSafeEqual } = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");
const path = require("node:path");
const fs = require("node:fs");
const {
  getAllProvinces,
  getDistrictsByProvince,
  getSectorsByDistrict,
  getCellsBySector,
  getVillagesByCell,
} = require("rwanda-geo");
const { answerAssistant } = require("./aiAssistant");
const { applyPhase1Schema } = require("./domain/phase1Schema");
const { applyPhase2BSchema } = require("./domain/phase2bSchema");
const { buildAnalyticsOverview } = require("./domain/analyticsReadService");
const { generatePrediction } = require("./domain/predictionEngine");
const { getMeasurementReadiness, calculateMeasurementQuantityBaseline } = require("./domain/measurementReadinessService");
const { listRecommendations, createRecommendation, approveRecommendation, rejectRecommendation } = require("./domain/recommendationService");
const { createMeasuredWaste, listMeasuredWaste } = require("./domain/measuredWasteService");
const {
  PREDICTION_READ_PERMISSION,
  ANALYTICS_READ_PERMISSION,
  RECOMMENDATION_APPROVE_PERMISSION,
  WASTE_MEASUREMENT_CREATE_PERMISSION,
  WASTE_MEASUREMENT_READ_PERMISSION,
} = require("./domain/authorization");
const { recordTelemetry, listSmartBins } = require("./domain/iotTelemetryService");

const TOKEN_LIFETIME_SECONDS = 8 * 60 * 60;
const MAX_BODY_BYTES = 32 * 1024;
const attemptBuckets = new Map();
const assistantBuckets = new Map();

const base64url = (value) => Buffer.from(value).toString("base64url");
const sendJson = (response, status, payload) => {
  response.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  response.end(JSON.stringify(payload));
};
const sendText = (response, status, value) => {
  response.writeHead(status, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" });
  response.end(value);
};

const signToken = (payload, secret) => {
  const header = base64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = base64url(JSON.stringify(payload));
  const signature = createHmac("sha256", secret).update(`${header}.${body}`).digest("base64url");
  return `${header}.${body}.${signature}`;
};

const verifyToken = (token, secret) => {
  const [header, body, signature] = (token || "").split(".");
  if (!header || !body || !signature) return null;
  const expected = createHmac("sha256", secret).update(`${header}.${body}`).digest();
  const supplied = Buffer.from(signature, "base64url");
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    return payload.exp > Math.floor(Date.now() / 1000) ? payload : null;
  } catch {
    return null;
  }
};

const hashPassword = (password, salt = randomBytes(16).toString("hex")) =>
  `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;

const normalizePhone = (phone) => {
  const digits = String(phone || "").replace(/\D/g, "");
  return digits.startsWith("250") ? digits.slice(3) : digits.replace(/^0/, "");
};

const verifyPassword = (password, storedHash) => {
  const [salt, expectedHex] = (storedHash || "").split(":");
  if (!salt || !expectedHex) return false;
  const expected = Buffer.from(expectedHex, "hex");
  const actual = scryptSync(password, salt, expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
};

const provinceNameAliases = {
  Southern: "Southern Province",
  Western: "Western Province",
  Northern: "Northern Province",
  Eastern: "Eastern Province",
};

const findNamedLocation = (locations, name) =>
  locations.find((location) => location.name.toLowerCase() === String(name || "").trim().toLowerCase());

const resolveLocationPath = (provinceName, districtName, sectorName) => {
  const canonicalProvinceName = provinceNameAliases[provinceName] || provinceName;
  const province = findNamedLocation(getAllProvinces(), canonicalProvinceName);
  if (!province) return null;
  const district = findNamedLocation(getDistrictsByProvince(province.code), districtName);
  if (!district) return null;
  const sector = findNamedLocation(getSectorsByDistrict(district.code), sectorName);
  return sector ? { province, district, sector } : null;
};

const resolveRegistrationAddress = (data) => {
  const locationPath = resolveLocationPath(data.province, data.district, data.sector);
  if (!locationPath) return null;
  if (!data.cell && !data.village) return locationPath;
  if (!data.cell) return null;
  const cell = findNamedLocation(getCellsBySector(locationPath.sector.code), data.cell);
  if (!cell) return null;
  if (!data.village) return { ...locationPath, cell };
  const village = findNamedLocation(getVillagesByCell(cell.code), data.village);
  return village ? { ...locationPath, cell, village } : null;
};

const publicUser = (user) => ({
  id: user.id,
  fullName: user.fullName,
  nationalId: user.nationalId,
  phone: user.phone,
  email: user.email || "",
  province: user.province,
  district: user.district,
  sector: user.sector,
  cell: user.cell || "",
  village: user.village || "",
  houseNumber: user.houseNumber || "",
  ecoPoints: user.ecoPoints || 0,
  role: user.role,
});

const createWasteRequest = (db, user, data, source = "Web") => {
  if (user.role === "admin") throw Object.assign(new Error("Admin accounts cannot submit citizen reports."), { status: 403 });
  const { wasteTypes, scheduledDate = null, timeSlot = null, description = "" } = data;
  if (!Array.isArray(wasteTypes) || wasteTypes.length === 0) throw Object.assign(new Error("Select at least one waste type."), { status: 400 });
  const province = data.province || user.province;
  const district = data.district || user.district;
  const sector = data.sector || user.sector;
  const cell = data.cell || user.cell;
  const village = data.village || user.village;
  const houseNumber = data.houseNumber || user.houseNumber;
  if (![province, district, sector].every((value) => typeof value === "string" && value.trim())) throw Object.assign(new Error("Complete the report address."), { status: 400 });

  const status = scheduledDate ? "Scheduled" : "Pending";
  const id = randomBytes(12).toString("hex");
  const createdAt = new Date().toISOString();
  db.prepare(`INSERT INTO waste_requests (id, user_id, full_name, phone, email, province, district, sector, cell, village, house_number, waste_types, description, scheduled_date, time_slot, status, source, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(id, user.id, user.fullName, user.phone, user.email, province, district, sector, cell, village, houseNumber, JSON.stringify(wasteTypes), description, scheduledDate, timeSlot, status, source, createdAt);
  return { id, userId: user.id, fullName: user.fullName, phone: user.phone, email: user.email, province, district, sector, cell, village, houseNumber, wasteTypes, description, scheduledDate, timeSlot, status, responseNotes: "", source, createdAt };
};

const createAdminAuthServer = ({ username, password, jwtSecret = process.env.SMART_WASTE_JWT_SECRET || randomBytes(32).toString("base64url"), ussdGatewaySecret = process.env.SMART_WASTE_USSD_GATEWAY_SECRET, adminPhone = process.env.SMART_WASTE_ADMIN_PHONE, recommendationApproverUsernames = process.env.SMART_WASTE_RECOMMENDATION_APPROVER_USERNAMES || "", predictionReaderUsernames = process.env.SMART_WASTE_PREDICTION_READER_USERNAMES, measurementReaderUsernames = process.env.SMART_WASTE_MEASUREMENT_READER_USERNAMES, measurementCreatorUsernames = process.env.SMART_WASTE_MEASUREMENT_CREATOR_USERNAMES || "", dbPath = process.env.SMART_WASTE_DB_PATH || path.join(__dirname, "smart-waste.sqlite") }) => {
  fs.mkdirSync(path.dirname(path.resolve(dbPath)), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      national_id TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('citizen', 'company', 'admin')),
      province TEXT NOT NULL DEFAULT '',
      district TEXT NOT NULL DEFAULT '',
      sector TEXT NOT NULL DEFAULT '',
      cell TEXT NOT NULL DEFAULT '',
      village TEXT NOT NULL DEFAULT '',
      house_number TEXT NOT NULL DEFAULT '',
      eco_points INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS waste_requests (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id),
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      province TEXT NOT NULL,
      district TEXT NOT NULL,
      sector TEXT NOT NULL,
      cell TEXT NOT NULL DEFAULT '',
      village TEXT NOT NULL DEFAULT '',
      house_number TEXT NOT NULL DEFAULT '',
      waste_types TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      scheduled_date TEXT,
      time_slot TEXT,
      status TEXT NOT NULL DEFAULT 'Pending',
      response_notes TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL DEFAULT 'Web',
      collector TEXT,
      company_id TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS waste_requests_user_id_idx ON waste_requests(user_id);
    CREATE INDEX IF NOT EXISTS waste_requests_created_at_idx ON waste_requests(created_at);
    CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique ON users(email) WHERE email <> '';
  `);
  const reportColumns = new Set(db.prepare("PRAGMA table_info(waste_requests)").all().map((column) => column.name));
  if (!reportColumns.has("source")) db.exec("ALTER TABLE waste_requests ADD COLUMN source TEXT NOT NULL DEFAULT 'Web'");
  applyPhase1Schema(db);
  applyPhase2BSchema(db);

  if (username && password) {
    const configuredUsername = String(username).trim();
    const configuredAdmin = db.prepare("SELECT id, national_id FROM users WHERE role = 'admin' AND national_id = ?").get(configuredUsername);
    const existingAdmin = db.prepare("SELECT id, national_id FROM users WHERE role = 'admin' LIMIT 1").get();
    if (configuredAdmin) {
      db.prepare("UPDATE users SET password_hash = ?, phone = ? WHERE id = ?").run(hashPassword(password), `admin:${configuredUsername}`, configuredAdmin.id);
    } else if (existingAdmin) {
      db.prepare("UPDATE users SET national_id = ?, phone = ?, password_hash = ?, full_name = 'Administrator' WHERE id = ?")
        .run(configuredUsername, `admin:${configuredUsername}`, hashPassword(password), existingAdmin.id);
    } else {
      db.prepare(`INSERT INTO users
        (id, full_name, national_id, phone, password_hash, role, created_at)
        VALUES (?, ?, ?, ?, ?, 'admin', ?)`)
        .run(`admin-${randomBytes(12).toString("hex")}`, "Administrator", configuredUsername, `admin:${configuredUsername}`, hashPassword(password), new Date().toISOString());
    }
  }
  const adminUsername = username || db.prepare("SELECT national_id FROM users WHERE role = 'admin' LIMIT 1").get()?.national_id;
  db.prepare("DELETE FROM user_permissions WHERE permission = ?").run(RECOMMENDATION_APPROVE_PERMISSION);
  const grantRecommendationApproval = db.prepare(`INSERT OR IGNORE INTO user_permissions (user_id, permission)
    SELECT id, ? FROM users WHERE role = 'admin' AND lower(national_id) = ?`);
  String(recommendationApproverUsernames).split(",").map((value) => value.trim().toLowerCase()).filter(Boolean)
    .forEach((approverUsername) => grantRecommendationApproval.run(RECOMMENDATION_APPROVE_PERMISSION, approverUsername));
  db.prepare("DELETE FROM user_permissions WHERE permission = ?").run(PREDICTION_READ_PERMISSION);
  const readers = String(predictionReaderUsernames || adminUsername || "");
  const grantPredictionRead = db.prepare(`INSERT OR IGNORE INTO user_permissions (user_id, permission)
    SELECT id, ? FROM users WHERE role = 'admin' AND lower(national_id) = ?`);
  String(readers).split(",").map((value) => value.trim().toLowerCase()).filter(Boolean)
    .forEach((readerUsername) => grantPredictionRead.run(PREDICTION_READ_PERMISSION, readerUsername));
  db.prepare("DELETE FROM user_permissions WHERE permission = ?").run(ANALYTICS_READ_PERMISSION);
  const grantAnalyticsRead = db.prepare(`INSERT OR IGNORE INTO user_permissions (user_id, permission)
    SELECT id, ? FROM users WHERE role = 'admin' AND lower(national_id) = ?`);
  const analyticsReaders = String(adminUsername || "");
  analyticsReaders.split(",").map((value) => value.trim().toLowerCase()).filter(Boolean)
    .forEach((readerUsername) => grantAnalyticsRead.run(ANALYTICS_READ_PERMISSION, readerUsername));
  const measurementReaders = String(measurementReaderUsernames || adminUsername || "");
  const measurementCreators = String(measurementCreatorUsernames || "");
  for (const [permission, usernames] of [
    [WASTE_MEASUREMENT_READ_PERMISSION, measurementReaders],
    [WASTE_MEASUREMENT_CREATE_PERMISSION, measurementCreators],
  ]) {
    db.prepare("DELETE FROM user_permissions WHERE permission = ?").run(permission);
    const grant = db.prepare(`INSERT OR IGNORE INTO user_permissions (user_id, permission)
      SELECT id, ? FROM users WHERE role = 'admin' AND lower(national_id) = ?`);
    usernames.split(",").map((value) => value.trim().toLowerCase()).filter(Boolean)
      .forEach((authorizedUsername) => grant.run(permission, authorizedUsername));
  }

  const getUserById = db.prepare(`SELECT id, full_name AS fullName, national_id AS nationalId, phone, email,
    province, district, sector, cell, village, house_number AS houseNumber, eco_points AS ecoPoints, role
    FROM users WHERE id = ?`);
  const getUserByLogin = db.prepare(`SELECT id, full_name AS fullName, national_id AS nationalId, phone, email,
    province, district, sector, cell, village, house_number AS houseNumber, eco_points AS ecoPoints,
    role, password_hash AS passwordHash FROM users WHERE national_id = ? OR phone = ? OR email = ?`);

  const issueSession = (user) => {
    const issuedAt = Math.floor(Date.now() / 1000);
    const token = signToken({ sub: user.id, role: user.role, iat: issuedAt, exp: issuedAt + TOKEN_LIFETIME_SECONDS }, jwtSecret);
    return { token, user: publicUser(user) };
  };

  const registrationChallenges = new Map();
  const registrationChallengeAttempts = new Map();
  const registrationAttempts = new Map();
  const server = createServer((request, response) => {
    const url = new URL(request.url, "http://127.0.0.1");
    if (request.method === "OPTIONS") {
      response.writeHead(204, { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization,content-type", "access-control-allow-methods": "GET,POST,PATCH,OPTIONS" });
      return response.end();
    }
    if (request.method === "GET" && url.pathname === "/api/health") return sendJson(response, 200, { ok: true, service: "local-waste-api" });

    if (request.method === "POST" && url.pathname === "/api/ussd/gateway") {
      if (!ussdGatewaySecret) return sendText(response, 503, "END Live USSD gateway is not configured.");
      const suppliedSecret = Buffer.from(request.headers["x-ussd-gateway-secret"] || "");
      const expectedSecret = Buffer.from(ussdGatewaySecret);
      if (suppliedSecret.length !== expectedSecret.length || !timingSafeEqual(suppliedSecret, expectedSecret)) return sendText(response, 401, "END Unauthorized USSD gateway.");
      let body = "";
      request.on("data", (chunk) => {
        body += chunk;
        if (Buffer.byteLength(body) > MAX_BODY_BYTES) request.destroy();
      });
      request.on("end", async () => {
        let data;
        try {
          data = JSON.parse(body || "{}");
        } catch {
          return sendText(response, 400, "END Invalid USSD request.");
        }
        const digits = String(data.phoneNumber || "").replace(/\D/g, "");
        if (digits.length < 9 || digits.length > 12) return sendText(response, 400, "END A valid caller phone number is required.");
        const steps = String(data.text || "").split("*").filter(Boolean);
        if (adminPhone && normalizePhone(digits) === normalizePhone(adminPhone)) {
          if (!steps.length) return sendText(response, 200, "CON Smart Waste Admin\n1. Summary\n2. Review pending reports\n0. Exit");
          if (steps[0] === "0") return sendText(response, 200, "END Goodbye.");
          if (steps[0] === "1") {
            const citizens = db.prepare("SELECT COUNT(*) AS total FROM users WHERE role = 'citizen'").get().total;
            const reports = db.prepare(`SELECT COUNT(*) AS total,
              SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) AS pending,
              SUM(CASE WHEN status = 'Scheduled' THEN 1 ELSE 0 END) AS scheduled,
              SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed
              FROM waste_requests`).get();
            return sendText(response, 200, `END Citizens: ${citizens}\nReports: ${reports.total}\nPending: ${reports.pending || 0}\nScheduled: ${reports.scheduled || 0}\nCompleted: ${reports.completed || 0}`);
          }
          if (steps[0] === "2") {
            const pendingReports = db.prepare(`SELECT id, waste_types AS wasteTypes, district, sector
              FROM waste_requests WHERE status = 'Pending' ORDER BY created_at DESC LIMIT 5`).all();
            if (steps.length === 1) {
              if (!pendingReports.length) return sendText(response, 200, "END No pending reports.");
              const list = pendingReports.map((report, index) => `${index + 1}. ${JSON.parse(report.wasteTypes).join(", ")} ${report.id.slice(0, 6)}`).join("\n");
              return sendText(response, 200, `CON Pending reports:\n${list}\n0. Back`);
            }
            const selected = Number(steps[1]) - 1;
            const report = Number.isInteger(selected) ? pendingReports[selected] : null;
            if (!report) return sendText(response, 200, "END Report not found. Open the menu again.");
            if (steps.length === 2) return sendText(response, 200, `CON ${JSON.parse(report.wasteTypes).join(", ")} in ${report.sector}, ${report.district}\nRef: ${report.id.slice(0, 8)}\n1. Accept / schedule\n2. Complete\n3. Reject\n0. Back`);
            const update = {
              "1": { status: "Scheduled", note: "Accepted by administrator via USSD." },
              "2": { status: "Completed", note: "Marked completed by administrator via USSD." },
              "3": { status: "Rejected", note: "Rejected by administrator via USSD." },
            }[steps[2]];
            if (!update) return sendText(response, 200, "END Invalid action.");
            const result = db.prepare("UPDATE waste_requests SET status = ?, response_notes = ? WHERE id = ? AND status = 'Pending'").run(update.status, update.note, report.id);
            return result.changes
              ? sendText(response, 200, `END Report ${report.id.slice(0, 8)} updated: ${update.status}.`)
              : sendText(response, 200, "END Report was already updated. Open the menu again.");
          }
          return sendText(response, 200, "END Invalid choice.");
        }
        const national = digits.startsWith("250") ? digits.slice(3) : digits.replace(/^0/, "");
        const phoneCandidates = [...new Set([digits, national, `0${national}`, `250${national}`, `+250${national}`])];
        const placeholders = phoneCandidates.map(() => "?").join(",");
        const caller = db.prepare(`SELECT id, full_name AS fullName, national_id AS nationalId, phone, email, province, district, sector, cell, village, house_number AS houseNumber, eco_points AS ecoPoints, role FROM users WHERE replace(replace(replace(phone, '+', ''), ' ', ''), '-', '') IN (${placeholders}) AND role = 'citizen'`).get(...phoneCandidates);
        if (!caller) return sendText(response, 404, "END No citizen account found for this phone. Register on the website first.");

        if (!steps.length) return sendText(response, 200, "CON Smart Waste Rwanda\n1. Report waste\n2. My reports and status\n3. Book pickup\n4. Help\n0. Exit");
        if (steps[0] === "1") {
          if (steps.length === 1) return sendText(response, 200, "CON Choose waste type:\n1. Plastic\n2. Organic\n3. Mixed\n4. E-Waste\n5. Paper\n6. Glass\n0. Back");
          const wasteType = { "1": "Plastic", "2": "Organic", "3": "Mixed", "4": "E-Waste", "5": "Paper", "6": "Glass" }[steps[1]];
          if (!wasteType) return sendText(response, 200, "END Invalid waste type.");
          const report = createWasteRequest(db, caller, { wasteTypes: [wasteType], description: "Submitted via USSD" }, "USSD");
          return sendText(response, 200, `END ${wasteType} report ${report.id.slice(0, 8)} submitted. Status: ${report.status}.`);
        }
        if (steps[0] === "2") {
          const report = steps[1]
            ? db.prepare("SELECT id, status FROM waste_requests WHERE user_id = ? AND id LIKE ? LIMIT 1").get(caller.id, `${steps[1]}%`)
            : db.prepare("SELECT id, status FROM waste_requests WHERE user_id = ? ORDER BY created_at DESC LIMIT 1").get(caller.id);
          if (!report) return sendText(response, 200, "END No report found for this account.");
          return sendText(response, 200, `END Report ${report.id.slice(0, 8)} is ${report.status}.`);
        }
        if (steps[0] === "3") {
          if (steps.length === 1) return sendText(response, 200, "CON Choose pickup:\n1. Tomorrow morning\n2. Tomorrow afternoon\n0. Back");
          const slot = { "1": "Morning (8:00 - 12:00)", "2": "Afternoon (13:00 - 17:00)" }[steps[1]];
          if (!slot) return sendText(response, 200, "END Booking cancelled.");
          const report = db.prepare("SELECT id FROM waste_requests WHERE user_id = ? ORDER BY created_at DESC LIMIT 1").get(caller.id);
          const scheduledDate = new Date(Date.now() + 86400000).toISOString();
          if (report) {
            db.prepare("UPDATE waste_requests SET scheduled_date = ?, time_slot = ?, status = 'Scheduled' WHERE id = ? AND user_id = ?").run(scheduledDate, slot, report.id, caller.id);
          } else {
            createWasteRequest(db, caller, { wasteTypes: ["Mixed"], description: "Pickup booked via USSD", scheduledDate, timeSlot: slot }, "USSD");
          }
          return sendText(response, 200, `END Pickup scheduled for tomorrow, ${slot}.`);
        }
        if (steps[0] === "4") return sendText(response, 200, "END Sign in on the website to submit a report in the browser simulator. Dial *123# from a connected phone to use this menu.");
        if (steps[0] === "0") return sendText(response, 200, "END Goodbye.");
        return sendText(response, 200, "END Invalid choice.");
      });
      return;
    }

    const address = request.socket.remoteAddress || "unknown";
    const now = Date.now();
    const attempts = (attemptBuckets.get(address) || []).filter((timestamp) => now - timestamp < 15 * 60 * 1000);
    const authHeader = request.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    const claims = authHeader && jwtSecret ? verifyToken(authHeader, jwtSecret) : null;
    const currentUser = claims?.sub ? getUserById.get(claims.sub) : null;

    if (request.method === "GET" && url.pathname === "/api/auth/register-challenge") {
      const recent = (registrationChallengeAttempts.get(address) || []).filter((timestamp) => now - timestamp < 15 * 60 * 1000);
      if (recent.length >= 30) return sendJson(response, 429, { error: "Too many verification requests. Try again later." });
      registrationChallengeAttempts.set(address, [...recent, now]);
      for (const [challengeId, challenge] of registrationChallenges) {
        if (challenge.expiresAt <= now) registrationChallenges.delete(challengeId);
      }
      const firstNumber = randomBytes(1)[0] % 8 + 2;
      const secondNumber = randomBytes(1)[0] % 8 + 2;
      const challengeId = randomBytes(24).toString("base64url");
      registrationChallenges.set(challengeId, {
        address,
        answer: firstNumber + secondNumber,
        issuedAt: now,
        expiresAt: now + 10 * 60 * 1000,
      });
      return sendJson(response, 200, { challengeId, question: `What is ${firstNumber} + ${secondNumber}?` });
    }

    if (request.method === "GET" && url.pathname === "/api/auth/location-options") {
      const level = url.searchParams.get("level");
      const locationPath = resolveLocationPath(
        url.searchParams.get("province"),
        url.searchParams.get("district"),
        url.searchParams.get("sector"),
      );
      if (!locationPath) return sendJson(response, 400, { error: "Choose a valid province, district, and sector first." });
      if (level === "cells") {
        return sendJson(response, 200, { options: getCellsBySector(locationPath.sector.code).map((cell) => cell.name) });
      }
      if (level === "villages") {
        const cell = findNamedLocation(getCellsBySector(locationPath.sector.code), url.searchParams.get("cell"));
        if (!cell) return sendJson(response, 400, { error: "Choose a valid cell first." });
        return sendJson(response, 200, { options: getVillagesByCell(cell.code).map((village) => village.name) });
      }
      return sendJson(response, 400, { error: "Choose a valid location level." });
    }

    if (request.method === "GET" && url.pathname === "/api/auth/session") {
      return currentUser
        ? sendJson(response, 200, { user: publicUser(currentUser) })
        : sendJson(response, 401, { error: "Session expired. Sign in again." });
    }

    if (request.method === "GET" && url.pathname === "/api/admin/stats") {
      if (!currentUser || currentUser.role !== "admin") return sendJson(response, 403, { error: "Administrator access is required." });
      const citizens = db.prepare("SELECT COUNT(*) AS total FROM users WHERE role = 'citizen'").get().total;
      const reports = db.prepare(`SELECT COUNT(*) AS total,
        SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) AS pending,
        SUM(CASE WHEN status IN ('Scheduled', 'In Progress') THEN 1 ELSE 0 END) AS accepted,
        SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed,
        SUM(CASE WHEN status = 'Rejected' THEN 1 ELSE 0 END) AS rejected,
        SUM(CASE WHEN source = 'USSD' THEN 1 ELSE 0 END) AS ussdReports,
        SUM(CASE WHEN source = 'Web' THEN 1 ELSE 0 END) AS webReports
        FROM waste_requests`).get();
      return sendJson(response, 200, {
        citizens,
        total: reports.total,
        pending: reports.pending || 0,
        accepted: reports.accepted || 0,
        completed: reports.completed || 0,
        rejected: reports.rejected || 0,
        ussdReports: reports.ussdReports || 0,
        webReports: reports.webReports || 0,
      });
    }

    if (
      (request.method === "POST" && [
        "/api/auth/register",
        "/api/auth/login",
        "/api/auth/admin-login",
        "/api/requests",
        "/api/ussd/report",
        "/api/assistant/chat",
        "/api/v1/recommendations",
        "/api/v1/waste-measurements",
        "/api/v1/iot/telemetry",
      ].includes(url.pathname))
      || (request.method === "POST" && /^\/api\/requests\/[^/]+\/appointment$/.test(url.pathname))
      || (request.method === "POST" && /^\/api\/v1\/recommendations\/[^/]+\/(approve|reject)$/.test(url.pathname))
      || (request.method === "PATCH" && /^\/api\/requests\/[^/]+$/.test(url.pathname))
    ) {
      let body = "";
      request.on("data", (chunk) => {
        body += chunk;
        if (Buffer.byteLength(body) > MAX_BODY_BYTES) {
          sendJson(response, 413, { error: "Request is too large." });
          request.destroy();
        }
      });
      request.on("end", async () => {
        let data;
        try {
          data = body ? JSON.parse(body) : {};
        } catch {
          return sendJson(response, 400, { error: "Invalid request." });
        }

        if (request.method === "POST" && url.pathname === "/api/auth/admin-login") {
          if (!adminUsername) return sendJson(response, 503, { error: "No administrator account is configured." });
          if (attempts.length >= 8) return sendJson(response, 429, { error: "Too many sign-in attempts. Try again later." });
          if (typeof data.username !== "string" || typeof data.password !== "string" || data.username.toLowerCase() !== adminUsername.toLowerCase() || !verifyPassword(data.password, db.prepare("SELECT password_hash FROM users WHERE role = 'admin' AND national_id = ?").get(adminUsername)?.password_hash)) {
            attempts.push(now);
            attemptBuckets.set(address, attempts);
            return sendJson(response, 401, { error: "Invalid administrator username or password." });
          }
          attemptBuckets.delete(address);
          const admin = db.prepare("SELECT id, full_name AS fullName, national_id AS nationalId, phone, email, province, district, sector, cell, village, house_number AS houseNumber, eco_points AS ecoPoints, role FROM users WHERE role = 'admin' AND national_id = ?").get(adminUsername);
          return sendJson(response, 200, issueSession(admin));
        }

        if (request.method === "POST" && url.pathname === "/api/v1/recommendations") {
          try {
            return sendJson(response, 201, createRecommendation(db, currentUser, data));
          } catch (error) {
            return sendJson(response, error.status || 400, { error: error.message || "Could not create recommendation." });
          }
        }

        if (request.method === "POST" && url.pathname === "/api/v1/waste-measurements") {
          try {
            return sendJson(response, 201, createMeasuredWaste(db, currentUser, data, request.headers["idempotency-key"]));
          } catch (error) {
            return sendJson(response, error.status || 400, { error: error.message || "Could not create measured waste record." });
          }
        }

        if (request.method === "POST" && /^\/api\/v1\/recommendations\/[^/]+\/(approve|reject)$/.test(url.pathname)) {
          try {
            const recommendationId = decodeURIComponent(url.pathname.split("/").slice(4, 5)[0]);
            if (url.pathname.endsWith("/approve")) {
              return sendJson(response, 200, approveRecommendation(db, currentUser, recommendationId, data.reason));
            }
            return sendJson(response, 200, rejectRecommendation(db, currentUser, recommendationId, data.reason));
          } catch (error) {
            return sendJson(response, error.status || 400, { error: error.message || "Could not update recommendation." });
          }
        }

        if (request.method === "POST" && url.pathname === "/api/v1/iot/telemetry") {
          try {
            return sendJson(response, 201, recordTelemetry(db, currentUser, data));
          } catch (error) {
            return sendJson(response, error.status || 400, { error: error.message || "Could not store telemetry." });
          }
        }

        if (request.method === "POST" && url.pathname === "/api/assistant/chat") {
          const recentAttempts = (assistantBuckets.get(address) || []).filter((timestamp) => now - timestamp < 60 * 1000);
          if (recentAttempts.length >= 20) return sendJson(response, 429, { error: "Assistant is busy. Please try again in a minute." });
          assistantBuckets.set(address, [...recentAttempts, now]);
          if (typeof data.message !== "string" || !data.message.trim()) return sendJson(response, 400, { error: "Enter a question for the assistant." });
          if (data.message.length > 1200) return sendJson(response, 413, { error: "Please shorten your message." });
          const ownReports = currentUser
            ? db.prepare(`SELECT id, waste_types AS wasteTypes, status, scheduled_date AS scheduledDate, time_slot AS timeSlot, response_notes AS responseNotes
                FROM waste_requests WHERE user_id = ? ORDER BY created_at DESC LIMIT 10`).all(currentUser.id).map((report) => ({ ...report, wasteTypes: JSON.parse(report.wasteTypes) }))
            : [];
          const adminStats = currentUser?.role === "admin" ? (() => {
            const counts = db.prepare(`SELECT COUNT(*) AS total,
              SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) AS pending,
              SUM(CASE WHEN status IN ('Scheduled', 'In Progress') THEN 1 ELSE 0 END) AS accepted,
              SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed,
              SUM(CASE WHEN status = 'Rejected' THEN 1 ELSE 0 END) AS rejected,
              SUM(CASE WHEN source = 'Web' THEN 1 ELSE 0 END) AS webReports,
              SUM(CASE WHEN source = 'USSD' THEN 1 ELSE 0 END) AS ussdReports
              FROM waste_requests`).get();
            return { citizens: db.prepare("SELECT COUNT(*) AS total FROM users WHERE role = 'citizen'").get().total, ...counts };
          })() : undefined;
          try {
            const result = await answerAssistant({
              message: data.message.trim(),
              language: data.language,
              history: Array.isArray(data.history) ? data.history : [],
              user: currentUser,
              reports: ownReports,
              adminStats,
            });
            return sendJson(response, 200, result);
          } catch {
            return sendJson(response, 502, { error: "The assistant is temporarily unavailable. Please try again." });
          }
        }

        if (request.method === "POST" && url.pathname === "/api/auth/register") {
          const { fullName, nationalId, phone, email = "", password: citizenPassword, province, district, sector, cell = "", village = "", houseNumber = "", requestedRole = "citizen" } = data;
          const recentRegistrations = (registrationAttempts.get(address) || []).filter((timestamp) => now - timestamp < 15 * 60 * 1000);
          if (recentRegistrations.length >= 15) return sendJson(response, 429, { error: "Too many registration attempts. Try again later." });
          registrationAttempts.set(address, [...recentRegistrations, now]);
          const challengeId = typeof data.challengeId === "string" ? data.challengeId : "";
          const challenge = registrationChallenges.get(challengeId);
          registrationChallenges.delete(challengeId);
          if (typeof data.website === "string" && data.website.trim()) return sendJson(response, 400, { error: "Registration could not be verified." });
          if (!challenge || challenge.address !== address || challenge.expiresAt < now || now - challenge.issuedAt < 1200 || Number(data.humanAnswer) !== challenge.answer) {
            return sendJson(response, 400, { error: "Human verification failed or expired. Reopen registration and try again." });
          }
          if (![fullName, nationalId, phone, citizenPassword, province, district, sector].every((value) => typeof value === "string" && value.trim())) return sendJson(response, 400, { error: "Complete all required registration fields." });
          if (citizenPassword.length < 8) return sendJson(response, 400, { error: "Password must be at least 8 characters." });
          if (nationalId.trim().toLowerCase() === username?.toLowerCase()) return sendJson(response, 400, { error: "That National ID is reserved." });
          if (!resolveRegistrationAddress(data)) return sendJson(response, 400, { error: "Choose a valid province, district, sector, cell, and village." });
          const id = randomBytes(16).toString("hex");
          try {
            db.prepare(`INSERT INTO users (id, full_name, national_id, phone, email, password_hash, role, province, district, sector, cell, village, house_number, created_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
              .run(id, fullName.trim(), nationalId.trim(), phone.trim(), email.trim(), hashPassword(citizenPassword), requestedRole === "company" ? "company" : "citizen", province, district, sector, cell, village, houseNumber, new Date().toISOString());
          } catch (error) {
            if (error.code === "SQLITE_CONSTRAINT_UNIQUE") return sendJson(response, 409, { error: "That National ID or phone is already registered." });
            throw error;
          }
          return sendJson(response, 201, issueSession(getUserById.get(id)));
        }

        if (request.method === "POST" && url.pathname === "/api/auth/login") {
          if (attempts.length >= 8) return sendJson(response, 429, { error: "Too many sign-in attempts. Try again later." });
          const identifier = typeof data.identifier === "string" ? data.identifier.trim() : "";
          const citizen = identifier ? getUserByLogin.get(identifier, identifier, identifier) : null;
          if (!citizen || citizen.role === "admin" || !verifyPassword(data.password, citizen.passwordHash)) {
            attempts.push(now);
            attemptBuckets.set(address, attempts);
            return sendJson(response, 401, { error: "Invalid National ID or password." });
          }
          attemptBuckets.delete(address);
          return sendJson(response, 200, issueSession(citizen));
        }

        if (!currentUser) return sendJson(response, 401, { error: "Sign in to continue." });

        if (request.method === "POST" && /^\/api\/requests\/[^/]+\/appointment$/.test(url.pathname)) {
          if (currentUser.role !== "citizen") return sendJson(response, 403, { error: "Citizen access is required." });
          const requestId = decodeURIComponent(url.pathname.split("/")[3]);
          const report = db.prepare("SELECT id FROM waste_requests WHERE id = ? AND user_id = ?").get(requestId, currentUser.id);
          if (!report) return sendJson(response, 404, { error: "Report not found." });
          const scheduledDate = new Date(data.scheduledDate);
          if (!data.scheduledDate || Number.isNaN(scheduledDate.getTime()) || scheduledDate < new Date(new Date().setHours(0, 0, 0, 0))) return sendJson(response, 400, { error: "Choose a valid future pickup date." });
          if (!["Morning (8:00 - 12:00)", "Afternoon (13:00 - 17:00)"].includes(data.timeSlot)) return sendJson(response, 400, { error: "Choose a valid pickup time." });
          db.prepare("UPDATE waste_requests SET scheduled_date = ?, time_slot = ?, status = 'Scheduled' WHERE id = ? AND user_id = ?")
            .run(scheduledDate.toISOString(), data.timeSlot, requestId, currentUser.id);
          return sendJson(response, 200, { id: requestId, scheduledDate: scheduledDate.toISOString(), timeSlot: data.timeSlot, status: "Scheduled" });
        }

        if (request.method === "POST" && ["/api/requests", "/api/ussd/report"].includes(url.pathname)) {
          try {
            const source = url.pathname === "/api/ussd/report" ? "USSD" : "Web";
            return sendJson(response, 201, createWasteRequest(db, currentUser, data, source));
          } catch (error) {
            return sendJson(response, error.status || 400, { error: error.message || "Could not create report." });
          }
        }

        const requestId = url.pathname.split("/").pop();
        const wasteRequest = db.prepare("SELECT id FROM waste_requests WHERE id = ?").get(requestId);
        if (!wasteRequest) return sendJson(response, 404, { error: "Request not found." });
        if (currentUser.role !== "admin") return sendJson(response, 403, { error: "Administrator access is required." });
        const allowedStatuses = ["Pending", "Scheduled", "In Progress", "Completed", "Rejected"];
        if (data.status && !allowedStatuses.includes(data.status)) return sendJson(response, 400, { error: "Invalid request status." });
        const assignments = [];
        const values = [];
        for (const [key, column] of [["status", "status"], ["collector", "collector"], ["scheduledDate", "scheduled_date"], ["timeSlot", "time_slot"], ["companyId", "company_id"], ["responseNotes", "response_notes"]]) {
          if (Object.hasOwn(data, key)) {
            assignments.push(`${column} = ?`);
            values.push(data[key]);
          }
        }
        if (assignments.length) db.prepare(`UPDATE waste_requests SET ${assignments.join(", ")} WHERE id = ?`).run(...values, requestId);
        return sendJson(response, 200, { ok: true });
      });
      return;
    }

    if (request.method === "GET" && url.pathname === "/api/requests") {
      if (!currentUser) return sendJson(response, 401, { error: "Sign in to continue." });
      const rows = currentUser.role === "admin"
        ? db.prepare("SELECT * FROM waste_requests ORDER BY created_at DESC LIMIT 1000").all()
        : db.prepare("SELECT * FROM waste_requests WHERE user_id = ? ORDER BY created_at DESC LIMIT 200").all(currentUser.id);
      return sendJson(response, 200, rows.map((row) => ({
        id: row.id,
        userId: row.user_id,
        fullName: row.full_name,
        phone: row.phone,
        email: row.email,
        province: row.province,
        district: row.district,
        sector: row.sector,
        cell: row.cell,
        village: row.village,
        houseNumber: row.house_number,
        wasteTypes: JSON.parse(row.waste_types),
        description: row.description,
        scheduledDate: row.scheduled_date,
        timeSlot: row.time_slot,
        status: row.status,
        responseNotes: row.response_notes,
        source: row.source || "Web",
        collector: row.collector,
        companyId: row.company_id,
        createdAt: row.created_at,
      })));
    }

    if (request.method === "GET" && url.pathname === "/api/v1/analytics/overview") {
      try {
        return sendJson(response, 200, buildAnalyticsOverview(db, currentUser));
      } catch (error) {
        return sendJson(response, error.status || 400, { error: error.message || "Unable to load analytics overview." });
      }
    }

    if (request.method === "GET" && url.pathname === "/api/v1/waste-measurements/readiness") {
      try {
        return sendJson(response, 200, getMeasurementReadiness(db, currentUser));
      } catch (error) {
        return sendJson(response, error.status || 400, { error: error.message || "Unable to evaluate measurement readiness." });
      }
    }

    if (request.method === "GET" && url.pathname === "/api/v1/waste-measurements/quantity-baseline") {
      try {
        return sendJson(response, 200, calculateMeasurementQuantityBaseline(db, currentUser));
      } catch (error) {
        return sendJson(response, error.status || 400, { error: error.message || "Unable to compute quantity baseline." });
      }
    }

    if (request.method === "GET" && url.pathname === "/api/v1/predictions") {
      try {
        return sendJson(response, 200, generatePrediction(db, currentUser, url.searchParams));
      } catch (error) {
        return sendJson(response, error.status || 400, { error: error.message || "Unable to generate prediction." });
      }
    }

    if (request.method === "GET" && url.pathname === "/api/v1/waste-measurements") {
      try {
        return sendJson(response, 200, listMeasuredWaste(db, currentUser, url.searchParams));
      } catch (error) {
        return sendJson(response, error.status || 400, { error: error.message || "Unable to load measured waste data." });
      }
    }

    if (request.method === "GET" && url.pathname === "/api/v1/recommendations") {
      try {
        return sendJson(response, 200, listRecommendations(db, currentUser));
      } catch (error) {
        return sendJson(response, error.status || 400, { error: error.message || "Unable to load recommendations." });
      }
    }

    if (request.method === "GET" && url.pathname === "/api/v1/smart-bins") {
      try {
        return sendJson(response, 200, listSmartBins(db, currentUser));
      } catch (error) {
        return sendJson(response, error.status || 400, { error: error.message || "Unable to load smart bin data." });
      }
    }

    sendJson(response, 404, { error: "Not found." });
  });

  server.on("close", () => db.close());
  return server;
};

if (require.main === module) {
  const server = createAdminAuthServer({
    username: process.env.SMART_WASTE_ADMIN_USERNAME,
    password: process.env.SMART_WASTE_ADMIN_PASSWORD,
    jwtSecret: process.env.SMART_WASTE_JWT_SECRET,
  });
  server.listen(Number(process.env.ADMIN_AUTH_PORT) || 5001, "127.0.0.1", () => {
    console.log(`Local waste API listening on http://127.0.0.1:${server.address().port}`);
  });
}

module.exports = { createAdminAuthServer, signToken, verifyToken, hashPassword, verifyPassword };
