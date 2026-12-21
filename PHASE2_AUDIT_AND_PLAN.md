# Smart Waste Phase 2 Audit and Implementation Plan

## 1. Guardrail: do not break the approved architecture

The approved architecture is preserved as follows:

- Channels may request.
- Devices may report.
- AI may analyze and recommend.
- Humans may approve.
- Only authorized domain services may change operational state.

This means Phase 2 work must be additive and service-led. AI, telemetry, and optimization features may read governed data and produce recommendations, but they may not directly mutate operational records unless an approved workflow passes through the existing authorization boundary.

---

## 2. Existing architecture snapshot

### A. Current architecture

The codebase already demonstrates a layered pattern that should remain the canonical operating model:

- Browser/mobile/web experience in [src/App.tsx](src/App.tsx) and the route pages under [src/pages](src/pages)
- Shared client state and request orchestration in [src/store/useAppStore.ts](src/store/useAppStore.ts)
- Local session restoration and route guards in [src/components/AuthGate.tsx](src/components/AuthGate.tsx)
- Local auth and operational API in [backend/localAdminAuth.js](backend/localAdminAuth.js)
- Express route and domain model scaffolding in [backend/server.js](backend/server.js) and [backend/routes](backend/routes)
- Data models in [backend/models](backend/models)
- Frontend integration and Supabase client in [src/integrations/supabase](src/integrations/supabase)

The existing runtime is mixed, but the strongest implementation evidence indicates this is the correct service boundary:

1. Authentication is performed at the API boundary.
2. Authorization is enforced before requesting state changes.
3. Domain operations execute in one authoritative service layer.
4. AI and analytics remain advisory/read-only components unless a human approves the action.

### B. Active auth and session pattern

The active local auth model is clearly implemented in [backend/localAdminAuth.js](backend/localAdminAuth.js):

- JWT-based session issuing
- Role-based citizen/admin enforcement
- Request-level ownership checks
- USSD gateway secret validation
- Admin-only statistical endpoints

The browser side restores the local session and enforces route guards in [src/components/AuthGate.tsx](src/components/AuthGate.tsx), while the app-wide state is managed in [src/store/useAppStore.ts](src/store/useAppStore.ts).

### C. Current domain model

The local SQLite implementation defines the operational records used by the core app:

- users
- waste_requests
- role-based identities
- assignment fields such as collector and company_id
- request source tracking for web and USSD

This is the best source of truth for preserving compatibility during any Phase 2 additions.

### D. Frontend structure

The frontend is already substantial and includes:

- dashboard pages: [src/pages/Dashboard.tsx](src/pages/Dashboard.tsx)
- admin screens: [src/pages/Admin.tsx](src/pages/Admin.tsx)
- reporting: [src/pages/Report.tsx](src/pages/Report.tsx)
- USSD simulator: [src/pages/Ussd.tsx](src/pages/Ussd.tsx)
- company tools: [src/pages/Company.tsx](src/pages/Company.tsx)
- rewards/community: [src/pages/Rewards.tsx](src/pages/Rewards.tsx), [src/pages/Community.tsx](src/pages/Community.tsx)

This shows the product already has the required citizen-company-admin channels and a broad operational surface area. Phase 2 should extend the existing domain model and dashboard, not replace it.

---

## 3. Architecture and data findings

### E. What is already implemented

1. Authentication and users
   - Local admin auth and citizen registration logic exist in [backend/localAdminAuth.js](backend/localAdminAuth.js).
   - The app already distinguishes citizen, company, and admin roles.
   - Route protection is already present in [src/components/AuthGate.tsx](src/components/AuthGate.tsx).

2. Waste reporting and operational workflows
   - Citizen reports are created and filtered by user ownership.
   - Admin can review requests and update status.
   - USSD reporting flows are supported and tested in [backend/localAdminAuth.test.js](backend/localAdminAuth.test.js).

3. AI and assistant layer
   - The assistant service exists in [backend/aiAssistant.js](backend/aiAssistant.js).
   - The assistant is already constrained to guidance, not direct operational writes.

4. Data persistence and schema evolution
   - The database is local SQLite for the live implementation.
   - There are active Supabase and Express/Mongo paths as part of the repository-wide architecture, but the protective pattern is still the local API + session + domain service boundary.

### F. Risks and mismatch points

The repo already contains architecture drift that must be respected during Phase 2:

- Mixed backends: local SQLite, Supabase, and Express/Mongoose paths are all present.
- Status naming is not fully consistent across data layers.
- UI access patterns in [src/store/useAppStore.ts](src/store/useAppStore.ts) sometimes call Supabase directly while the active local API path is also present.
- There are over-broad write paths and a weak localStorage session posture in the browser if not guarded.
- The root dependency tree still has known security advisories; this must be addressed before production hardening.

### G. Missing Phase 2 capabilities

The current repo is strong in user auth, reporting, and admin operations, but it still lacks the required Phase 2 platform features in a governed way:

- AI-powered prediction and demand forecasting
- Smart-bin telemetry ingestion and anomaly detection
- Route optimization and collection planning
- Recycling marketplace and circular economy transactions
- Environmental analytics and footprint tracking
- Reward ledger and gamification with approvals
- Digital twin / what-if simulation layers
- Governance logs for AI recommendations and human approvals
- Device-to-domain service integration boundaries
- Policy-driven approval flows for operational state changes

