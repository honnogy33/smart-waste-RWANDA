const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const { DatabaseSync } = require("node:sqlite");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createAdminAuthServer } = require("./localAdminAuth");
const { answerAssistant, detectLanguage } = require("./aiAssistant");

let server;
let baseUrl;
let tempDirectory;

before(async () => {
  tempDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "smart-waste-auth-"));
  server = createAdminAuthServer({
    username: "test-admin",
    password: "test-admin-password",
    jwtSecret: "test-only-signing-secret",
    ussdGatewaySecret: "test-ussd-gateway-secret",
    dbPath: path.join(tempDirectory, "test.sqlite"),
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server?.listening) await new Promise((resolve) => server.close(resolve));
  if (tempDirectory) fs.rmSync(tempDirectory, { recursive: true, force: true });
});

const registerCitizen = async (baseUrl, details) => {
  const challengeResponse = await fetch(`${baseUrl}/api/auth/register-challenge`);
  const challenge = await challengeResponse.json();
  const [first, second] = challenge.question.match(/\d+/g).map(Number);
  await new Promise((resolve) => setTimeout(resolve, 1250));
  return fetch(`${baseUrl}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...details, challengeId: challenge.challengeId, humanAnswer: String(first + second), website: "" }),
  });
};

test("citizens can submit private reports and admins can review and update them", async () => {
  const request = async (url, options = {}) => {
    const response = url === "/api/auth/register"
      ? await registerCitizen(baseUrl, JSON.parse(options.body))
      : await fetch(`${baseUrl}${url}`, {
        ...options,
        headers: { "content-type": "application/json", ...options.headers },
      });
    return { status: response.status, body: await response.json() };
  };

  const citizen = await request("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      fullName: "Aline Uwase",
      nationalId: "1199081234567890",
      phone: "+250788000001",
      email: "aline@example.rw",
      password: "citizen-password-123",
      province: "Kigali City",
      district: "Gasabo",
      sector: "Kimironko",
      cell: "Bibare",
      village: "Abatuje",
      houseNumber: "KG 123 St",
    }),
  });
  assert.equal(citizen.status, 201);
  assert.equal(citizen.body.user.role, "citizen");

  const cells = await request("/api/auth/location-options?level=cells&province=Kigali%20City&district=Gasabo&sector=Kimironko");
  assert.equal(cells.status, 200);
  assert.equal(cells.body.options.includes("Bibare"), true);
  const villages = await request("/api/auth/location-options?level=villages&province=Kigali%20City&district=Gasabo&sector=Kimironko&cell=Bibare");
  assert.equal(villages.status, 200);
  assert.equal(villages.body.options.includes("Abatuje"), true);

  const secondCitizen = await request("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      fullName: "Mugisha Eric",
      nationalId: "2199081234567890",
      phone: "+250788000002",
      password: "citizen-password-456",
      province: "Eastern",
      district: "Rwamagana",
      sector: "Kigabiro",
    }),
  });
  assert.equal(secondCitizen.status, 201);

  const createdReport = await request("/api/requests", {
    method: "POST",
    headers: { authorization: `Bearer ${citizen.body.token}` },
    body: JSON.stringify({ wasteTypes: ["Plastic"], description: "Collection needed", scheduledDate: null, timeSlot: null }),
  });
  assert.equal(createdReport.status, 201);
  assert.equal(createdReport.body.village, "Abatuje");
  assert.equal(createdReport.body.email, "aline@example.rw");

  const citizenReports = await request("/api/requests", {
    headers: { authorization: `Bearer ${secondCitizen.body.token}` },
  });
  assert.equal(citizenReports.status, 200);
  assert.equal(citizenReports.body.length, 0);

  const simulatorReport = await request("/api/ussd/report", {
    method: "POST",
    headers: { authorization: `Bearer ${secondCitizen.body.token}` },
    body: JSON.stringify({ wasteTypes: ["Paper"], description: "USSD browser simulator test" }),
  });
  assert.equal(simulatorReport.status, 201);
  assert.equal(simulatorReport.body.source, "USSD");

  const ussdStart = await fetch(`${baseUrl}/api/ussd/gateway`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-ussd-gateway-secret": "test-ussd-gateway-secret" },
    body: JSON.stringify({ sessionId: "session-1", phoneNumber: secondCitizen.body.user.phone, text: "" }),
  });
  assert.equal(ussdStart.status, 200);
  assert.match(await ussdStart.text(), /^CON /);

  const unauthorizedGateway = await fetch(`${baseUrl}/api/ussd/gateway`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ phoneNumber: secondCitizen.body.user.phone, text: "1*1" }),
  });
  assert.equal(unauthorizedGateway.status, 401);

  const ussdReportResponse = await fetch(`${baseUrl}/api/ussd/gateway`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-ussd-gateway-secret": "test-ussd-gateway-secret" },
    body: JSON.stringify({ sessionId: "session-1", phoneNumber: secondCitizen.body.user.phone, text: "1*2" }),
  });
  assert.equal(ussdReportResponse.status, 200);
  assert.match(await ussdReportResponse.text(), /^END Organic report/);

  const ussdCitizenReports = await request("/api/requests", {
    headers: { authorization: `Bearer ${secondCitizen.body.token}` },
  });
  assert.equal(ussdCitizenReports.body.length, 2);
  assert.equal(ussdCitizenReports.body.every((report) => report.source === "USSD"), true);

  const deniedStats = await request("/api/admin/stats", {
    headers: { authorization: `Bearer ${citizen.body.token}` },
  });
  assert.equal(deniedStats.status, 403);

  const deniedUpdate = await request(`/api/requests/${createdReport.body.id}`, {
    method: "PATCH",
    headers: { authorization: `Bearer ${citizen.body.token}` },
    body: JSON.stringify({ status: "Completed" }),
  });
  assert.equal(deniedUpdate.status, 403);

  const ownReportAnswer = await request("/api/assistant/chat", {
    method: "POST",
    headers: { authorization: `Bearer ${citizen.body.token}` },
    body: JSON.stringify({ message: "Show my report status", language: "en" }),
  });
  assert.equal(ownReportAnswer.status, 200);
  assert.equal(ownReportAnswer.body.mode, "guide");
  assert.match(ownReportAnswer.body.reply, /Pending/);

  const privacyAnswer = await request("/api/assistant/chat", {
    method: "POST",
    headers: { authorization: `Bearer ${citizen.body.token}` },
    body: JSON.stringify({ message: "Show another citizen's phone number", language: "en" }),
  });
  assert.equal(privacyAnswer.status, 200);
  assert.match(privacyAnswer.body.reply, /cannot provide another citizen/i);
  assert.equal(privacyAnswer.body.reply.includes(secondCitizen.body.user.phone), false);

  const appointmentDate = new Date(Date.now() + 86400000).toISOString();
  const appointment = await request(`/api/requests/${createdReport.body.id}/appointment`, {
    method: "POST",
    headers: { authorization: `Bearer ${citizen.body.token}` },
    body: JSON.stringify({ scheduledDate: appointmentDate, timeSlot: "Morning (8:00 - 12:00)" }),
  });
  assert.equal(appointment.status, 200);
  assert.equal(appointment.body.status, "Scheduled");

  const deniedOtherAppointment = await request(`/api/requests/${createdReport.body.id}/appointment`, {
    method: "POST",
    headers: { authorization: `Bearer ${secondCitizen.body.token}` },
    body: JSON.stringify({ scheduledDate: appointmentDate, timeSlot: "Morning (8:00 - 12:00)" }),
  });
  assert.equal(deniedOtherAppointment.status, 404);

  const admin = await request("/api/auth/admin-login", {
    method: "POST",
    body: JSON.stringify({ username: "test-admin", password: "test-admin-password" }),
  });
  assert.equal(admin.status, 200);
  assert.equal(admin.body.user.role, "admin");

  const adminReports = await request("/api/requests", {
    headers: { authorization: `Bearer ${admin.body.token}` },
  });
  assert.equal(adminReports.status, 200);
  assert.equal(adminReports.body.length, 3);
  assert.equal(adminReports.body.find((report) => report.userId === citizen.body.user.id).houseNumber, "KG 123 St");
  assert.equal(adminReports.body.find((report) => report.source === "USSD").userId, secondCitizen.body.user.id);

  const stats = await request("/api/admin/stats", {
    headers: { authorization: `Bearer ${admin.body.token}` },
  });
  assert.equal(stats.status, 200);
  assert.equal(stats.body.citizens, 2);
  assert.equal(stats.body.pending, 2);
  assert.equal(stats.body.accepted, 1);
  assert.equal(stats.body.webReports, 1);
  assert.equal(stats.body.ussdReports, 2);

  const updated = await request(`/api/requests/${createdReport.body.id}`, {
    method: "PATCH",
    headers: { authorization: `Bearer ${admin.body.token}` },
    body: JSON.stringify({ status: "Scheduled", responseNotes: "Pickup confirmed for tomorrow." }),
  });
  assert.equal(updated.status, 200);

  const updatedCitizenView = await request("/api/requests", {
    headers: { authorization: `Bearer ${citizen.body.token}` },
  });
  assert.equal(updatedCitizenView.body[0].status, "Scheduled");
  assert.equal(updatedCitizenView.body[0].responseNotes, "Pickup confirmed for tomorrow.");
});

test("existing admins can sign in without plaintext environment credentials", async () => {
  const configFreeServer = createAdminAuthServer({ dbPath: path.join(tempDirectory, "test.sqlite") });
  await new Promise((resolve) => configFreeServer.listen(0, "127.0.0.1", resolve));
  try {
    const response = await fetch(`http://127.0.0.1:${configFreeServer.address().port}/api/auth/admin-login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: "test-admin", password: "test-admin-password" }),
    });
    const result = await response.json();
    assert.equal(response.status, 200);
    assert.equal(result.user.role, "admin");
  } finally {
    await new Promise((resolve) => configFreeServer.close(resolve));
  }
});

