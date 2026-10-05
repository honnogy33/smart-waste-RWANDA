# Phase 2D Measurement Readiness Change Map

## 1. Objective

Phase 2D adds a read-only measurement-data-quality and forecast-readiness layer over the existing SQLite `waste_measurements` table. The service inspects real measured records only and reports evidence-based readiness states without creating or mutating data.

No second database, no data rewrite, and no fabricated measurement history are introduced.

## 2. Source of truth

The implementation continues to use the active SQLite data store and the existing local admin API. The readiness service is read-only and is intentionally separate from the request-count prediction path.

This phase preserves the architectural rule:

- request-count forecast comes from `waste_requests`
- measured quantity readiness comes from `waste_measurements`
- quantity forecasts are not created until the measured dataset satisfies explicit readiness thresholds

## 3. Service design

The added service is:

- backend/domain/measurementReadinessService.js

It exposes:

- getMeasurementReadiness(db, currentUser, config)
- calculateMeasurementQuantityBaseline(db, currentUser, config)

The service performs inspection only. It does not modify measurement rows or repair bad rows. It detects anomalies and reports them as separate quality checks.

## 4. Quality metrics

The service calculates, where the current schema supports it:

- total measurement count
- total measured quantity in kg
- first measured_at
- latest measured_at
- active measurement days
- calendar-day coverage
- weekly coverage
- waste-type coverage
- location coverage
- source distribution
- linked ws waste_request_id count
- unlinked measurement count
- duplicate idempotency anomalies
- invalid timestamps
- invalid quantities
- invalid units
- invalid waste types
- missing location fields
- stale/gap indicators

If the underlying schema cannot support a metric, it remains unavailable rather than being fabricated.

## 5. Readiness thresholds

The configuration is centralized in `DEFAULT_CONFIG` and is intentionally conservative. The status logic is:

- INSUFFICIENT_DATA
- READY_FOR_BASELINE
- READY_FOR_QUANTITY_FORECAST

The service only returns `READY_FOR_QUANTITY_FORECAST` if the historical measured dataset satisfies a minimum count, minimum active days, minimum calendar coverage, minimum quantity, and valid data-quality checks. It does not claim readiness merely because rows exist.

## 6. Quality and anomaly handling

The readiness layer reports these findings without modifying anything:

- duplicate measurements / duplicate idempotency keys
- invalid timestamps and future timestamps
- zero or negative quantities
- unsupported units
- unsupported waste types
- missing location data
- source imbalance and unlinked records

Each check is classified as:

- VALID
- WARNING
- ERROR
- UNAVAILABLE

No automatic cleanup or rewrite is performed.

## 7. API contract

The endpoint added is:

- GET /api/v1/waste-measurements/readiness

It uses the existing local admin auth/session and requires the current admin-only analytics path. This is protected by the required admin permission model and is not exposed to citizens.

The service also exposes a related baseline endpoint:

- GET /api/v1/waste-measurements/quantity-baseline

This returns a deterministic baseline only when the real dataset is at least sufficient for baseline evaluation; otherwise it returns `INSUFFICIENT_DATA` with the reason text.

## 8. Analytics UI integration

A new panel was added to the existing analytics page:

- src/components/ai/MeasurementReadinessPanel.tsx

It shows:

- current readiness state
- total measurement count
- total measured kg
- first and latest measurement dates
- active measurement days
- coverage warnings
- quality errors/warnings
- explanation text for forecast readiness

It clearly separates:

- recorded data
- analytically derived data
- forecast data

It does not display a quantity forecast if the dataset is insufficient.

## 9. Forecast separation

This phase keeps the Phase 2A request-count forecast separate from the measured quantity path.

The system still distinguishes:

- request-count forecast with unit `reports`
- measured quantity readiness with unit `kg`

When measurement history is insufficient, quantity forecast output remains unavailable instead of being guessed.

## 10. Authorization

The existing server-side authorization model remains in place. The readiness endpoint is read-only and admin-only. It uses the same permission conventions as the rest of the project and does not bypass the existing session system or front-end auth gating.

## 11. Files changed

### Backend
- backend/domain/measurementReadinessService.js
- backend/domain/measurementReadinessService.test.js
- backend/domain/authorization.js
- backend/localAdminAuth.js

### Frontend
- src/components/ai/MeasurementReadinessPanel.tsx
- src/pages/AnalyticsOverview.tsx

### Documentation
- PHASE2D_MEASUREMENT_READINESS_CHANGE_MAP.md

## 12. Known limitations

This phase does not add:

- physical IoT scale integration
- GPS route optimization
- recycling transaction records
- fabricated quantity forecasts
- ML confidence claims

Any dataset that lacks enough real measured history remains `INSUFFICIENT_DATA`, which is the correct result.

## 13. Final status

The project now has an evidence-based measured-waste readiness layer that is consistent with the existing Phase 1/2A/2B/2C architecture, respects authorization, and refuses to produce a forecast when the real dataset does not justify it.
