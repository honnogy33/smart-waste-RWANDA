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