test("registration blocks invalid address paths and bot submissions", async () => {
  const details = {
    fullName: "Verification Test Citizen",
    nationalId: "5199081234567890",
    phone: "+250788000501",
    password: "citizen-password-789",
    province: "Kigali City",
    district: "Gasabo",
    sector: "Kimironko",
    cell: "Bibare",
    village: "Abatuje",
  };
  const createChallenge = async () => {
    const response = await fetch(`${baseUrl}/api/auth/register-challenge`);
    return response.json();
  };
  const waitForChallenge = () => new Promise((resolve) => setTimeout(resolve, 1250));
  const makeBody = (challenge, overrides = {}) => {
    const [first, second] = challenge.question.match(/\d+/g).map(Number);
    return { ...details, challengeId: challenge.challengeId, humanAnswer: String(first + second), website: "", ...overrides };
  };
  const postRegistration = (body) => fetch(`${baseUrl}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

  const invalidLocationChallenge = await createChallenge();
  await waitForChallenge();
  const invalidLocation = await postRegistration(makeBody(invalidLocationChallenge, { village: "Not a real village" }));
  assert.equal(invalidLocation.status, 400);
  assert.match((await invalidLocation.json()).error, /valid province, district, sector, cell, and village/i);

  const invalidParent = await fetch(`${baseUrl}/api/auth/location-options?level=villages&province=Kigali%20City&district=Gasabo&sector=Kimironko&cell=NotARealCell`);
  assert.equal(invalidParent.status, 400);

  const wrongAnswerChallenge = await createChallenge();
  const wrongAnswer = await postRegistration(makeBody(wrongAnswerChallenge, { humanAnswer: "0" }));
  assert.equal(wrongAnswer.status, 400);
  assert.match((await wrongAnswer.json()).error, /human verification failed/i);

  const honeypotChallenge = await createChallenge();
  const botSubmission = await postRegistration(makeBody(honeypotChallenge, { website: "filled by bot" }));
  assert.equal(botSubmission.status, 400);
  assert.match((await botSubmission.json()).error, /could not be verified/i);
});

test("configured admin credentials replace stale stored passwords", async () => {
  const passwordSyncPath = path.join(tempDirectory, "password-sync.sqlite");
  const initialDb = new DatabaseSync(passwordSyncPath);
  initialDb.exec(`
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
  `);
  initialDb.prepare(`INSERT INTO users (id, full_name, national_id, phone, email, password_hash, role, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 'admin', ?)`)
    .run("admin-old", "Administrator", "configured-admin", "admin:configured-admin", "", "old-password-hash", new Date().toISOString());
  initialDb.close();

  const syncServer = createAdminAuthServer({
    username: "configured-admin",
    password: "new-admin-password",
    jwtSecret: "sync-secret",
    dbPath: passwordSyncPath,
  });
  await new Promise((resolve) => syncServer.listen(0, "127.0.0.1", resolve));
  try {
    const response = await fetch(`http://127.0.0.1:${syncServer.address().port}/api/auth/admin-login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: "configured-admin", password: "new-admin-password" }),
    });
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.user.nationalId, "configured-admin");

    const syncDb = new DatabaseSync(passwordSyncPath);
    const storedHash = syncDb.prepare("SELECT password_hash FROM users WHERE role='admin' LIMIT 1").get().password_hash;
    assert.notEqual(storedHash, "old-password-hash");
    syncDb.close();
  } finally {
    await new Promise((resolve) => syncServer.close(resolve));
    fs.rmSync(passwordSyncPath, { force: true });
  }
});

