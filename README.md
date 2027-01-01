# AEGIS-X
### Autonomous Intelligence for Predicting, Simulating and Preventing Critical Infrastructure Failures
**Predict. Simulate. Optimize. Protect.**

> **Important Safety Notice:** AEGIS-X is a decision-support and simulation platform operating exclusively on **synthetic demonstration data**. It does **not** connect to any real-world electrical grid, water utility, hospital, transportation, or emergency control system.

## Key Capabilities (AEGIS-X ULTIMATE)
- **Command Centre** — Unified mission-control overview with AI briefing, KPI tiles, sector health vs load charts, and live full-city 3D Digital Twin preview.
- **Cinematic 3D Metropolitan Digital Twin (`148 × 120`)** — Shared Three.js / React Three Fiber engine powered by procedural PBR textures (`pbrTextures.ts`), GPU HDRI `<Environment>` lighting, ACES Filmic tone mapping, and `2048×2048` shadows. Features 22 infrastructure-specific complexes across 5 districts, 42 weighted dependency links, ~180 lit nighttime curtain-wall skyscrapers with stepped penthouses & antennas, multilane asphalt roads, crosswalks, traffic signals, streetlights, moving traffic, engineered riverbank seawalls, animated reflective river, `TRN-02` cable-stayed skyway bridge, surface dual-rail railway corridor, aviation beacons, transmission towers, and crisp bottom-right 5-district legend.
- **Deep Underground Infrastructure (`Surface` / `Underground` / `Combined`)** — Water mains, HV electric ducts, fiber-optic comms, sewage interceptor trunks, deep metro subway bore with 3 station platforms & 2 animated trains, 5 ribbed concrete maintenance chambers, and 2 subterranean water booster pumping stations beneath `WTR-01` & `WTR-03`.
- **Full-Body Procedural Holographic AI Robot** — Silhouette-sampled GPU particle materialization (`5,500–26,000` particles), custom GLSL hologram shaders, projection platform, region-based raycast touch reactions, original deep male AI voice (`voiceAgent.ts`), and real backend NLU execution.
- **Interactive Particle & Web Audio Engine** — Hardware-adaptive (`low`/`medium`/`high`/`ultra`) 3D perspective particle network + 13 original procedural Web Audio cues with per-cue previews.
- **Infrastructure Monitoring** — Synthetic diurnal sensor feed with pause/resume, manual tick, search/filters, and one-click spike injection.
- **AI Anomaly Detection** — Hybrid `IsolationForest` + Rolling Z-Score detector with plain-English explanations, adjustable sensitivity thresholds, and Acknowledge/Dismiss workflow.
- **Predictive Intelligence** — Multi-horizon (`6h` / `24h` / `48h` / `72h`) failure risk scoring, forecast uncertainty bands, and explainable factor attribution.
- **Cascading Failure Simulation (Full-City Parity)** — Shares the **exact same complete metropolitan city** as the Digital Twin (`compact` mode no longer strips contextual buildings). Supports `Play`/`Pause`/`Resume`/`Restart`, scrubbing, paired **Compare With vs. Without Recovery**, saved run comparison, and one-click **Export Simulation PDF Report**.
- **Vulnerability & Resilience Analytics** — Exact Brandes betweenness centrality, cascade reach index, SPOF detection, **Infrastructure Resilience Score (`0–100`)** per asset/sector/city, and recovery priority tiers (`IMMEDIATE` / `HIGH` / `ROUTINE`).
- **Enhanced Asset Telemetry Inspector** — Docked side drawer keeping all Digital Twin right-side controls accessible while displaying capacity, health/load/backup, resilience score, maintenance/failover advisory, telemetry trend, risk prediction, and clickable upstream/downstream links.
- **Resource Optimization** — Real `SciPy HiGHS` linear program solver comparing baseline vs optimized cross-sector allocation under demand surge and reserve constraints.
- **Incident Management** — Database-persisted lifecycle (`New`, `Investigating`, `Active`, `Contained`, `Resolved`), filters, and timestamped investigation notes.
- **Automated PDF Reports** — Branded ReportLab PDFs (`executive_summary`, `simulation_brief`, `vulnerability_audit`) generated from live database records with authenticated download.
- **Performance & Code Splitting** — `React.lazy` route splitting + Rollup `manualChunks` (`127.15 kB` initial app entry, 93% reduction from `1,892 kB`; lazy pages `3.99–12.78 kB` each).
- **Security & Auth** — `PBKDF2-HMAC-SHA256` salted password hashing, signed `HS256` JWT tokens (strict `AEGIS_SECRET_KEY` env var), rate limiting (`180 req/60s/IP`), and RBAC (`admin`, `analyst`, `operator`).

## Demo Accounts (Local Development)
| Role | Email | Password |
|---|---|---|
| Admin | `admin@aegis-x.local` | `AegisDemo!2027` |
| Analyst | `analyst@aegis-x.local` | `Analyst!2027` |

## Quick Start (Windows 11)
1. **First-time setup:**
   ```powershell
   .\scripts\setup.ps1
   ```
2. **Start both servers:**
   ```powershell
   .\scripts\start.ps1
   ```
   - Frontend: http://localhost:5173
   - Backend API Docs (Swagger): http://127.0.0.1:8000/docs
3. **Run automated tests:**
   ```powershell
   # Backend (Pytest)
   Set-Location backend
   .\.venv\Scripts\python.exe -m pytest -v

   # Frontend (Vitest)
   Set-Location ..\frontend
   & "C:\Program Files\nodejs\npm.cmd" test
   ```
4. **Stop servers:** Close the two PowerShell windows opened by `start.ps1` (or run `.\scripts\stop.ps1`).

## Tech Stack
- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Three.js, React Three Fiber, Drei, Recharts, Lucide Icons, Framer Motion, React Flow
- **Backend:** Python 3.14, FastAPI, Pydantic v2, SQLAlchemy ORM, SQLite (PostgreSQL-ready via `DATABASE_URL`)
- **AI / Optimization:** NumPy, Pandas, Scikit-learn (`IsolationForest`), SciPy (`linprog` HiGHS)
- **Reports:** ReportLab
- **Testing:** Pytest, Vitest, React Testing Library

## Documentation
- Architecture & Risk Register: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- Zero-Budget Public Deployment (Vercel Hobby + Render Free): [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)
- Live Progress Log: [`DEVELOPMENT_PROGRESS.md`](DEVELOPMENT_PROGRESS.md)
