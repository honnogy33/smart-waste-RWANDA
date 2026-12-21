# Phase 2A Prediction Change Map

## Audited Source Data

- The active local API reads the existing SQLite `waste_requests` table. Its source fields are `created_at`, `waste_types`, `province`, `district`, `sector`, `cell`, `village`, and current `status`.
- A report is a submitted pickup request, not a weighed quantity. No audited store has a measured kg, volume, or tonnage field.
- The checked local database contained five requests from one calendar day, in one district and sector. Four were currently marked `Completed` and one `Scheduled`. This history is not adequate for a time-series baseline.
- MongoDB and Supabase/Postgres are alternative representations with overlapping request fields. They are not merged into this prediction path. Neither schema contains measured mass/volume.
- Current completion status has no SQLite completion timestamp or status history. Phase 1 device/bin telemetry is labeled `SIMULATED` and is excluded.

## Read and Prediction Flow

`GET /api/v1/predictions` → `prediction:read` authorization → `predictionDataService.js` read-only daily report aggregation → existing `predictionEngine.js` → Analytics dashboard.

Prediction generation performs no inserts or updates. It does not alter users, waste requests, collection statuses, assignments, schedules, routes, or vehicles. It does not create a recommendation or execute an operational action.

## Aggregation and Baseline

Daily values are counts of SQLite report rows grouped by `date(created_at)`. Optional filters match one observed waste type and/or one exact location value from a fixed whitelist: province, district, sector, cell, or village. A multi-type request is counted once when filtering for any one matching type; no mass is inferred.

The baseline is the arithmetic mean of recorded daily request counts over a trailing window, multiplied by the requested horizon. Days with no stored report rows within the observed date range contribute a count of zero. The result is an expected report count, can be fractional, and is labeled `BASELINE`, not AI/ML.

| Horizon | Minimum calendar span | Minimum active reporting days | Average window |
| --- | ---: | ---: | ---: |
| `1d` | 14 days | 5 | 7 days |
| `7d` | 28 days | 8 | 7 days |
| `14d` | 56 days | 14 | 14 days |
| `30d` | 90 days | 20 | 30 days |

If the threshold is not met, the API returns `INSUFFICIENT_DATA` with `predictedQuantity`, confidence, and bounds set to `null`. There is no fabricated fallback. Confidence intervals and confidence scores are not computed.

## API Contract

Example: `GET /api/v1/predictions?horizon=7d&waste_type=Plastic&location_type=district&location=Gasabo`.

The existing endpoint now returns a structured contract containing `predictionId`, `locationScope`, `locationType`, `locationId`, `wasteType`, `forecastDate`, `forecastHorizon`, `predictedQuantity`, `unit`, nullable bounds/confidence, `modelVersion`, `dataAsOf`, `trainingWindow`, `features`, `status`, `source`, `freshness`, historical daily counts, and `generatedAt`.

`dataAsOf` is the latest matching source `created_at`, not the generation time. `freshness.status` becomes `STALE` when that data date is more than seven days old. The read window is bounded to 90 days; available filter values are bounded to 200 locations and 20 waste types.

Supported horizons are `1d`, `7d`, `14d`, `30d`. The endpoint rejects unknown parameters, unsupported waste types/horizons, invalid location dimensions, partial location pairs, and locations absent from report history with `400`. Missing authentication returns `401`; authenticated users lacking admin role or `prediction:read` receive `403`.

## Authorization and Scope

The endpoint uses the existing local SQLite JWT session and `user_permissions` table. `prediction:read` is provisioned to the configured admin username(s) in `SMART_WASTE_PREDICTION_READER_USERNAMES`; if unset/blank, only the configured or first stored admin receives it. The current local permission model has global admin scope and no district/company location-grant table; location filters are constrained to exact values present in the source table. Citizens and companies are not prediction readers.

## Limitations and Replacement Path

- Forecasts cover reported pickup-request counts only. They are not physical waste quantities, generation rates, collection frequencies, or performance guarantees.
- The inspected local DB has one active date and therefore produces `INSUFFICIENT_DATA` for every horizon.
- Reports may be missing or delayed; a zero report count is not proof that no waste was generated.
- Completion status has no event timestamp, so completion rates over time are not inferred.
- No model evaluation or accuracy claim exists. The moving-average engine can later be replaced behind the same response contract once measured, timestamped quantity data and an evaluation dataset exist.
- No new database, schema migration, background worker, training data, or prediction persistence was introduced.