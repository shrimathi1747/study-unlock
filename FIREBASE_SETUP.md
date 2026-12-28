# Firebase Setup & Deployment Guide

This app uses **React (Vite)** for the frontend and **Firebase (Firestore, Storage, Authentication, Hosting)** for the backend.

---

## Step 1: Create a Firebase Project
1. Go to [Firebase Console](https://console.firebase.google.com/) and click **Add project**.
2. Name your project (e.g., `tn-exam-materials`) and finish setup (the free **Spark** plan works for Firestore, Auth, and Hosting; note that Firebase Storage requires enabling Storage in the console—if your region asks for Blaze for Storage, you can upgrade to Blaze pay-as-you-go with a low budget alert).

---

## Step 2: Register a Web App & Copy Keys
1. In **Project Settings** → **General** → **Your apps**, click the **Web (`</>`)** icon.
2. Register the app and copy the `firebaseConfig` values.
3. Copy `frontend/.env.example` to `frontend/.env` and paste your real values:

```env
VITE_FIREBASE_API_KEY=AIza...
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project
VITE_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789
VITE_FIREBASE_APP_ID=1:123456789:web:abcdef
```

---

## Step 3: Enable Firebase Services
In the Firebase Console sidebar:
1. **Firestore Database** → **Create database** → choose a region close to Tamil Nadu (e.g., `asia-south1` Mumbai) → start in **Production mode**.
2. **Storage** → **Get started** → choose the same region (`asia-south1` Mumbai) → start in **Production mode**.
3. **Authentication** → **Get started** → **Sign-in method** → enable **Email/Password**.

---

## Step 4: Create Your Admin Account (Password Protected)
1. Go to **Authentication** → **Users** → **Add user**.
2. Enter your admin **Email** and a strong **Password**.
3. Copy the newly created user's **User UID**.
4. Go to **Firestore Database** → **Data** → **Start collection**:
   - Collection ID: `admins`
   - Document ID: paste your **User UID** exactly
   - Add field: `role` (string) = `admin`
   - Save!

Only accounts whose UID exists in `/admins/{uid}` can access the Admin Panel, read registered mobile numbers, edit links, or upload videos/PDFs.

---

## Step 5: Deploy Rules & Host Your Site
Install Firebase CLI (if not installed) and log in from the project root folder:

```powershell
npm install -g firebase-tools
firebase login
```

Link your project by copying `.firebaserc.example` to `.firebaserc` and replacing `your-firebase-project-id` with your actual Firebase Project ID (or run `firebase use --add`).

Now build and deploy everything (Firestore rules, Storage rules, and React Hosting):

```powershell
npm run build
firebase deploy
```

To deploy only rules after editing them:
```powershell
firebase deploy --only firestore:rules,storage
```

To validate your Firestore rules before deploying:
```powershell
firebase deploy --only firestore:rules --dry-run
```

---

## Step 6: Run Locally During Development
From the project root:

```powershell
npm run dev
```

- **App (Page 1):** `http://localhost:5173`
- **Page 2 (Exams):** `http://localhost:5173/exams`
- **Page 3 (Materials):** `http://localhost:5173/materials/tnusrb-pc` (or `tnusrb-si`, `tnpsc`)
- **Admin Login:** `http://localhost:5173/admin/login`

---

## Step 7: Upload Content in the Admin Panel
1. Visit `/admin/login` and sign in with your admin email & password.
2. Open **Video & Links**:
   - Upload your Page 1 explainer **video** (MP4/WebM, max 200 MB).
   - Set **Support**, **Instagram**, **YouTube**, and **Telegram** links.
   - Set **Comment Reel** and **Like Reel** links separately for **TNUSRB PC**, **TNUSRB SI**, and **TNPSC**.
   - Click **Save All Links**.
3. Open **Upload PDFs**:
   - Select each exam (**TNUSRB PC**, **TNUSRB SI**, **TNPSC**) and upload PDFs (max 50 MB each) for **School Book**, **Day Sheet**, and **Extra Material**.
4. Open **Visitors & Numbers**:
   - View live total visitor count and all registered 10-digit mobile numbers (searchable + CSV export).

---

## Security & Verification Notes
- **Phone Number Privacy**: Raw 10-digit mobile numbers live exclusively in `/registrations/{phone}`, where `read` (`get` and `list`) is strictly restricted to admins via `firestore.rules`.
- **Spark-Plan Lookup Tradeoff**: Repeat-visit login without OTP checks `/userLookup/{sha256(phone)}` (no raw phone stored, bulk `list` denied). Because 10-digit numbers are a finite space, a determined attacker could probe individual known numbers one at a time via SHA-256 `get`. For zero-enumeration protection (or real SMS OTP verification), move login/lookup behind Firebase Cloud Functions with a server-side secret pepper (Blaze plan) or Firebase Phone Auth.
- **Hidden 10-Second Timers**: Page 1 and Page 2 unlock silently 10 seconds after tapping the social/Reel links using `localStorage` + Firestore timestamp syncing so progress survives app-switching and reloads. Like any client-side timer, it cannot prove via Instagram/YouTube/Telegram APIs that a user actually followed, subscribed, liked, or commented.
- **Bot Protection (Recommended)**: In Firebase Console, enable **Firebase App Check (reCAPTCHA v3 / Enterprise)** to deter automated visitor-counter or registration spam.
