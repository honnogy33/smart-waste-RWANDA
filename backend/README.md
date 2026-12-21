# Express + MongoDB backend (self-hosted alternative)

This folder is **standalone** — it is the Node.js + Express + MongoDB version of the Smart Waste Rwanda API, in case you want to host the backend yourself instead of using Lovable Cloud.

```bash
cp .env.example .env
# edit MONGODB_URI and JWT_SECRET
npm install
npm run dev   # http://localhost:5000
```

The first registered user automatically becomes admin.

See the root `README.md` for the complete endpoint list.

## Local authentication and reports

The existing frontend can use a local SQLite-backed account and report API without Supabase or MongoDB. It supports the administrator account plus citizen registration, login, private reports, and admin report management. For an existing database with an administrator account, start the API from the repository root; it discovers the stored admin username, checks passwords against the stored hash, and generates a temporary JWT signing secret. Sessions will need to sign in again after an API restart unless a persistent `SMART_WASTE_JWT_SECRET` is configured:

```powershell
node backend/localAdminAuth.js
```

To initialize a new database with its first admin, copy `.env.example` to `.env`, set the SQLite admin username/password and a long random JWT secret, then run `node --env-file=backend/.env backend/localAdminAuth.js` instead.

### Registration locations and bot friction

Registration, waste reports, and the USSD simulator share a generated nationwide province/district/sector list. Cell and village choices are loaded from the local API for the selected parent, and registration rejects inconsistent address paths. The source is the MIT-licensed [`rwanda-geo`](https://github.com/Monehin/rwanda-geo) dataset; regenerate the frontend options with `node backend/exportRwandaLocationOptions.js`. Its published counts are 5 provinces, 30 districts, 416 sectors, 2,148 cells, and 14,837 villages. Confirm the data against an authoritative Rwanda government source before relying on it for high-stakes service decisions.

The local registration check uses an expiring, one-use arithmetic challenge, minimum completion time, hidden honeypot, and per-address request limits. This reduces basic bot traffic but is not a managed CAPTCHA or identity verification service; production deployments exposed to abuse should add an approved CAPTCHA provider and configure its secrets server-side.

Recommendation review is limited to administrators whose usernames are explicitly listed in `SMART_WASTE_RECOMMENDATION_APPROVER_USERNAMES` (comma-separated). With the setting empty, administrators may view recommendations but cannot approve or reject them.

### Phase 2A report-count forecast

`GET /api/v1/predictions` reads only the local SQLite `waste_requests` table. The response is a read-only forecast of submitted report counts (`unit: reports`), not measured waste mass or volume. The API requires an admin account with `prediction:read`; set `SMART_WASTE_PREDICTION_READER_USERNAMES` to a comma-separated list of admin usernames. If blank, only the configured or first stored admin receives this permission. Restart the local API after changing the setting so its permission grants are refreshed.

Supported horizons are `1d`, `7d`, `14d`, and `30d`. The engine returns `INSUFFICIENT_DATA` until that horizon's documented history threshold is met; otherwise it returns a deterministic trailing daily-average `BASELINE`. It does not claim an ML model, accuracy, confidence, or prediction interval. Optional filters are `waste_type` and the validated pair `location_type` + `location`, using dimensions actually stored on reports. See [PHASE2A_PREDICTION_CHANGE_MAP.md](../PHASE2A_PREDICTION_CHANGE_MAP.md) for thresholds, response fields, freshness semantics, and data limitations.
### Phase 2B measured waste foundation

The local SQLite service now supports a measured waste foundation through `GET /api/v1/waste-measurements` and `POST /api/v1/waste-measurements`. This is an additive record for actual measured kilograms, not a request count or simulated telemetry. It uses the existing `user_permissions` model for `waste:measurement:read` and `waste:measurement:create`. Add admin usernames to `SMART_WASTE_MEASUREMENT_READER_USERNAMES` and `SMART_WASTE_MEASUREMENT_CREATOR_USERNAMES`; if blank, the configured or first stored admin is used only for readers and creators remain explicit. Restart the API so the permission grants are refreshed.

The measurement schema stores `measurement_id`, `measured_at`, `waste_type`, `quantity`, `unit`, `location_type`, `location_id`, `source`, `source_note`, `waste_request_id`, `created_by`, `idempotency_key`, `request_fingerprint`, and creation audit events. Only `kg` and `MANUAL_ENTRY` are currently supported. Zero is allowed, negative values and invalid waste types are rejected, and the API blocks malformed timestamps, bad locations, unsupported units, and unsupported sources. If no measurements exist, the Analytics panel shows `NO MEASURED WASTE DATA` rather than generating demo records. See [PHASE2B_MEASURED_WASTE_CHANGE_MAP.md](../PHASE2B_MEASURED_WASTE_CHANGE_MAP.md) for the full data lineage, training isolation, and future IoT preparation notes.
Keep this process running alongside the Vite dev server. The API listens only on `127.0.0.1:5001` and stores data in `backend/smart-waste.sqlite`; do not expose this development service publicly. Node 24 or newer is recommended for the built-in `node:sqlite` module.

### Assistant provider

Without `SMART_WASTE_AI_API_KEY`, the assistant uses bounded local guidance in English, Kinyarwanda, French, and Swahili. This is not a live LLM. To enable model responses, configure the provider key, OpenAI-compatible base URL, and model in `backend/.env`; the key is read only by the backend. The assistant receives only the current user's recent reports (or aggregate counters for an admin), never other citizens' records.

### USSD

The `/ussd` page is a browser phone simulator with citizen and admin dashboards. Admins can review the latest reports and accept, reject, or complete them from the phone. The carrier USSD menu also supports admin summaries and pending-report updates when `SMART_WASTE_ADMIN_PHONE` matches the caller number verified by the carrier.

A carrier callback is available at `POST /api/ussd` through the existing Express backend and forwards to the local SQLite API. Configure a strong `SMART_WASTE_USSD_GATEWAY_SECRET` in both services and configure the carrier to send it in the `x-ussd-gateway-secret` header. Only trust caller numbers supplied by your carrier over this authenticated gateway. A real carrier account, public HTTPS endpoint, and operator configuration are still required; they are not supplied by this repository.
