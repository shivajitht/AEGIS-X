# AEGIS-X System Architecture

## Overview
**AEGIS-X** (*Autonomous Intelligence for Predicting, Simulating and Preventing Critical Infrastructure Failures*) is a full-stack decision-support platform modeling 22 interconnected synthetic infrastructure assets across 5 critical sectors:

1. **Power & Electricity** (`power`) — Solar/Gas Generation Plants, Transmission Substations, Microgrid Storage
2. **Water Supply & Distribution** (`water`) — Treatment Plants, Elevated Reservoirs, Booster Pumping Stations
3. **Hospitals & Healthcare** (`healthcare`) — Central Trauma Hospital, Regional Medical Centres, Cold-Chain Clinics
4. **Transportation Networks** (`transport`) — Metro Rail Hubs, Arterial Highway Bridges, Freight/Logistics Terminals
5. **Emergency Services** (`emergency`) — Command HQ, Fire & Rescue Stations, Ambulance Dispatch Depots

> **Safety Notice:** All telemetry, topology, anomalies, forecasts, and simulations operate exclusively on synthetic demonstration data. AEGIS-X never connects to real-world operational technology (OT) or SCADA systems.

## High-Level Data Flow
```
React + TypeScript + Vite (Port 5173)
  ├── Interactive 3D Digital Twin (Three.js / React Three Fiber + OrbitControls + Touch)
  ├── Interactive Particle Flow Network (Canvas 2D GPU-friendly, mouse/touch reactive)
  ├── Dependency Graph Explorer (React Flow / @xyflow/react)
  ├── Time-Series & Analytics Charts (Recharts)
  └── Typed REST Client (JWT Bearer Auth)
          │
          ▼  HTTP/JSON + PDF Stream
FastAPI Backend (Port 8000)
  ├── Core: Config, PBKDF2 Auth + HMAC-JWT + RBAC, SQLAlchemy ORM
  ├── Synthetic Feed: Deterministic diurnal curves + configurable fault injection
  ├── ML Engine: IsolationForest + Rolling Z-Score + Gradient Risk Forecaster
  ├── Simulation Engine: Weighted Directed Graph Cascade Propagation (with backup capacity)
  ├── Vulnerability Engine: Centrality, Single-Point-of-Failure (SPOF) Cut Impact
  ├── Optimization Engine: Constrained Cross-Sector Allocation (Linear / Priority Solver)
  └── Report Engine: ReportLab Branded Executive PDF Generator
          │
          ▼
SQLite (local dev: database/aegis_x.db) / PostgreSQL-compatible via DATABASE_URL
```

## Security Design
- Passwords hashed with `PBKDF2-HMAC-SHA256` (260,000 iterations, unique 16-byte random salt per user).
- Stateless signed JWT access tokens (`HS256`) with expiration (`exp`), role (`admin`, `analyst`, `operator`), and constant-time signature verification.
- Role-based authorization checks on sensitive actions (user settings, destructive clears, system configuration).
- Secrets read from environment variables (`.env`), never exposed to frontend code.
- Input validation via Pydantic v2 models on every request.

## Database Schema (SQLAlchemy ORM)
- `users`: id, email, full_name, password_hash, role, created_at
- `infrastructure_nodes`: id, code, name, sector, subtype, status, health_score, load_pct, capacity, backup_capacity_pct, x, y, z, district, description, metadata_json, updated_at
- `dependency_edges`: id, source_id, target_id, weight, relationship_type, latency_min, criticality, description
- `sensor_readings`: id, node_id, metric_name, value, unit, baseline_value, is_anomaly, recorded_at
- `anomalies`: id, node_id, metric_name, observed_value, expected_value, z_score, iforest_score, severity, status, explanation, detected_at
- `predictions`: id, node_id, horizon_hours, failure_probability, risk_score, risk_level, confidence, trend, factors_json, created_at
- `simulation_runs`: id, name, initial_node_id, severity, recovery_enabled, total_affected, peak_risk_score, duration_steps, timeline_json, node_states_json, summary, created_by, created_at
- `incidents`: id, code, title, description, sector, severity, status, node_id, assigned_to, resolution_summary, created_at, updated_at
- `incident_notes`: id, incident_id, author_name, content, created_at
- `generated_reports`: id, report_code, title, report_type, file_path, file_size_bytes, summary, created_by, created_at
- `app_settings`: key, value_json, updated_at

## Key Technical Risks & Mitigations
| Risk | Mitigation |
|---|---|
| Python 3.14 missing binary wheels for ML libs | Test wheel installs in Day 1; keep clean pure-NumPy statistical fallback for Isolation/Optimization if needed |
| Three.js WebGL unavailable on low-end GPUs | `WebGLErrorBoundary` + graceful interactive 2D SVG topology fallback + quality presets (`low`/`medium`/`high`) |
| React peer dependency mismatches | Pin React 18.3.1 with compatible R3F v8, Drei v9, Recharts v2, `@xyflow/react` v12 |
| Misleading "fake live" telemetry | Prominent `SIMULATED DATA` indicator in top bar and clear labels across every analytical view |