test("configured admin phone can review and update reports over USSD", async () => {
  const ussdDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "smart-waste-admin-ussd-"));
  const ussdServer = createAdminAuthServer({
    username: "ussd-admin",
    password: "ussd-admin-password",
    jwtSecret: "ussd-test-signing-secret",
    ussdGatewaySecret: "ussd-test-gateway-secret",
    adminPhone: "+250788000099",
    dbPath: path.join(ussdDirectory, "test.sqlite"),
  });
  await new Promise((resolve) => ussdServer.listen(0, "127.0.0.1", resolve));
  const ussdBaseUrl = `http://127.0.0.1:${ussdServer.address().port}`;
  const ussdUrl = `${ussdBaseUrl}/api/ussd/gateway`;
  const gatewayRequest = (text) => fetch(ussdUrl, {
    method: "POST",
    headers: { "content-type": "application/json", "x-ussd-gateway-secret": "ussd-test-gateway-secret" },
    body: JSON.stringify({ phoneNumber: "0788000099", text }),
  });

  try {
    const citizenResponse = await registerCitizen(ussdBaseUrl, {
        fullName: "USSD Test Citizen",
        nationalId: "3199081234567890",
        phone: "+2507880000990",
        password: "ussd-citizen-password",
        province: "Eastern",
        district: "Rwamagana",
        sector: "Kigabiro",
    });
    assert.equal(citizenResponse.status, 201);
    const citizen = await citizenResponse.json();
    const reportResponse = await fetch(`${ussdBaseUrl}/api/requests`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${citizen.token}` },
      body: JSON.stringify({ wasteTypes: ["Plastic"] }),
    });
    assert.equal(reportResponse.status, 201);

    const menu = await gatewayRequest("");
    assert.equal(menu.status, 200);
    assert.match(await menu.text(), /Smart Waste Admin/);
    const pendingList = await gatewayRequest("2");
    assert.match(await pendingList.text(), /Pending reports/);
    const reportActions = await gatewayRequest("2*1");
    assert.match(await reportActions.text(), /Accept \/ schedule/);
    const updated = await gatewayRequest("2*1*1");
    assert.match(await updated.text(), /updated: Scheduled/);

    const adminResponse = await fetch(`${ussdBaseUrl}/api/auth/admin-login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: "ussd-admin", password: "ussd-admin-password" }),
    });
    const admin = await adminResponse.json();
    const reportsResponse = await fetch(`${ussdBaseUrl}/api/requests`, { headers: { authorization: `Bearer ${admin.token}` } });
    const reports = await reportsResponse.json();
    assert.equal(reports[0].status, "Scheduled");
  } finally {
    await new Promise((resolve) => ussdServer.close(resolve));
    fs.rmSync(ussdDirectory, { recursive: true, force: true });
  }
});