---

## 4. Implementation plan (ordered)

### Phase 1 — Canonical runtime and guardrails

1. Select one authoritative operational path for the active app runtime.
   - Keep the local auth service and SQLite-backed domain layer as the canonical operational runtime for Phase 2 until a clean migration is planned.
   - Keep the existing Express and Supabase integrations as integration or compatibility layers rather than the primary write path.

2. Preserve and reinforce the auth boundary.
   - Keep auth at the API boundary.
   - Enforce role checks before write operations.
   - Keep AI and analytics read-only by default.

3. Add an approval/audit ledger for operational state changes.
   - Record who approved a change, when, and why.
   - Require human approval for any action that affects status, assignments, routes, or payouts.

### Phase 2 — Data foundation

4. Add additive tables for Phase 2 operational data without breaking the current schema.
   - bin_devices
   - device_readings
   - route_plans
   - route_assignments
   - anomaly_events
   - ai_recommendations
   - approval_logs
   - recycling_listings
   - reward_transactions
   - environmental_metrics

5. Add foreign-key-safe table links to citizens, companies, and waste_requests.
   - Preserve the existing IDs and user ownership rules.
   - Maintain source tracking for web, USSD, and device telemetry.

6. Add versioned API contracts.
   - Keep all new endpoints behind the existing auth middleware.
   - Keep read-only AI endpoints separate from mutation endpoints.

### Phase 3 — operations dashboard and domain services

7. Extend the admin dashboard with guarded operational views.
   - pending queue
   - route plan summary
   - anomaly alerts
   - device health
   - AI recommendation panel with approval status

8. Add the domain services that mutate operational state.
   - schedule route assignment service
   - confirm/reject anomaly service
   - approve payout/reward transfer service
   - assign collector or company service

9. Add explicit approval endpoints.
   - /api/ai/recommendations/:id/approve
   - /api/device/anomalies/:id/resolve
   - /api/operations/route-plan/:id/approve

### Phase 4 — AI, IoT, analytics, and recommendations

10. Add read-only AI analysis service.
   - demand forecasting
   - predicted overflow / contamination risk
   - route cost estimates
   - recommended pickup prioritization

11. Add device telemetry ingestion.
   - smart-bin status updates
   - fill level reports
   - battery/health state
   - location and last-seen timestamps

12. Add anomaly detection and operational recommendations.
   - repeated missed pickups
   - bin underfill/overflow deviations
   - route drift patterns

### Phase 5 — circular economy and incentives

13. Add recycling marketplace.
   - listing creation and validation
   - buyer/seller transfer logic
   - material weights and verification

14. Add reward and gamification ledger.
   - ecoPoints issuance only through domain services
   - anti-fraud checks for duplicate or manipulated submissions

15. Add environmental impact analytics.
   - diversion rates
   - landfill reduction
   - collection efficiency improvement
   - carbon and waste reduction metrics

### Phase 6 — digital twin, simulation, and governance

16. Add a digital-twin model layer.
   - district/sector-level operational snapshot
   - route simulation and capacity planning
   - scenario comparisons

17. Add what-if simulations.
   - new route patterns
   - smart-bin rollouts
   - seasonal waste spikes
   - emergency response scenarios

18. Add governance controls.
   - full approval logs
   - recommendation provenance
   - operational action traceability
   - admin review queue

---

## 5. Test plan

The repo already has a relevant baseline validation in [backend/localAdminAuth.test.js](backend/localAdminAuth.test.js). The same pattern should continue for all Phase 2 work.

### Required tests

1. Auth and access control
   - citizen cannot access admin stats
   - admin can approve/reject requests
   - AI cannot directly write operational state

2. Domain-service mutation rules
   - only approved domain service can change request status or route plan status
   - invalid ownership is rejected

3. USSD continuity
   - current citizen USSD menu still works after new tables are added

4. Device telemetry ingestion
   - invalid device signatures are rejected
   - valid telemetry is stored and displayed

5. AI recommendation flow
   - recommendation is stored as advisory only until approved
   - approval generates real mutation through a domain service

6. Rewards and marketplace integrity
   - duplicate rewards are rejected
   - transfer logic validates ownership and balances

7. Regression tests for current app flows
   - request creation
   - status updates
   - appointment scheduling
   - admin stats

---

## 6. Non-negotiable rules for Phase 2

- Do not replace the current auth flow with a new one until the existing contract is preserved.
- Do not allow direct AI writes to operational tables.
- Do not add new mutation routes that bypass the domain service layer.
- Do not alter the active USSD business flow without regression tests.
- Do not delete or rename core operational columns without safe migration logic.
- Do not mix the active data source logic in a way that introduces conflicting write paths.
- Prefer additive migration and extension over destructive redesign.

---

## 7. Current status

This repository is at the audit-and-plan stage, not the implementation stage. No production code was rewritten during this step. The plan above is the required working basis for the next coding phase.

The next coding phase should begin only after the architecture, guardrail rules, and migration scope above are accepted and implemented in ordered sequence.
