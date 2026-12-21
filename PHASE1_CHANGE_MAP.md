# Phase 1 Change Map

## Protected files

- [backend/localAdminAuth.js](backend/localAdminAuth.js): protected; extended only with additive API routes and schema bootstrap to preserve the current server contract.
- [src/components/AuthGate.tsx](src/components/AuthGate.tsx): protected; left intact; no route logic changed.
- [src/store/useAppStore.ts](src/store/useAppStore.ts): protected; left intact; no backend logic moved into the store.

## New or extended backend

- [backend/domain/authorization.js](backend/domain/authorization.js): central role/resource checks used by new analytics and recommendation endpoints.
- [backend/domain/predictionEngine.js](backend/domain/predictionEngine.js): baseline prediction engine returning measured or insufficient-data status without fabricating operational state.
- [backend/domain/recommendationService.js](backend/domain/recommendationService.js): create/read/approve/reject recommendation workflow with approval gating.
- [backend/domain/iotTelemetryService.js](backend/domain/iotTelemetryService.js): device/telemetry validation, simulated-device support, no external hardware assumptions.
- [backend/domain/analyticsReadService.js](backend/domain/analyticsReadService.js): governed read-only service that aggregates existing operational data and Phase 1 tables without bypassing auth.
- [backend/migrations/phase1_additive_schema.sql](backend/migrations/phase1_additive_schema.sql): additive schema only; no destructive changes, no removals.

## New or extended database

- Additive tables for AI predictions, recommendations, approval events, smart bins, IoT devices, and telemetry.
- Existing waste_requests and users tables remain intact.
- No existing columns are dropped or altered.

## New frontend

- [src/components/ai/Phase1AnalyticsPanel.tsx](src/components/ai/Phase1AnalyticsPanel.tsx): guarded AI/analytics panel for authorized users only.
- [src/components/ai/RecommendationList.tsx](src/components/ai/RecommendationList.tsx): recommendation list view that calls governed APIs and shows recommendation lifecycle states.
- [src/pages/AnalyticsOverview.tsx](src/pages/AnalyticsOverview.tsx): a minimal route for analytics overview and recommendation review, protected by the existing auth gates.

## Rationale for protected-file changes

No change is required inside the protected files for the core architecture. The new work is introduced as additive modules and routes that hook into the existing authenticated server and route-guard system. This preserves login, auth, and route behavior exactly while enabling Phase 1 capabilities through authorized service boundaries.