test("assistant fallback supports English, Kinyarwanda, French and Swahili", async () => {
  const languages = [
    { language: "en", message: "How do I report plastic waste?", startsWith: "To report waste" },
    { language: "rw", message: "Nshaka gutanga raporo y'imyanda", startsWith: "Kugira ngo utange raporo" },
    { language: "fr", message: "Comment signaler les déchets ?", startsWith: "Pour signaler un déchet" },
    { language: "sw", message: "Nataka kuripoti taka", startsWith: "Kuripoti taka" },
  ];
  for (const sample of languages) {
    const result = await answerAssistant({ message: sample.message, language: sample.language, user: null, reports: [], env: {} });
    assert.equal(result.language, sample.language);
    assert.equal(result.mode, "guide");
    assert.ok(result.reply.startsWith(sample.startsWith));
  }

  const kinyarwandaReport = await answerAssistant({
    message: "Nshaka gutanga raporo y'imyanda",
    language: "rw",
    user: { role: "citizen" },
    reports: [],
    env: {},
  });
  assert.ok(kinyarwandaReport.reply.startsWith("Kugira ngo utange raporo"));
  assert.equal(detectLanguage("Nshaka raporo y'imyanda"), "rw");
  assert.equal(detectLanguage("Bonjour, comment recycler les déchets ?"), "fr");
  assert.equal(detectLanguage("Habari, nataka kuripoti taka"), "sw");
});

