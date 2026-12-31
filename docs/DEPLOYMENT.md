# AEGIS-X — 100% FREE Public Deployment Guide (Beginner Friendly)

> **Honest Status:** AEGIS-X is **100% prepared** for zero-cost public deployment (`frontend/vercel.json`, `frontend/.env.production.example`, `backend/Dockerfile`, `render.yaml`), with zero hardcoded secrets and zero paid APIs. It is **NOT yet publicly live** until you create/connect your free GitHub, Render, and Vercel accounts below.

---

## 1. Free Hosting Architecture ($0 / Month)

| Component | Free Service | Public URL | Why This Service? |
|---|---|---|---|
| **Source Code** | **GitHub Free** | `github.com/<you>/AEGIS-X` | Free hosting & automatic re-deploys on push |
| **Frontend (React + 3D Robot)** | **Vercel Hobby (Free)** | `https://aegis-x.vercel.app` *(if available; otherwise `https://aegis-x-<you>.vercel.app`)* | Fast global HTTPS CDN (HTTPS is required for microphone voice input!) |
| **Backend (Python FastAPI + ML)** | **Render Free (Docker)** | `https://aegis-x-api.onrender.com` | Runs FastAPI, Scikit-learn, SciPy, SQLAlchemy & ReportLab (Vercel cannot run a persistent Python server) |
| **Database (Built-in Free)** | **SQLite** (auto-seeded) | `/tmp/aegis_x.db` inside Render | Zero extra signup; resets & re-seeds synthetic demo data on redeploy *(optional free permanent Postgres: Neon / Supabase)* |

---

## 2. Actual Free-Tier Limits & Credit Card Rules

- **GitHub Free:** **$0**, **no credit card required**. Unlimited public & private repositories.
- **Vercel Hobby (Free):** **$0**, **no credit card required**. Strictly for **personal / non-commercial** projects.
  - 100 GB bandwidth / month, 1M CDN requests / month, 100 deployments / day.
  - If you exceed a limit, Vercel **pauses** the project until next month (never charges you).
