# Smart Waste Rwanda — Full-Stack System

Production-ready national digital waste management platform connecting **Citizens**, **Waste Collection Companies**, and **Government Admins** across Rwanda.

> The **frontend** in this repository runs as-is on Lovable Cloud (managed Postgres + Auth + Realtime + RLS), giving you a fully working full-stack experience from day one. A **parallel Node.js + Express + MongoDB backend** is also included in the `/backend` folder for users who want to self-host the backend on their own infrastructure.

---

## ✨ What's inside

### Roles
- **Citizen** — register with National ID, report waste, schedule pickups, track live status, pay (Mobile Money simulation), earn eco-points.
- **Company** — view jobs assigned by admin, start / complete jobs, see history.
- **Admin** — approve/reject requests, assign companies, register companies, view analytics charts.

### Features
- 🔐 Phone/National-ID + password auth, role-based access, RLS
- 🗺️ Live request status tracker (Pending → Scheduled → In Progress → Completed) with realtime sync
- 🧭 Mini map per pickup
- 💳 Mobile Money simulation (MTN MoMo / Airtel Money / Cash)
- 📲 USSD `*123#` simulator for feature-phone users
- 🔔 Persistent notification center
- 📊 Admin analytics: requests by district + waste-type pie chart
- 🌍 Multi-language (English + Kinyarwanda)
- 🌗 Light / Dark mode
- 📱 Mobile-first responsive UI, eco-themed design system

---

## 🚀 Run the frontend (already connected to Lovable Cloud)

```bash
bun install
bun run dev
```

Open http://localhost:5173 (or 8080 depending on Vite config).

The **first user to register automatically becomes Admin**. Subsequent users default to Citizen unless they pick "Waste Collection Company" on the registration form.

> Environment variables for Lovable Cloud (Supabase) live in `.env` and are auto-provisioned. Do not edit manually.

---

## 🛠️ Run the parallel Express/MongoDB backend (optional)

If you want to self-host the backend instead of using Lovable Cloud, the `/backend` folder contains a complete Node.js + Express + MongoDB API.

```bash
cd backend
cp .env.example .env       # fill in MONGODB_URI and JWT_SECRET
npm install
npm run dev
```

Default URL: `http://localhost:5000/api`

### Endpoints
| Method | Path | Description |
|-------|------|-------------|
| POST | `/api/auth/register` | Create user (citizen/company/admin) |
| POST | `/api/auth/login` | Phone + password → JWT |
| GET | `/api/users/me` | Current user profile |
| GET | `/api/requests` | List (own / company-assigned / all if admin) |
| POST | `/api/requests` | Citizen submits a waste request |
| PATCH | `/api/requests/:id` | Admin/Company update status, assign company |
| GET | `/api/companies` | List companies |
| POST | `/api/companies` | Admin registers a company |
| POST | `/api/payments` | Simulate Mobile Money payment |
| GET | `/api/notifications` | List own notifications |
| POST | `/api/ussd` | USSD gateway entrypoint (`*123#`) |

All write endpoints require `Authorization: Bearer <jwt>`.

To point the React frontend at the Express backend instead of Lovable Cloud, replace the data calls in `src/store/useAppStore.ts` with `fetch('http://localhost:5000/api/...')` calls. The shapes are intentionally similar.

---

## 📁 Project structure

```
/
├─ src/                       React frontend (runs on Lovable Cloud)
│  ├─ pages/                  Home, Login, Report, Schedule, Dashboard, Admin, Company, Ussd, Rewards
│  ├─ components/             Layout, Navbar, Footer, RequestStatusTracker, PickupMiniMap, PaymentDialog, ThemeProvider, AuthGate
│  ├─ store/useAppStore.ts    Zustand state + Supabase calls
│  ├─ i18n/                   English + Kinyarwanda dictionaries
│  └─ integrations/supabase/  Auto-generated client + types
├─ backend/                   Parallel Node.js + Express + MongoDB API (self-hostable)
│  ├─ controllers/  models/  routes/  middleware/  config/
│  └─ server.js  package.json  .env.example
└─ supabase/migrations/       Managed Postgres schema (used by Lovable Cloud)
```

---

## 🇷🇼 Built for Rwanda

The location dropdowns ship with real Rwandan administrative units (Kigali / Northern / Southern / Eastern / Western → Districts → Sectors). Phone format: `+250 7XX XXX XXX`. Admin tools speak in districts and sectors.

---

Made with 🌿 for the Government of Rwanda's National Digital Transformation Initiative.
