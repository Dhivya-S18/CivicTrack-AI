# CivicTrack AI

CivicTrack AI is a MERN-stack public grievance management platform with role-based dashboards, Leaflet hotspot mapping, transparent local complaint intelligence, lifecycle tracking, escalations, resolution verification, and database-backed analytics.

## Technology

- React 19 + Vite
- Tailwind-compatible responsive custom UI (Tailwind not required)
- Node.js + Express
- MongoDB + Mongoose
- JWT + bcrypt
- Multer image uploads
- Leaflet + OpenStreetMap
- Recharts

## Setup

1. Install Node.js and MongoDB.
2. Install dependencies:

   ```bash
   npm install
   npm run install:all
   ```

3. Copy the environment template:

   ```bash
   copy .env.example server\.env
   ```

4. Start MongoDB locally.
5. Seed demonstration data:

   ```bash
   npm run seed
   ```

6. Run both applications:

   ```bash
   npm run dev
   ```

7. Open `http://localhost:5173`.

## Verification

Run the in-memory database integration test:

```bash
npm run test:memory
```

## Development accounts

| Role | Email | Password |
|---|---|---|
| Citizen | citizen@civictrack.demo | Civic@123 |
| Administrator | admin@civictrack.demo | Civic@123 |
| Department officer | officer@civictrack.demo | Civic@123 |

## Complaint lifecycle

Submitted → Under Review → Assigned → In Progress → Resolved → Citizen Verified

Rejected and Reopened are also supported. Every status transition is retained with remarks, actor, previous status, and timestamp.

## AI implementation

Complaint category, priority, summary, duplicate detection, and explanation use a local transparent NLP implementation in `server/src/ai.js`. It is a deterministic keyword/Jaccard-text and geographic-proximity fallback, not a trained remote model. It is clearly labeled in the UI and API.

Duplicate candidates require at least 42% text similarity and location proximity within 2 km.

## API overview

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `GET /api/departments`
- `POST /api/complaints`
- `GET /api/complaints`
- `GET /api/complaints/:id`
- `GET /api/complaints/track/:trackingId`
- `PATCH /api/complaints/:id/assign`
- `PATCH /api/complaints/:id/status`
- `PATCH /api/complaints/:id/verify`
- `GET /api/notifications`
- `PATCH /api/notifications/:id/read`
- `GET /api/analytics`
- `GET /api/users`
- `PATCH /api/users/:id`
- `POST /api/escalations/run`

## Remaining limitations

- MongoDB must be running locally or configured through `MONGODB_URI`.
- AI classification is a transparent local fallback, not an external trained model.
- SMS and email are intentionally not claimed or configured; notifications are in-app.
- Automated escalation currently runs through the protected escalation endpoint and can be scheduled with a production cron process.