- **Render Free Web Service:** **$0**, **usually no credit card required** *(occasionally asks for verification/card on flagged networks or workspaces as anti-abuse protection — watch the screen and do not accept any paid plan).*
  - 512 MB RAM, shared CPU, 100 GB outbound bandwidth / month.
  - **Spins down after 15 minutes of inactivity:** the very first request wakes it up in ~30–50 seconds.
  - **Ephemeral disk:** `/tmp/aegis_x.db` resets whenever Render restarts or redeploys, then automatically re-seeds the 22-node synthetic city.
  - *(Note: Render's free PostgreSQL expires after 30 days, so keep SQLite for a zero-maintenance free demo — or paste a free Neon/Supabase `postgresql://` URL into `DATABASE_URL` later if you want permanent incidents/reports.)*

---

## 3. Step-by-Step Setup for Beginners

### Step A — Create a Free GitHub Account & Push Your Code
1. Go to https://github.com/signup and create a free account (no card).
2. Click **`+` → New repository**, name it **`AEGIS-X`**, choose **Public** (or Private), leave README unchecked, and click **Create repository**.
3. Open **PowerShell** inside your project folder and run:
   ```powershell
   git add .
   git commit -m "Prepare AEGIS-X for free Vercel and Render deployment"
   git branch -M main
   git remote add origin https://github.com/<YOUR-USERNAME>/AEGIS-X.git
   git push -u origin main
   ```
   *(Double-check: `.gitignore` automatically blocks `.env`, `backend/.venv/`, `frontend/node_modules/`, `database/*.db`, and `*.tsbuildinfo` — no private files are pushed.)*

---

### Step B — Deploy the Python Backend on Render (Free)
1. Go to https://render.com and sign up **with GitHub** (Free plan — do **not** pick Starter/Standard).
2. Click **New → Blueprint** (or **New → Web Service** → connect your `AEGIS-X` repo).
3. Render detects **`render.yaml`** automatically:
   - Service name: `aegis-x-api`
   - Plan: **`Free`** (`$0/month`)
   - Runtime: `Docker` (`backend/Dockerfile`)
   - Health check: `/api/health`
   - `AEGIS_SECRET_KEY`: **auto-generated securely by Render** (never committed to GitHub!)
   - `DATABASE_URL`: `sqlite:////tmp/aegis_x.db`
   - `CORS_ORIGINS`: `https://aegis-x.vercel.app`
   - `CORS_ORIGIN_REGEX`: `^https://aegis-x(-[a-z0-9-]+)?\.vercel\.app$` *(allows fallback Vercel URLs automatically!)*
4. *(Optional recommended)* Add `DEMO_ADMIN_PASSWORD` and `DEMO_ANALYST_PASSWORD` in Render's Environment tab if you want custom demo login passwords.
5. Click **Apply / Deploy Web Service** and wait ~3–6 minutes for the Docker build.
6. Test your backend URL in a browser:
   ```text
   https://<your-render-service>.onrender.com/api/health
   ```
   Confirm you see: `{"status":"ok","service":"AEGIS-X Intelligence API","data_mode":"SIMULATED",...}`

---

### Step C — Deploy the Frontend on Vercel Hobby (Free)
1. Go to https://vercel.com/signup and choose **Continue with GitHub** → pick **Hobby (Personal / Free)**.
2. Click **Add New → Project** and **Import** your **`AEGIS-X`** repository.
3. Configure these exact settings:
   - **Project Name:** `aegis-x` *(gives you `https://aegis-x.vercel.app` if unclaimed; otherwise try `aegis-x-demo` or `aegis-x-<yourname>`)*
   - **Root Directory:** **`frontend`** *(important — click Edit and choose `frontend`!)*
   - **Framework Preset:** **`Vite`** *(auto-detected from `frontend/vercel.json`)*
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Open **Environment Variables** and add **ONE** variable:
   - Name: **`VITE_API_BASE_URL`**
   - Value: **`https://<your-render-service>.onrender.com/api`** *(include `/api` at the end! Never put secrets here.)*
5. Click **Deploy** and wait ~1–2 minutes.
6. Open your live `https://<your-project>.vercel.app` URL!

---

### Step D — Update CORS (If Your Vercel URL Differs)
If Vercel gave you a URL other than `https://aegis-x.vercel.app` (for example `https://aegis-x-john.vercel.app`):
1. Open your Render service → **Environment**.
2. Set **`CORS_ORIGINS`** to your exact Vercel URL (e.g. `https://aegis-x-john.vercel.app`).
3. Click **Save Changes** (Render redeploys automatically).

---

### Step E — Final Live Verification Checklist
Open your public `.vercel.app` URL on **desktop Chrome/Edge** and **your phone**:
- [ ] Login page loads over HTTPS with no console errors.
- [ ] Signing in works *(first request may take ~30–50s if Render Free was asleep).*
- [ ] Command Centre shows live simulated KPIs, charts, and 3D holographic Digital Twin.
- [ ] Clicking **`Activate AEGIS-X`** materializes the full-body holographic AI robot smoothly.
- [ ] Microphone voice button prompts for mic permission over HTTPS and responds with speech.
- [ ] Mobile viewport (`~390px`) shows the Send button cleanly without clipping.
- [ ] Generating a PDF report downloads properly.

## Built-In Free Safety & Performance Protections
- **Zero Paid APIs:** Web Speech synthesis/recognition, procedural Three.js/GLSL 3D robot, IsolationForest, SciPy HiGHS, and ReportLab all run completely free.
- **No Exposed Secrets:** Frontend contains zero API keys, database URLs, or JWT secrets.
- **Rate Limiter:** `180 requests / 60s / IP` protects Render Free compute (exempts `/api/health`).
- **Auto Hardware Scaling:** Particle counts automatically adapt across `low`, `medium`, `high`, and `ultra` tiers for smooth mobile & laptop FPS.
- **Simulated Data Only:** Zero connection to real power grids, water utilities, hospitals, transit, or emergency systems.
