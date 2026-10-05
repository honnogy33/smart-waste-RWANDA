# Phase 2B Measured Waste Change Map

## 1. Selected source of truth

The active local SQLite service remains the source of truth for operational and measured data in this phase. The active schema already contains `users` and `waste_requests`; there is no separate collection table, vehicle table, or scalar measurement table in the current real runtime database.

This phase adds one additive measurement table inside the existing SQLite database and keeps all existing reports, statuses, and recommendation flows intact. It does not create a second database, merge alternate data stores, or fabricate records.

## 2. Data model

The new measured-waste table is `waste_measurements` and stores the following core fields:

- measurement_id
- measured_at
- waste_type
- quantity
- unit
- location_type
- location_id
- province / district / sector / cell / village
- source
- source_note
- waste_request_id
- created_by
- idempotency_key
- request_fingerprint
- created_at

A matching event table, `waste_measurement_events`, records the actor, action, prior state, new state, and timestamp for each creation action. This keeps the measurement action auditable without creating a separate audit framework.

This model is intentionally additive. It does not replace `waste_requests`, and it does not assume that a request count equals a quantity in kilograms.

## 3. Supported units and values

Only `kg` is currently supported. That is an explicit design decision, not a conversion assumption.

Supported waste types are the existing project values already used in the request flow:

- Plastic
- Organic
- Mixed
- E-Waste
- Paper
- Glass

Quantity validation is strict:

- numeric
- finite
- greater than or equal to zero
- valid for the chosen unit
- not silently converted

If quantity is missing or invalid, the request is rejected with `400`.

## 4. Supported measurement sources

The only connected source supported in this phase is:

- MANUAL_ENTRY

The implementation rejects other values, including IoT or imported records, unless a real source is actually integrated later. This prevents false claims that smart scales or IoT bins already exist.

## 5. Location and relationship rules

The measurement record reuses the existing location hierarchy:

- province
- district
- sector
- cell
- village

The location is validated against the current admin/user/request data already present in the SQLite database. It is never inferred from a fabricated location table.

The implementation optionally links a measurement to an existing `waste_request_id`, but only when that request exists and its waste type and location match. The relationship is not forced and can remain null.

There is no collection ID or vehicle ID in the active schema, so no collection/vehicle relationship is invented. That is documented as a current limitation rather than a forced schema relationship.

## 6. Authorization

This phase reuses the existing local permission model with the smallest necessary additions:

- waste:measurement:read
- waste:measurement:create

These are granted through `user_permissions` using the current admin flow. The reader and creator allowlists are configured via environment variables:

- SMART_WASTE_MEASUREMENT_READER_USERNAMES
- SMART_WASTE_MEASUREMENT_CREATOR_USERNAMES

When blank, the configured or first stored admin is used for the reader default, and explicit creator names remain required. This keeps authorization fail-closed and aligned with the existing product model.

## 7. API contract

Versioned route:

- GET /api/v1/waste-measurements
- POST /api/v1/waste-measurements

Supported query filters:

- from
- to
- waste_type
- location_type + location
- source
- limit
- offset

The API enforces:

- unauthenticated → 401
- authenticated but unauthorized → 403
- invalid input → 400
- bounded date ranges and result sizes
- safe read-only filters
- no unrestricted database queries

The create endpoint requires an idempotency key and rejects conflicting replays with `409` if a different payload reuses the same key for the same user.

## 8. Auditability

Every measurement creation is recorded in `waste_measurement_events` with:

- event_id
- measurement_id
- actor_id
- action
- previous_state
- new_state
- recorded_at

This preserves source lineage without creating a separate audit subsystem.

## 9. Analytics

The existing Analytics page includes a measured-waste section that shows only real recorded measurements. It displays:

- total measured quantity
- measurement count
- first and latest measurement timestamps
- waste type and source tables
- location and request linkage as available

When there are no real measurements, the UI shows:

- NO MEASURED WASTE DATA

It does not generate demo values or chart fake metrics.

## 10. Prediction isolation

The Phase 2A request-count baseline and the Phase 2B measured quantity path are kept separate.

The system reads two distinct sources:

- request-count history: `waste_requests`
- measured quantity history: `waste_measurements`

The prediction engine remains based on request counts only. Measured waste quantities are stored and surfaced as a separate data path for future quantity forecasting. They are not folded into the Phase 2A baseline.

## 11. Data quality and limitations

Current limitations are explicit and intentional:

- no live scale or IoT stream is connected
- no collection completion timestamp history exists
- no vehicle table exists in the active app
- no measured quantity history is currently present in the live database
- future IoT or bin telemetry must be validated before it can become a measured waste record

These are documented limitations, not hidden assumptions.

## 12. Future IoT preparation

The future architecture is prepared conceptually like this:

- Smart scale / smart bin
- telemetry
- validated measurement
- waste_measurements store
- analytics
- quantity forecasting

This is not implemented as a fake IoT feed. Simulated telemetry remains distinct from measured waste and is never treated as measured quantity.

## 13. Current status

This phase establishes an auditable, validated measured-waste foundation with a clean boundary from the existing request-count forecast path. The current runtime still has zero real measured records, and that is reflected explicitly in the UI and docs.

## 14. Next phase readiness

The system is now ready for the next phase to ingest real measured scale data from actual operators or equipment, provided that source data conforms to the validation rules and permission model. No direct ML or production quantity forecasting was introduced in this phase.