test("configured AI provider stays server-side and receives only authorized report context", async () => {
  let providerRequest;
  const result = await answerAssistant({
    message: "What is my report status?",
    language: "en",
    user: { role: "citizen", id: "citizen-a" },
    reports: [{ id: "report-a", status: "Pending", wasteTypes: ["Plastic"] }],
    env: { SMART_WASTE_AI_API_KEY: "server-only-test-key", SMART_WASTE_AI_BASE_URL: "https://ai.test/v1", SMART_WASTE_AI_MODEL: "test-model" },
    fetchImpl: async (url, options) => {
      providerRequest = { url, options };
      return { ok: true, json: async () => ({ choices: [{ message: { content: "Your report is pending." } }] }) };
    },
  });
  assert.equal(result.mode, "ai");
  assert.equal(providerRequest.url, "https://ai.test/v1/chat/completions");
  assert.equal(providerRequest.options.headers.authorization, "Bearer server-only-test-key");
  const prompt = JSON.parse(providerRequest.options.body).messages[0].content;
  assert.match(prompt, /report-a/);
  assert.doesNotMatch(prompt, /citizen-b|another citizen's report/i);
});

test("phase 1 analytics and recommendation scaffolding is authorization-safe", async () => {
  const phaseOneDir = fs.mkdtempSync(path.join(os.tmpdir(), "smart-waste-phase1-"));
  const phaseOneServer = createAdminAuthServer({
    username: "phase1-admin",
    password: "phase1-admin-password",
    jwtSecret: "phase1-signing-secret",
    recommendationApproverUsernames: "phase1-admin",
    measurementReaderUsernames: "phase1-admin",
    measurementCreatorUsernames: "phase1-admin",
    dbPath: path.join(phaseOneDir, "phase1.sqlite"),
  });
  await new Promise((resolve) => phaseOneServer.listen(0, "127.0.0.1", resolve));
  const baseUrl = `http://127.0.0.1:${phaseOneServer.address().port}`;

  try {
    const citizenRes = await registerCitizen(baseUrl, {
        fullName: "Phase One Citizen",
        nationalId: "4199081234567890",
        phone: "+250788000100",
        email: "phase1@example.rw",
        password: "citizen-password-123",
        province: "Kigali City",
        district: "Gasabo",
        sector: "Kimironko",
    });
    const citizen = await citizenRes.json();
    const adminRes = await fetch(`${baseUrl}/api/auth/admin-login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: "phase1-admin", password: "phase1-admin-password" }),
    });
    const admin = await adminRes.json();

    const linkedRequestResponse = await fetch(`${baseUrl}/api/requests`, {
      method: "POST",
      headers: { authorization: `Bearer ${citizen.token}`, "content-type": "application/json" },
      body: JSON.stringify({ wasteTypes: ["Plastic"], description: "Measurement API test request" }),
    });
    assert.equal(linkedRequestResponse.status, 201);
    const linkedRequest = await linkedRequestResponse.json();

    const unauthenticatedMeasurements = await fetch(`${baseUrl}/api/v1/waste-measurements`);
    assert.equal(unauthenticatedMeasurements.status, 401);
    const citizenMeasurements = await fetch(`${baseUrl}/api/v1/waste-measurements`, {
      headers: { authorization: `Bearer ${citizen.token}` },
    });
    assert.equal(citizenMeasurements.status, 403);
    const deniedMeasurementCreate = await fetch(`${baseUrl}/api/v1/waste-measurements`, {
      method: "POST",
      headers: { authorization: `Bearer ${citizen.token}`, "content-type": "application/json", "idempotency-key": "citizen-measurement-test-001" },
      body: JSON.stringify({}),
    });
    assert.equal(deniedMeasurementCreate.status, 403);
    const unauthenticatedMeasurementCreate = await fetch(`${baseUrl}/api/v1/waste-measurements`, {
      method: "POST",
      headers: { "content-type": "application/json", "idempotency-key": "anonymous-measurement-test-1" },
      body: JSON.stringify({}),
    });
    assert.equal(unauthenticatedMeasurementCreate.status, 401);

    const measuredAt = new Date(Date.now() - 60_000).toISOString();
    const measurementPayload = {
      timestamp: measuredAt,
      wasteType: "Plastic",
      quantity: 14.25,
      unit: "kg",
      locationType: "sector",
      location: { province: "Kigali City", district: "Gasabo", sector: "Kimironko" },
      source: "MANUAL_ENTRY",
      sourceNote: "Test weighing ticket",
      wasteRequestId: linkedRequest.id,
    };
    const measurementHeaders = {
      authorization: `Bearer ${admin.token}`,
      "content-type": "application/json",
      "idempotency-key": "phase2b-measurement-test-0001",
    };
    const createMeasurement = await fetch(`${baseUrl}/api/v1/waste-measurements`, {
      method: "POST",
      headers: measurementHeaders,
      body: JSON.stringify(measurementPayload),
    });
    assert.equal(createMeasurement.status, 201);
    const measurement = await createMeasurement.json();
    assert.equal(measurement.quantity, 14.25);
    assert.equal(measurement.unit, "kg");
    assert.equal(measurement.dataQuality, "MEASURED");
    assert.equal(measurement.wasteRequestId, linkedRequest.id);

    const replayMeasurement = await fetch(`${baseUrl}/api/v1/waste-measurements`, {
      method: "POST",
      headers: measurementHeaders,
      body: JSON.stringify(measurementPayload),
    });
    assert.equal(replayMeasurement.status, 201);
    const replay = await replayMeasurement.json();
    assert.equal(replay.measurementId, measurement.measurementId);
    assert.equal(replay.idempotentReplay, true);

    const conflictingReplay = await fetch(`${baseUrl}/api/v1/waste-measurements`, {
      method: "POST",
      headers: measurementHeaders,
      body: JSON.stringify({ ...measurementPayload, quantity: 99 }),
    });
    assert.equal(conflictingReplay.status, 409);

    const measurementsForDate = await fetch(`${baseUrl}/api/v1/waste-measurements?from=${measuredAt.slice(0, 10)}&to=${measuredAt.slice(0, 10)}&waste_type=Plastic&location_type=sector&location=Kimironko&source=MANUAL_ENTRY`, {
      headers: { authorization: `Bearer ${admin.token}` },
    });
    assert.equal(measurementsForDate.status, 200);
    const measurementList = await measurementsForDate.json();
    assert.equal(measurementList.status, "MEASURED");
    assert.equal(measurementList.summary.measurementCount, 1);
    assert.equal(measurementList.summary.totalQuantity, 14.25);
    assert.equal(measurementList.measurements[0].measurementId, measurement.measurementId);

    const measurementAuditDb = new DatabaseSync(path.join(phaseOneDir, "phase1.sqlite"));
    const measurementAudit = measurementAuditDb.prepare(`SELECT actor_id, action, previous_state, new_state, recorded_at
      FROM waste_measurement_events WHERE measurement_id = ?`).get(measurement.measurementId);
    const measurementCount = measurementAuditDb.prepare("SELECT COUNT(*) AS count FROM waste_measurements").get().count;
    measurementAuditDb.close();
    assert.equal(measurementAudit.actor_id, admin.user.id);
    assert.equal(measurementAudit.action, "CREATE");
    assert.equal(measurementAudit.previous_state, null);
    assert.equal(JSON.parse(measurementAudit.new_state).quantity, 14.25);
    assert.ok(measurementAudit.recorded_at);
    assert.equal(measurementCount, 1);

    const invalidMeasurementBodies = [
      { ...measurementPayload, quantity: -1 },
      { ...measurementPayload, unit: "tonne" },
      { ...measurementPayload, wasteType: "Unknown" },
      { ...measurementPayload, timestamp: "not-a-timestamp" },
      { ...measurementPayload, source: "IOT_SCALE" },
      { ...measurementPayload, location: { province: "Unknown", district: "Gasabo", sector: "Kimironko" } },
      { ...measurementPayload, vehicleId: "vehicle-not-in-model" },
      { ...measurementPayload, collectionId: "collection-not-in-model" },
    ];
    for (const [index, invalidBody] of invalidMeasurementBodies.entries()) {
      const invalidMeasurement = await fetch(`${baseUrl}/api/v1/waste-measurements`, {
        method: "POST",
        headers: { ...measurementHeaders, "idempotency-key": `phase2b-invalid-measure-${index}-001` },
        body: JSON.stringify(invalidBody),
      });
      assert.equal(invalidMeasurement.status, 400);
    }

    for (const query of ["from=2025-09-30&to=2026-10-01", "from=2026-10-02", "source=IOT_SCALE", "location_type=zone&location=north", "limit=101"]) {
      const invalidFilter = await fetch(`${baseUrl}/api/v1/waste-measurements?${query}`, {
        headers: { authorization: `Bearer ${admin.token}` },
      });
      assert.equal(invalidFilter.status, 400);
    }

    const citizenOverview = await fetch(`${baseUrl}/api/v1/analytics/overview`, {
      headers: { authorization: `Bearer ${citizen.token}` },
    });
    assert.equal(citizenOverview.status, 403);

    const adminOverview = await fetch(`${baseUrl}/api/v1/analytics/overview`, {
      headers: { authorization: `Bearer ${admin.token}` },
    });
    assert.equal(adminOverview.status, 200);
    const overview = await adminOverview.json();
    assert.equal(overview.status, "OK");
    assert.ok(Array.isArray(overview.metrics));
    assert.ok(overview.metrics.some((metric) => metric.state === "INSUFFICIENT_DATA"));

    const predictionRes = await fetch(`${baseUrl}/api/v1/predictions`, {
      headers: { authorization: `Bearer ${admin.token}` },
    });
    assert.equal(predictionRes.status, 200);
    const prediction = await predictionRes.json();
    assert.equal(prediction.status, "INSUFFICIENT_DATA");
    assert.equal(prediction.predictedQuantity, null);
    assert.equal(prediction.confidence, null);
    assert.ok(prediction.dataAsOf);
    assert.equal(prediction.unit, "reports");
    assert.equal(prediction.source, "local_sqlite.waste_requests");
    assert.equal(prediction.forecastHorizon, "7d");

    const unauthenticatedPrediction = await fetch(`${baseUrl}/api/v1/predictions`);
    assert.equal(unauthenticatedPrediction.status, 401);

    const deniedPrediction = await fetch(`${baseUrl}/api/v1/predictions`, {
      headers: { authorization: `Bearer ${citizen.token}` },
    });
    assert.equal(deniedPrediction.status, 403);

    for (const query of ["horizon=3d", "waste_type=Unknown", "location_type=district&location=Missing"]) {
      const invalidPrediction = await fetch(`${baseUrl}/api/v1/predictions?${query}`, {
        headers: { authorization: `Bearer ${admin.token}` },
      });
      assert.equal(invalidPrediction.status, 400);
    }

    const predictionDb = new DatabaseSync(path.join(phaseOneDir, "phase1.sqlite"));
    const insertHistoricalReport = predictionDb.prepare(`INSERT INTO waste_requests
      (id, user_id, full_name, phone, province, district, sector, waste_types, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    for (let dayOffset = -89; dayOffset <= 0; dayOffset += 1) {
      insertHistoricalReport.run(
        `prediction-history-${dayOffset}`,
        citizen.user.id,
        "Prediction Test Citizen",
        "+250788000100",
        "Kigali City",
        "Gasabo",
        "Kimironko",
        JSON.stringify(["Plastic"]),
        "Pending",
        new Date(Date.now() + dayOffset * 86400000).toISOString(),
      );
    }
    predictionDb.close();

    const baselineResponse = await fetch(`${baseUrl}/api/v1/predictions?horizon=30d&waste_type=Plastic&location_type=district&location=Gasabo`, {
      headers: { authorization: `Bearer ${admin.token}` },
    });
    assert.equal(baselineResponse.status, 200);
    const baseline = await baselineResponse.json();
    assert.equal(baseline.status, "BASELINE");
    assert.equal(baseline.forecastHorizon, "30d");
    assert.equal(baseline.locationScope.id, "Gasabo");
    assert.equal(baseline.wasteType, "Plastic");
    assert.ok(Number.isFinite(baseline.predictedQuantity));
    assert.ok(baseline.predictedQuantity >= 1);
    assert.equal(baseline.confidence, null);

    const createRecommendation = await fetch(`${baseUrl}/api/v1/recommendations`, {
      method: "POST",
      headers: { authorization: `Bearer ${admin.token}`, "content-type": "application/json" },
      body: JSON.stringify({
        recommendationType: "COLLECTION_PRIORITY",
        targetType: "district",
        targetId: "kigali-city",
        reason: "Baseline review of waste volume and risk",
        supportingData: { source: "baseline" },
        confidence: 0.62,
        expectedImpact: "Reduce overflow risk",
      }),
    });
    assert.equal(createRecommendation.status, 201);
    const recommendation = await createRecommendation.json();
    assert.equal(recommendation.status, "PENDING_REVIEW");
    assert.equal(recommendation.approvalRequired, true);
    assert.equal(recommendation.dataState, "SIMULATED");
    assert.equal(recommendation.confidence, 0.62);
    assert.equal(recommendation.dataAsOf, "");

    const listResponse = await fetch(`${baseUrl}/api/v1/recommendations`, {
      headers: { authorization: `Bearer ${admin.token}` },
    });
    assert.equal(listResponse.status, 200);
    const recommendationList = await listResponse.json();
    assert.equal(recommendationList.permissions.approveRecommendations, true);
    assert.equal(recommendationList.recommendations[0].dataState, "SIMULATED");

    const unauthorizedApprove = await fetch(`${baseUrl}/api/v1/recommendations/${recommendation.id}/approve`, {
      method: "POST",
      headers: { authorization: `Bearer ${citizen.token}` },
    });
    assert.equal(unauthorizedApprove.status, 403);

    const approve = await fetch(`${baseUrl}/api/v1/recommendations/${recommendation.id}/approve`, {
      method: "POST",
      headers: { authorization: `Bearer ${admin.token}` },
    });
    assert.equal(approve.status, 200);
    const approved = await approve.json();
    assert.equal(approved.status, "APPROVED");
    assert.equal(approved.previousStatus, "PENDING_REVIEW");
    assert.equal(approved.approvedBy, admin.user.id);
    assert.equal(approved.reason, "Approved by administrator");

    const recommendationAuditDb = new DatabaseSync(path.join(phaseOneDir, "phase1.sqlite"));
    const auditEvent = recommendationAuditDb.prepare(`SELECT previous_status, decision, decision_reason, approved_by, decided_at
      FROM approval_events WHERE recommendation_id = ?`).get(recommendation.id);
    recommendationAuditDb.close();
    assert.equal(auditEvent.previous_status, "PENDING_REVIEW");
    assert.equal(auditEvent.decision, "APPROVED");
    assert.equal(auditEvent.approved_by, admin.user.id);
    assert.ok(auditEvent.decided_at);

    const duplicateApprove = await fetch(`${baseUrl}/api/v1/recommendations/${recommendation.id}/approve`, {
      method: "POST",
      headers: { authorization: `Bearer ${admin.token}` },
    });
    assert.equal(duplicateApprove.status, 409);

    const invalidApprove = await fetch(`${baseUrl}/api/v1/recommendations/invalid-id/approve`, {
      method: "POST",
      headers: { authorization: `Bearer ${admin.token}` },
    });
    assert.equal(invalidApprove.status, 400);

    const secondRecommendation = await fetch(`${baseUrl}/api/v1/recommendations`, {
      method: "POST",
      headers: { authorization: `Bearer ${admin.token}`, "content-type": "application/json" },
      body: JSON.stringify({
        recommendationType: "ROUTE_OPTIMIZATION",
        targetType: "sector",
        targetId: "kigali-central",
        reason: "Baseline route optimization review",
        supportingData: { source: "baseline" },
        confidence: 0.71,
        expectedImpact: "Reduce travel time",
      }),
    });
    const second = await secondRecommendation.json();
    assert.equal(secondRecommendation.status, 201);

    const reject = await fetch(`${baseUrl}/api/v1/recommendations/${second.id}/reject`, {
      method: "POST",
      headers: { authorization: `Bearer ${admin.token}` },
      body: JSON.stringify({ reason: "Rejected after manual review" }),
    });
    assert.equal(reject.status, 200);
    const rejected = await reject.json();
    assert.equal(rejected.status, "REJECTED");

    const staleReject = await fetch(`${baseUrl}/api/v1/recommendations/${second.id}/reject`, {
      method: "POST",
      headers: { authorization: `Bearer ${admin.token}` },
      body: JSON.stringify({ reason: "Another stale rejection" }),
    });
    assert.equal(staleReject.status, 409);

    const approveRejected = await fetch(`${baseUrl}/api/v1/recommendations/${second.id}/approve`, {
      method: "POST",
      headers: { authorization: `Bearer ${admin.token}` },
    });
    assert.equal(approveRejected.status, 409);

    const telemetry = await fetch(`${baseUrl}/api/v1/iot/telemetry`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        deviceId: "device-001",
        binId: "bin-001",
        fillLevel: 72,
        batteryLevel: 85,
        temperature: 26,
        latitude: -1.95,
        longitude: 30.1,
        deviceStatus: "OK",
        recordedAt: new Date().toISOString(),
      }),
    });
    assert.equal(telemetry.status, 401);

    const telemetryWithAuth = await fetch(`${baseUrl}/api/v1/iot/telemetry`, {
      method: "POST",
      headers: { authorization: `Bearer ${admin.token}`, "content-type": "application/json" },
      body: JSON.stringify({
        deviceId: "device-001",
        binId: "bin-001",
        fillLevel: 72,
        batteryLevel: 85,
        temperature: 26,
        latitude: -1.95,
        longitude: 30.1,
        deviceStatus: "OK",
        recordedAt: new Date().toISOString(),
      }),
    });
    assert.equal(telemetryWithAuth.status, 201);
    const telemetryRecord = await telemetryWithAuth.json();
    assert.equal(telemetryRecord.deviceId, "device-001");
    assert.equal(telemetryRecord.fillLevel, 72);
  } finally {
    await new Promise((resolve) => phaseOneServer.close(resolve));
    fs.rmSync(phaseOneDir, { recursive: true, force: true });
  }
});

