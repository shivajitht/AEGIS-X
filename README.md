# AEGIS-X
### Autonomous Intelligence for Predicting, Simulating and Preventing Critical Infrastructure Failures
**Predict. Simulate. Optimize. Protect.**

> **Important Safety Notice:** AEGIS-X is a decision-support and simulation platform operating exclusively on **synthetic demonstration data**. It does **not** connect to any real-world electrical grid, water utility, hospital, transportation, or emergency control system.

## Key Capabilities
- **Command Centre** — Unified mission-control overview with AI briefing, KPI tiles, sector health vs load charts, and live 3D Digital Twin preview.
- **Interactive 3D Digital Twin** — Three.js / React Three Fiber 3D city model spanning 22 assets and 42 weighted dependency links across Power, Water, Healthcare, Transportation, and Emergency Services. Supports orbit, pan, zoom, touch gestures, node selection, dependency highlighting, animated flow packets, and graceful 2D SVG WebGL fallback.
- **Interactive Particle System** — Hardware-adaptive, mouse- and touch-responsive particle network with sector-specific flow behavior that reacts dynamically to `NORMAL`, `WARNING`, and `CRITICAL` simulation states.
- **Infrastructure Monitoring** — Synthetic diurnal sensor feed with pause/resume, manual tick, search/filters, and one-click spike injection.
- **AI Anomaly Detection** — Real `IsolationForest` + Rolling Z-Score hybrid detector with plain-English explanations, adjustable sensitivity thresholds, and Acknowledge/Dismiss workflow.
- **Predictive Intelligence** — Multi-horizon (`6h` / `24h` / `48h` / `72h`) failure risk scoring, forecast uncertainty bands, and explainable factor attribution.
- **Cascading Failure Simulation** — Weighted directed graph propagation engine with backup capacity buffering, automated recovery, synchronized 3D playback, timeline scrubbing, and scenario comparison.
- **Vulnerability Analysis** — Exact Brandes betweenness centrality, cascade reach index, Single Point of Failure (SPOF) detection, and decision-support resilience recommendations.
- **Resource Optimization** — Real `SciPy HiGHS` linear program solver comparing baseline vs optimized cross-sector allocation under demand surge and emergency reserve constraints.
- **Incident Management** — Database-persisted incident lifecycle (`New`, `Investigating`, `Active`, `Contained`, `Resolved`), filters, and timestamped investigation notes.
- **Automated PDF Reports** — Branded executive PDF generation via ReportLab using live database records, with authenticated download.
- **Security & Auth** — `PBKDF2-HMAC-SHA256` salted password hashing, signed `HS256` JWT tokens, and role-based access control (`admin`, `analyst`, `operator`).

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
- Live Progress Log: [`DEVELOPMENT_PROGRESS.md`](DEVELOPMENT_PROGRESS.md)
