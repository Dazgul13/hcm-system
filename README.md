# Mini HCM Time Tracking System

A lightweight Human Capital Management (HCM) Time-In/Time-Out system built with:
- **Frontend**: React.js + Vite, hosted on Firebase Hosting (free)
- **Backend**: Node.js + Express, deployable to Render/Vercel (free tier)
- **Auth + Database**: Firebase Authentication + Firestore (free tier)

---

## Features

| Feature | Details |
|---|---|
| Registration & Login | Firebase Email/Password auth with per-user shift schedules |
| Punch In / Out | One-click clock-in/out with duplicate prevention |
| Auto-computation | Regular hours, OT, Night Differential, Late, Undertime |
| Daily Summary | KPI dashboard with metrics per day |
| Weekly View | Full 7-day history table per employee |
| Admin Panel | View/edit punches, daily reports, weekly reports across all employees |

---

## Computation Logic

All metrics are computed by the backend (`backend/src/utils/compute.js`):

| Metric | Definition |
|---|---|
| **Regular hours** | Worked time within scheduled shift window |
| **Overtime (OT)** | Minutes worked beyond scheduled shift end |
| **Night Differential (ND)** | Worked time between 22:00 and 06:00 next day |
| **Late** | Minutes between shift start and actual punch-in |
| **Undertime** | Minutes between actual punch-out and scheduled shift end |

---

## Project Structure

```
hcm-system/
├── frontend/              # React.js app
│   ├── src/
│   │   ├── components/
│   │   │   ├── auth/      # LoginPage, RegisterPage
│   │   │   ├── dashboard/ # DashboardPage, MetricCard, WeekTable
│   │   │   ├── admin/     # AdminPage (reports + employee mgmt)
│   │   │   └── shared/    # Layout (sidebar navigation)
│   │   ├── contexts/      # AuthContext (Firebase auth state)
│   │   ├── utils/         # api.js (fetch wrapper with token injection)
│   │   └── firebase.js    # Firebase client SDK init
│   ├── index.html
│   └── vite.config.js
│
├── backend/               # Node.js + Express API
│   └── src/
│       ├── index.js       # Entry point, middleware setup
│       ├── firebase.js    # Admin SDK init
│       ├── middleware/
│       │   └── auth.js    # verifyToken, requireAdmin
│       ├── routes/
│       │   ├── auth.js       # POST /register, GET /me, PATCH /me
│       │   ├── attendance.js # POST /punch, GET /today, GET /history
│       │   ├── summary.js    # GET /daily, /week, /range
│       │   └── admin.js      # Admin-only endpoints
│       └── utils/
│           └── compute.js # All HCM metric calculations
│
└── firestore.rules        # Security rules
```

---

## Setup Guide

### 1. Create Firebase project

1. Go to [console.firebase.google.com](https://console.firebase.google.com)
2. Create a new project (free Spark plan is sufficient)
3. Enable **Authentication → Email/Password**
4. Enable **Firestore Database** (start in test mode, then deploy rules)
5. Generate a **Service Account key**: Project Settings → Service accounts → Generate new private key

### 2. Backend setup (local dev)

```bash
cd backend
cp .env.example .env
# Fill in FIREBASE_PROJECT_ID and FIREBASE_SERVICE_ACCOUNT (paste the whole JSON as one line)
npm install
npm run dev   # starts on :3001
```

### 3. Frontend setup (local dev)

```bash
cd frontend
cp .env.example .env
# Fill in all VITE_FIREBASE_* values from Firebase Console → Project Settings → Your apps
# Set VITE_API_BASE_URL=http://localhost:3001 for local dev
npm install
npm run dev   # starts on :5173
```

### 4. Deploy to production

#### Backend → Render
1. Push this repo to GitHub
2. Create a new **Web Service** on [render.com](https://render.com), connect the repo
3. Set **Root Directory** to `backend`
4. Set **Build Command**: `npm install`
5. Set **Start Command**: `npm start`
6. Add environment variables in Render dashboard:
   - `FIREBASE_PROJECT_ID`
   - `FIREBASE_SERVICE_ACCOUNT` (paste the full service account JSON as a single line)
   - `PORT=3001`
   - `ALLOWED_ORIGINS=https://<your-site>.web.app,https://<your-site>.firebaseapp.com`

#### Frontend → Firebase Hosting
1. Update `VITE_API_BASE_URL` in `frontend/.env` to your Render backend URL
2. Build and deploy:
```bash
cd frontend
npm run build        # outputs to frontend/dist/

cd ..                # back to repo root (where firebase.json lives)
firebase login
firebase deploy --only firestore:rules
firebase deploy --only firestore:indexes
firebase deploy --only hosting
```

### 5. Create first admin user

1. Register a user via the app UI
2. In Firebase Console → Firestore → `users/{uid}` → edit `role` to `"admin"`

---

## API Reference

All endpoints require `Authorization: Bearer <firebase_id_token>` header.

| Method | Path | Description |
|---|---|---|
| POST | `/api/auth/register` | Create user profile after Firebase signup |
| GET | `/api/auth/me` | Get own profile |
| PATCH | `/api/auth/me` | Update own profile/schedule |
| POST | `/api/attendance/punch` | Clock in or out (`{ type: 'in' | 'out' }`) |
| GET | `/api/attendance/today` | Today's punches |
| GET | `/api/summary/daily?date=` | Daily computed summary |
| GET | `/api/summary/week?weekStart=` | 7-day summary with totals |
| GET | `/api/admin/report/daily?date=` | All employees' daily report (admin) |
| GET | `/api/admin/report/weekly?weekStart=` | Weekly aggregated report (admin) |
| GET | `/api/admin/employees` | List all employees (admin) |
| PATCH | `/api/admin/employees/:uid` | Update employee (admin) |
| GET | `/api/admin/attendance?uid=&date=` | Employee's punches (admin) |
| PATCH | `/api/admin/attendance/:punchId` | Edit punch timestamp (admin) |

---

## Firestore Collections

### `users/{uid}`
```json
{
  "uid": "...",
  "name": "Juan dela Cruz",
  "email": "juan@company.com",
  "role": "employee",
  "timezone": "Asia/Manila",
  "schedule": { "start": "09:00", "end": "18:00" },
  "createdAt": "2024-01-01T00:00:00.000Z"
}
```

### `attendance/{docId}`
```json
{
  "uid": "...",
  "type": "in",
  "timestamp": "2024-01-15T01:00:00.000Z",
  "date": "2024-01-15",
  "timezone": "Asia/Manila"
}
```

### `dailySummary/{uid_date}`
```json
{
  "uid": "...",
  "date": "2024-01-15",
  "employeeName": "Juan dela Cruz",
  "punchIn": "...",
  "punchOut": "...",
  "regularHours": 8,
  "otHours": 1.5,
  "ndHours": 0,
  "lateMinutes": 15,
  "undertimeMinutes": 0,
  "totalWorkedHours": 9.5
}
```
