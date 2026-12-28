# Study Unlock — Sequential Content Unlocking Web Application

A full-stack **React + Node.js/Express + MongoDB** web application with sequential task gates, server-enforced 15-second countdown timers, persistent unique visitor tracking, independent category unlocking (**TNUSRB PC**, **TNUSRB SI**, **TNPSC**), Google Drive Material Hubs, and a secured **Admin Dashboard**.

## Folder Structure

```text
study unlock/
├── backend/
│   ├── .env
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── config/db.js
│       ├── models/          # Visitor, UserProgress, SocialTask, Category, Material, Settings, Admin
│       ├── middleware/      # visitorSession, adminAuth, errorHandler
│       ├── routes/          # public, visitors, progress, categories, materials, admin
│       ├── utils/           # seed, validators, progressSerializer
│       └── server.js
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── api/client.js
│       ├── components/      # VideoHeader, VisitorCounter, TaskCard, MaterialCard, ProgressBar, etc.
│       ├── context/         # AppContext, AdminContext
│       ├── hooks/           # useTaskGate
│       ├── pages/           # Home, Dashboard, CategoryGate, MaterialHub, AdminLogin, AdminDashboard
│       ├── App.jsx
│       ├── index.css
│       └── main.jsx
├── package.json
└── README.md
```

## Quick Start

### 1. Prerequisites
- **Node.js** 18+ (tested with v24)
- **MongoDB** running locally on `mongodb://127.0.0.1:27017` (or a MongoDB Atlas URI in `backend/.env`)

### 2. Environment Variables
Check `backend/.env` (created from `backend/.env.example`):

```env
PORT=5050
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/study_unlock
CLIENT_URL=http://localhost:5173
JWT_SECRET=<strong-random-hex-secret>
TASK_WAIT_SECONDS=15
CHECKING_DELAY_MS=1800
ADMIN_EMAIL=admin@studyunlock.local
ADMIN_PASSWORD=ChangeMe@12345
ADMIN_NAME=Site Administrator
```

> **Security:** Never commit `backend/.env` or expose admin credentials in the frontend. Change `ADMIN_PASSWORD` and `JWT_SECRET` before deploying to production.

### 3. Install Dependencies (if cloning fresh)
```bash
npm run install:all
```

### 4. Seed Database (Optional — auto-runs on server startup)
```bash
npm run seed
```

### 5. Run Backend & Frontend
Open two terminals in the project root:

**Terminal 1 — Backend API (`http://localhost:5050`):**
```bash
npm run dev:backend
```

**Terminal 2 — Frontend Vite App (`http://localhost:5173`):**
```bash
npm run dev:frontend
```

## Admin Dashboard & Configuring Links
1. Open `http://localhost:5173/admin`
2. Sign in with the `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `backend/.env`.
3. Configure:
   - **Video & Social Links**: Header explainer video URL (YouTube or direct `.mp4`), Instagram, YouTube, and Telegram links.
   - **Category Tasks**: Independent `LIKE` and `COMMENT` URLs for **TNUSRB PC**, **TNUSRB SI**, and **TNPSC**.
   - **Google Drive Materials**: Real Google Drive sharing links for **School Book**, **Day Sheet**, **Test**, and **Others** in each category (plus add custom material cards).

> No fake or placeholder Google Drive URLs are pre-populated as working links. Unconfigured Drive cards honestly display **Link Pending / DRIVE LINK NOT CONFIGURED** until added by the administrator.

## Verification Disclaimer
The 15-second countdown timer simulates task completion and enforces sequential waiting on the backend via `startedAt` and `unlockAt` timestamps. It does **not** prove via third-party platform APIs that a user followed, subscribed, liked, or commented on Instagram, YouTube, or Telegram.
