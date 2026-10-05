# Phase 2C Measurement Capture Change Map

## 1. Scope

Phase 2C turns the Phase 2B `waste_measurements` foundation into a real admin capture workflow without inventing new operational models. It adds a dedicated measurement-capture screen and keeps the process aligned with the active SQLite local API, the existing admin permission model, and the request-based operational context already in the app.

The workflow is intentionally limited to:

- manual measurement entry only
- authorized admin capture only
- existing waste request linkage if available
- existing location hierarchy and waste-type list
- additive measurement persistence
- audit logging without mutating request or collection state

## 2. Source of truth and compatibility

This project still uses the same active SQLite data store and the same app architecture. No second database, no second auth system, and no new operational collection model were introduced.

The workflow is built on:

- `waste_requests`
- `users`
- `user_permissions`
- `waste_measurements`
- `waste_measurement_events`

There is still no physical weighing scale, smart scale, or IoT device integration in the repository. The capture workflow therefore supports `MANUAL_ENTRY` as the only active source in this phase.

## 3. Capture workflow

The flow is:

1. Authorized admin opens the new measurement-capture view.
2. Optional request linkage is chosen from the existing waste-requests list.
3. Waste type is chosen from the project’s existing valid list.
4. Quantity is entered as a non-negative numeric value in kilograms.
5. Timestamp is captured.
6. Source is set to `MANUAL_ENTRY`.
7. Optional source note can be recorded.
8. Location is validated and stored using the project’s current hierarchy.
9. Submit triggers validation and server-side persistence.
10. Audit record is created.
11. Recent measurements are refreshed from the measured-waste API.

No request or collection status is mutated automatically when a measurement is created.

## 4. Request linking contract

When a request is selected, the form uses the request’s existing canonical location and waste-type context. The linked request is validated server-side, and the stored measurement retains the request identifier when it is a valid match.

If no valid request exists, the form allows an unlinked measurement only if the user intentionally chooses no linked request. That state is explicit and separate from a valid request link.

The workflow does not silently overwrite request data or create a new request entry.

## 5. Input validation and UX

The UI enforces immediate client-side validation but the backend remains authoritative.

Validated fields include:

- waste type
- quantity
- unit (`kg` only)
- source (`MANUAL_ENTRY` only)
- timestamp
- location hierarchy
- linked request compatibility

Unreasonable values, malformed data, negative numbers, invalid locations, and invalid sources are rejected. The user sees the fields that failed rather than a generic opaque message.

## 6. Authorization and permissions

The route is restricted to admin access through the existing auth gate. The backend uses the same `user_permissions` permission model that already exists for measured waste:

- waste:measurement:read
- waste:measurement:create

The workflow is therefore not exposed as a public feature and not open to all users. Frontend-only gating is not relied upon; the backend authorizes the actual measurement request.

## 7. Idempotency and duplicate protection

The capture form generates an idempotency key on submit. Replays or retries with the same key are safe and do not create duplicates.

The backend continues to enforce the Phase 2B duplicate protection model. Duplicate submissions are rejected as safe conflict responses instead of creating another record.

## 8. Audit behavior

Measurement creation writes to `waste_measurement_events`. The audit record captures:

- event ID
- measurement ID
- actor ID
- action
- previous state
- new state
- recorded timestamp

This preserves cause, actor, and change detail without creating a separate audit framework or altering existing operational flows.

## 9. Analytics integration

The measured-waste analytics panel remains the main reporting surface. New real measurements appear in the recent list and summary based on the measured-waste API.

The workflow is intentionally separate from the Phase 2A request-count prediction baseline. The system still distinguishes:

- measured quantity
- request baseline
- predicted baseline

It does not mix them into a single number or convert request counts into kilograms.

## 10. Error handling

The form exposes clear error states for:

- auth required
- permission denied
- invalid numbers
- invalid timestamps
- invalid sources
- invalid location data
- invalid linked request
- server validation failures

The system does not leak stack traces or raw SQL errors to end users.

## 11. Files involved

### UI
- src/pages/MeasurementCapture.tsx
- src/App.tsx
- src/pages/Admin.tsx

### Tests
- src/pages/MeasurementCapture.test.tsx
- backend/domain/measuredWasteService.test.js
- backend/localAdminAuth.test.js

### Backend
- backend/domain/measuredWasteService.js
- backend/domain/authorization.js
- backend/localAdminAuth.js
- backend/migrations/phase2b_measured_waste.sql
- backend/domain/phase2bSchema.js

## 12. Known limitations

This phase intentionally does not include:

- physical weighing-scale integration
- IoT measurements
- fake measurement seeding
- request-to-kg conversion
- automatic status changes on measurement capture
- false business logic for collection or vehicle operations

The repository still has no actual scale or IoT device implementation, so manual entry remains the only supported source.

## 13. Status

Phase 2C adds the real admin capture workflow on top of the existing Phase 2B foundation. It provides a valid, auditable path for live manual measured-waste recording while preserving the Phase 1 and Phase 2A behavior and maintaining strict separation between measured data, request baselines, and simulated data.