test("administrators without the recommendation permission may view but not decide", async () => {
  const isolatedDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "smart-waste-view-only-admin-"));
  const isolatedServer = createAdminAuthServer({
    username: "view-only-admin",
    password: "view-only-password",
    jwtSecret: "view-only-signing-secret",
    predictionReaderUsernames: "not-a-configured-admin",
    dbPath: path.join(isolatedDirectory, "view-only.sqlite"),
  });
  await new Promise((resolve) => isolatedServer.listen(0, "127.0.0.1", resolve));
  const isolatedUrl = `http://127.0.0.1:${isolatedServer.address().port}`;

  try {
    const loginResponse = await fetch(`${isolatedUrl}/api/auth/admin-login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: "view-only-admin", password: "view-only-password" }),
    });
    const admin = await loginResponse.json();
    const createResponse = await fetch(`${isolatedUrl}/api/v1/recommendations`, {
      method: "POST",
      headers: { authorization: `Bearer ${admin.token}`, "content-type": "application/json" },
      body: JSON.stringify({ reason: "View-only admin test recommendation" }),
    });
    const recommendation = await createResponse.json();

    const listResponse = await fetch(`${isolatedUrl}/api/v1/recommendations`, {
      headers: { authorization: `Bearer ${admin.token}` },
    });
    const list = await listResponse.json();
    assert.equal(list.permissions.approveRecommendations, false);
    assert.equal(list.recommendations.length, 1);

    const predictionResponse = await fetch(`${isolatedUrl}/api/v1/predictions`, {
      headers: { authorization: `Bearer ${admin.token}` },
    });
    assert.equal(predictionResponse.status, 403);

      const unauthenticatedApprove = await fetch(`${isolatedUrl}/api/v1/recommendations/${recommendation.id}/approve`, {
        method: "POST",
      });
      assert.equal(unauthenticatedApprove.status, 401);

    const approveResponse = await fetch(`${isolatedUrl}/api/v1/recommendations/${recommendation.id}/approve`, {
      method: "POST",
      headers: { authorization: `Bearer ${admin.token}` },
    });
    assert.equal(approveResponse.status, 403);
  } finally {
    await new Promise((resolve) => isolatedServer.close(resolve));
    fs.rmSync(isolatedDirectory, { recursive: true, force: true });
  }
});
