"""REST API routes for AEGIS-X."""
from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import (
    create_access_token,
    get_current_user,
    hash_password,
    require_roles,
    verify_password,
)
from app.ml.anomaly import run_anomaly_detection
from app.ml.predictor import run_predictions
from app.models.entities import (
    Anomaly,
    AppSetting,
    DependencyEdge,
    GeneratedReport,
    Incident,
    IncidentNote,
    InfrastructureNode,
    Prediction,
    SensorReading,
    SimulationRun,
    User,
)
from app.optimization.optimizer import run_resource_optimization
from app.reports.pdf_generator import generate_pdf_report
from app.schemas.api_schemas import (
    AnomalyRunRequest,
    AnomalyStatusUpdate,
    AuthTokenResponse,
    FeedTickRequest,
    IncidentCreate,
    IncidentNoteCreate,
    IncidentUpdate,
    LoginRequest,
    OptimizationRequest,
    PredictionRunRequest,
    RegisterRequest,
    ReportGenerateRequest,
    SettingUpdateRequest,
    SimulationRequest,
    UserOut,
)
from app.services.simulator_feed import generate_sensor_tick
from app.simulations.cascade import run_cascade_simulation
from app.vulnerability.analyzer import analyze_vulnerability


router = APIRouter()


def _serialize_simulation(sim: SimulationRun, node_map: Dict[int, InfrastructureNode]) -> Dict[str, Any]:
    init_node = node_map.get(sim.initial_node_id) if sim.initial_node_id else None
    return {
        "id": sim.id,
        "name": sim.name,
        "initial_node_id": sim.initial_node_id,
        "initial_node_name": f"{init_node.code} · {init_node.name}" if init_node else "Unknown",
        "severity": sim.severity,
        "recovery_enabled": sim.recovery_enabled,
        "total_affected": sim.total_affected,
        "critical_affected": sim.critical_affected,
        "peak_risk_score": sim.peak_risk_score,
        "duration_steps": sim.duration_steps,
        "timeline": json.loads(sim.timeline_json or "[]"),
        "node_states": json.loads(sim.node_states_json or "{}"),
        "sector_impact": json.loads(sim.sector_impact_json or "{}"),
        "summary": sim.summary,
        "created_by": sim.created_by,
        "created_at": sim.created_at.isoformat() if sim.created_at else None,
    }


def _serialize_incident(inc: Incident, node_map: Dict[int, InfrastructureNode]) -> Dict[str, Any]:
    nd = node_map.get(inc.node_id) if inc.node_id else None
    return {
        "id": inc.id,
        "code": inc.code,
        "title": inc.title,
        "description": inc.description,
        "sector": inc.sector,
        "severity": inc.severity,
        "status": inc.status,
        "node_id": inc.node_id,
        "node_name": f"{nd.code} · {nd.name}" if nd else "Unassigned",
        "assigned_to": inc.assigned_to,
        "resolution_summary": inc.resolution_summary,
        "created_at": inc.created_at.isoformat() if inc.created_at else None,
        "updated_at": inc.updated_at.isoformat() if inc.updated_at else None,
        "notes": [
            {
                "id": note.id,
                "incident_id": note.incident_id,
                "author_name": note.author_name,
                "content": note.content,
                "created_at": note.created_at.isoformat() if note.created_at else None,
            }
            for note in sorted(inc.notes, key=lambda x: x.created_at or datetime.now(timezone.utc))
        ],
    }


# ---------- Public Health ----------
@router.get("/health")
def health_check():
    return {
        "status": "ok",
        "service": "AEGIS-X Intelligence API",
        "data_mode": "SIMULATED",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


# ---------- Authentication ----------
@router.post("/auth/login", response_model=AuthTokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.strip().lower()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account disabled.")
    token = create_access_token(subject=user.email, role=user.role, full_name=user.full_name)
    return AuthTokenResponse(access_token=token, user=UserOut.model_validate(user))


@router.post("/auth/register", response_model=AuthTokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=400, detail="An account with this email already exists.")
    user = User(
        email=email,
        full_name=payload.full_name.strip(),
        password_hash=hash_password(payload.password),
        role="operator",
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    token = create_access_token(subject=user.email, role=user.role, full_name=user.full_name)
    return AuthTokenResponse(access_token=token, user=UserOut.model_validate(user))


@router.get("/auth/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    return UserOut.model_validate(current_user)


# ---------- Dashboard Overview ----------
@router.get("/dashboard/overview")
def dashboard_overview(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    nodes = db.query(InfrastructureNode).all()
    edges = db.query(DependencyEdge).all()
    node_map = {n.id: n for n in nodes}

    avg_health = round(sum(n.health_score for n in nodes) / max(1, len(nodes)), 1)
    status_counts = {"NORMAL": 0, "WARNING": 0, "CRITICAL": 0, "RECOVERY": 0}
    sector_health: Dict[str, Dict[str, Any]] = {}

    for n in nodes:
        status_counts[n.status] = status_counts.get(n.status, 0) + 1
        sec = sector_health.setdefault(
            n.sector, {"sector": n.sector, "count": 0, "health_sum": 0.0, "load_sum": 0.0, "warnings": 0, "critical": 0}
        )
        sec["count"] += 1
        sec["health_sum"] += n.health_score
        sec["load_sum"] += n.load_pct
        if n.status == "WARNING":
            sec["warnings"] += 1
        elif n.status == "CRITICAL":
            sec["critical"] += 1

    sectors_list = [
        {
            "sector": s["sector"],
            "count": s["count"],
            "avg_health": round(s["health_sum"] / max(1, s["count"]), 1),
            "avg_load": round(s["load_sum"] / max(1, s["count"]), 1),
            "warnings": s["warnings"],
            "critical": s["critical"],
        }
        for s in sector_health.values()
    ]

    anomalies = (
        db.query(Anomaly)
        .filter(Anomaly.status == "DETECTED")
        .order_by(Anomaly.detected_at.desc())
        .limit(6)
        .all()
    )
    total_active_anomalies = db.query(Anomaly).filter(Anomaly.status == "DETECTED").count()

    preds = (
        db.query(Prediction)
        .filter(Prediction.horizon_hours == 24)
        .order_by(Prediction.risk_score.desc())
        .limit(5)
        .all()
    )
    incidents = (
        db.query(Incident)
        .order_by(Incident.updated_at.desc())
        .limit(5)
        .all()
    )
    open_incidents = db.query(Incident).filter(Incident.status != "Resolved").count()
    vuln = analyze_vulnerability(db)

    latest_sim = db.query(SimulationRun).order_by(SimulationRun.created_at.desc()).first()

    # Composite AI intelligence summary grounded in real DB values
    highest_pred = preds[0] if preds else None
    highest_node = node_map.get(highest_pred.node_id) if highest_pred else None
    ai_summary = (
        f"Monitoring {len(nodes)} simulated assets across 5 sectors ({len(edges)} dependency links). "
        f"System health averages {avg_health}% with {total_active_anomalies} active statistical anomalies "
        f"and {open_incidents} open incident(s). "
    )
    if highest_pred and highest_node:
        ai_summary += (
            f"Highest projected 24h risk is {highest_node.code} ({highest_node.name}) "
            f"at {highest_pred.risk_score:.1f}/100 ({highest_pred.risk_level})."
        )

    return {
        "data_mode": "SIMULATED",
        "system_status": (
            "CRITICAL" if status_counts["CRITICAL"] > 0
            else "ELEVATED" if status_counts["WARNING"] >= 2 or total_active_anomalies >= 4
            else "NOMINAL"
        ),
        "kpis": {
            "total_nodes": len(nodes),
            "total_edges": len(edges),
            "avg_health": avg_health,
            "active_anomalies": total_active_anomalies,
            "open_incidents": open_incidents,
            "spof_count": vuln["spof_count"],
            "vulnerability_index": vuln["overall_vulnerability_index"],
            "status_counts": status_counts,
        },
        "sectors": sectors_list,
        "recent_anomalies": [
            {
                "id": a.id,
                "node_id": a.node_id,
                "node_code": node_map[a.node_id].code if a.node_id in node_map else "",
                "node_name": node_map[a.node_id].name if a.node_id in node_map else "",
                "sector": node_map[a.node_id].sector if a.node_id in node_map else "",
                "metric_name": a.metric_name,
                "observed_value": a.observed_value,
                "expected_value": a.expected_value,
                "severity": a.severity,
                "detected_at": a.detected_at.isoformat() if a.detected_at else None,
            }
            for a in anomalies
        ],
        "top_predictions": [
            {
                "id": p.id,
                "node_id": p.node_id,
                "node_code": node_map[p.node_id].code if p.node_id in node_map else "",
                "node_name": node_map[p.node_id].name if p.node_id in node_map else "",
                "sector": node_map[p.node_id].sector if p.node_id in node_map else "",
                "risk_score": p.risk_score,
                "risk_level": p.risk_level,
                "failure_probability": p.failure_probability,
                "trend": p.trend,
                "horizon_hours": p.horizon_hours,
            }
            for p in preds
        ],
        "recent_incidents": [_serialize_incident(i, node_map) for i in incidents],
        "latest_simulation": {
            "id": latest_sim.id,
            "name": latest_sim.name,
            "total_affected": latest_sim.total_affected,
            "critical_affected": latest_sim.critical_affected,
            "peak_risk_score": latest_sim.peak_risk_score,
            "summary": latest_sim.summary,
        } if latest_sim else None,
        "ai_summary": ai_summary,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


# ---------- Infrastructure & Monitoring ----------
@router.get("/infrastructure/graph")
def get_infrastructure_graph(
    sector: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = db.query(InfrastructureNode)
    if sector and sector != "all":
        q = q.filter(InfrastructureNode.sector == sector)
    nodes = q.order_by(InfrastructureNode.sector, InfrastructureNode.code).all()
    edges = db.query(DependencyEdge).all()
    return {
        "data_mode": "SIMULATED",
        "nodes": [
            {
                "id": n.id,
                "code": n.code,
                "name": n.name,
                "sector": n.sector,
                "subtype": n.subtype,
                "status": n.status,
                "health_score": n.health_score,
                "load_pct": n.load_pct,
                "capacity": n.capacity,
                "unit": n.unit,
                "backup_capacity_pct": n.backup_capacity_pct,
                "primary_metric": n.primary_metric,
                "x": n.x,
                "y": n.y,
                "z": n.z,
                "district": n.district,
                "description": n.description,
                "updated_at": n.updated_at.isoformat() if n.updated_at else None,
            }
            for n in nodes
        ],
        "edges": [
            {
                "id": e.id,
                "source_id": e.source_id,
                "target_id": e.target_id,
                "weight": e.weight,
                "relationship_type": e.relationship_type,
                "latency_steps": e.latency_steps,
                "criticality": e.criticality,
                "description": e.description,
            }
            for e in edges
        ],
    }


@router.get("/infrastructure/nodes/{node_id}")
def get_node_detail(
    node_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    node = db.query(InfrastructureNode).filter(InfrastructureNode.id == node_id).first()
    if not node:
        raise HTTPException(status_code=404, detail="Infrastructure node not found.")

    all_nodes = {n.id: n for n in db.query(InfrastructureNode).all()}
    incoming = db.query(DependencyEdge).filter(DependencyEdge.target_id == node_id).all()
    outgoing = db.query(DependencyEdge).filter(DependencyEdge.source_id == node_id).all()
    readings = (
        db.query(SensorReading)
        .filter(SensorReading.node_id == node_id)
        .order_by(SensorReading.recorded_at.desc())
        .limit(48)
        .all()
    )
    anoms = (
        db.query(Anomaly)
        .filter(Anomaly.node_id == node_id)
        .order_by(Anomaly.detected_at.desc())
        .limit(10)
        .all()
    )
    pred = (
        db.query(Prediction)
        .filter(Prediction.node_id == node_id)
        .order_by(Prediction.created_at.desc())
        .first()
    )

    return {
        "node": {
            "id": node.id,
            "code": node.code,
            "name": node.name,
            "sector": node.sector,
            "subtype": node.subtype,
            "status": node.status,
            "health_score": node.health_score,
            "load_pct": node.load_pct,
            "capacity": node.capacity,
            "unit": node.unit,
            "backup_capacity_pct": node.backup_capacity_pct,
            "primary_metric": node.primary_metric,
            "x": node.x, "y": node.y, "z": node.z,
            "district": node.district,
            "description": node.description,
            "updated_at": node.updated_at.isoformat() if node.updated_at else None,
        },
        "upstream": [
            {
                "edge_id": e.id,
                "node_id": e.source_id,
                "code": all_nodes[e.source_id].code,
                "name": all_nodes[e.source_id].name,
                "sector": all_nodes[e.source_id].sector,
                "status": all_nodes[e.source_id].status,
                "weight": e.weight,
                "relationship_type": e.relationship_type,
                "criticality": e.criticality,
            }
            for e in incoming
            if e.source_id in all_nodes
        ],
        "downstream": [
            {
                "edge_id": e.id,
                "node_id": e.target_id,
                "code": all_nodes[e.target_id].code,
                "name": all_nodes[e.target_id].name,
                "sector": all_nodes[e.target_id].sector,
                "status": all_nodes[e.target_id].status,
                "weight": e.weight,
                "relationship_type": e.relationship_type,
                "criticality": e.criticality,
            }
            for e in outgoing
            if e.target_id in all_nodes
        ],
        "readings": [
            {
                "id": r.id,
                "metric_name": r.metric_name,
                "value": r.value,
                "unit": r.unit,
                "baseline_value": r.baseline_value,
                "health_snapshot": r.health_snapshot,
                "is_anomaly": r.is_anomaly,
                "recorded_at": r.recorded_at.isoformat() if r.recorded_at else None,
            }
            for r in reversed(readings)
        ],
        "anomalies": [
            {
                "id": a.id,
                "metric_name": a.metric_name,
                "observed_value": a.observed_value,
                "expected_value": a.expected_value,
                "z_score": a.z_score,
                "severity": a.severity,
                "status": a.status,
                "explanation": a.explanation,
                "detected_at": a.detected_at.isoformat() if a.detected_at else None,
            }
            for a in anoms
        ],
        "prediction": {
            "risk_score": pred.risk_score,
            "risk_level": pred.risk_level,
            "failure_probability": pred.failure_probability,
            "confidence": pred.confidence,
            "trend": pred.trend,
            "horizon_hours": pred.horizon_hours,
        } if pred else None,
    }


@router.post("/monitoring/tick")
def trigger_monitoring_tick(
    payload: FeedTickRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = generate_sensor_tick(
        db,
        inject_spike_node_id=payload.inject_spike_node_id,
        spike_magnitude=payload.spike_magnitude,
    )
    return result


# ---------- Anomalies ----------
@router.get("/anomalies")
def list_anomalies(
    severity: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    limit: int = Query(default=60, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    nodes = {n.id: n for n in db.query(InfrastructureNode).all()}
    q = db.query(Anomaly)
    if severity and severity != "ALL":
        q = q.filter(Anomaly.severity == severity)
    if status_filter and status_filter != "ALL":
        q = q.filter(Anomaly.status == status_filter)
    rows = q.order_by(Anomaly.detected_at.desc()).limit(limit).all()
    return {
        "items": [
            {
                "id": a.id,
                "node_id": a.node_id,
                "node_code": nodes[a.node_id].code if a.node_id in nodes else "",
                "node_name": nodes[a.node_id].name if a.node_id in nodes else "",
                "sector": nodes[a.node_id].sector if a.node_id in nodes else "",
                "metric_name": a.metric_name,
                "observed_value": a.observed_value,
                "expected_value": a.expected_value,
                "z_score": a.z_score,
                "iforest_score": a.iforest_score,
                "severity": a.severity,
                "status": a.status,
                "explanation": a.explanation,
                "detected_at": a.detected_at.isoformat() if a.detected_at else None,
            }
            for a in rows
        ],
        "disclaimer": "Detections represent statistical outliers on simulated sensor telemetry, not confirmed real-world faults.",
    }


@router.post("/anomalies/run")
def execute_anomaly_detection(
    payload: AnomalyRunRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return run_anomaly_detection(
        db,
        contamination=payload.contamination,
        z_threshold=payload.z_threshold,
    )


@router.patch("/anomalies/{anomaly_id}")
def update_anomaly_status(
    anomaly_id: int,
    payload: AnomalyStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    row = db.query(Anomaly).filter(Anomaly.id == anomaly_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Anomaly not found.")
    row.status = payload.status
    db.commit()
    return {"id": row.id, "status": row.status}


# ---------- Predictions ----------
@router.get("/predictions")
def list_predictions(
    horizon_hours: int = Query(default=24),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    nodes = {n.id: n for n in db.query(InfrastructureNode).all()}
    rows = (
        db.query(Prediction)
        .filter(Prediction.horizon_hours == horizon_hours)
        .order_by(Prediction.risk_score.desc())
        .all()
    )
    if not rows:
        run_predictions(db, horizon_hours=horizon_hours)
        rows = (
            db.query(Prediction)
            .filter(Prediction.horizon_hours == horizon_hours)
            .order_by(Prediction.risk_score.desc())
            .all()
        )
    return {
        "horizon_hours": horizon_hours,
        "items": [
            {
                "id": p.id,
                "node_id": p.node_id,
                "node_code": nodes[p.node_id].code if p.node_id in nodes else "",
                "node_name": nodes[p.node_id].name if p.node_id in nodes else "",
                "sector": nodes[p.node_id].sector if p.node_id in nodes else "",
                "horizon_hours": p.horizon_hours,
                "failure_probability": p.failure_probability,
                "risk_score": p.risk_score,
                "risk_level": p.risk_level,
                "confidence": p.confidence,
                "trend": p.trend,
                "factors": json.loads(p.factors_json or "[]"),
                "forecast_series": json.loads(p.forecast_series_json or "[]"),
                "model_name": p.model_name,
                "created_at": p.created_at.isoformat() if p.created_at else None,
            }
            for p in rows
        ],
        "disclaimer": "Probabilistic forecasts computed from synthetic historical time-series. Not externally validated against live grids.",
    }


@router.post("/predictions/run")
def execute_predictions(
    payload: PredictionRunRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return run_predictions(db, horizon_hours=payload.horizon_hours)


# ---------- Cascading Failure Simulation ----------
@router.get("/simulations")
def list_simulations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    nodes = {n.id: n for n in db.query(InfrastructureNode).all()}
    runs = db.query(SimulationRun).order_by(SimulationRun.created_at.desc()).limit(20).all()
    return {"items": [_serialize_simulation(r, nodes) for r in runs]}


@router.post("/simulations/run")
def execute_simulation(
    payload: SimulationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        run = run_cascade_simulation(
            db,
            name=payload.name,
            initial_node_id=payload.initial_node_id,
            severity=payload.severity,
            recovery_enabled=payload.recovery_enabled,
            max_steps=payload.max_steps,
            created_by=current_user.full_name,
        )
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    nodes = {n.id: n for n in db.query(InfrastructureNode).all()}
    return _serialize_simulation(run, nodes)


@router.delete("/simulations/{sim_id}")
def delete_simulation(
    sim_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    run = db.query(SimulationRun).filter(SimulationRun.id == sim_id).first()
    if not run:
        raise HTTPException(status_code=404, detail="Simulation not found.")
    db.delete(run)
    db.commit()
    return {"deleted": True, "id": sim_id}


# ---------- Vulnerability & Optimization ----------
@router.get("/vulnerability")
def get_vulnerability(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return analyze_vulnerability(db)


@router.post("/optimization/run")
def execute_optimization(
    payload: OptimizationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return run_resource_optimization(
        db,
        demand_surge_pct=payload.demand_surge_pct,
        reserve_floor_pct=payload.reserve_floor_pct,
        priority_sectors=payload.priority_sectors,
    )


# ---------- Incidents ----------
@router.get("/incidents")
def list_incidents(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    severity: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    nodes = {n.id: n for n in db.query(InfrastructureNode).all()}
    q = db.query(Incident)
    if status_filter and status_filter != "ALL":
        q = q.filter(Incident.status == status_filter)
    if severity and severity != "ALL":
        q = q.filter(Incident.severity == severity)
    rows = q.order_by(Incident.updated_at.desc()).all()
    if search:
        s = search.lower()
        rows = [r for r in rows if s in r.title.lower() or s in r.code.lower() or s in r.description.lower()]
    return {"items": [_serialize_incident(i, nodes) for i in rows]}


@router.post("/incidents", status_code=status.HTTP_201_CREATED)
def create_incident(
    payload: IncidentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    code = f"INC-{datetime.now(timezone.utc).year}-{uuid.uuid4().hex[:4].upper()}"
    inc = Incident(
        code=code,
        title=payload.title,
        description=payload.description,
        sector=payload.sector,
        severity=payload.severity,
        status="New",
        node_id=payload.node_id,
        assigned_to=payload.assigned_to,
    )
    db.add(inc)
    db.commit()
    db.refresh(inc)
    nodes = {n.id: n for n in db.query(InfrastructureNode).all()}
    return _serialize_incident(inc, nodes)


@router.patch("/incidents/{incident_id}")
def update_incident(
    incident_id: int,
    payload: IncidentUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    inc = db.query(Incident).filter(Incident.id == incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found.")
    if payload.status is not None:
        inc.status = payload.status
    if payload.severity is not None:
        inc.severity = payload.severity
    if payload.assigned_to is not None:
        inc.assigned_to = payload.assigned_to
    if payload.resolution_summary is not None:
        inc.resolution_summary = payload.resolution_summary
    inc.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(inc)
    nodes = {n.id: n for n in db.query(InfrastructureNode).all()}
    return _serialize_incident(inc, nodes)


@router.post("/incidents/{incident_id}/notes", status_code=status.HTTP_201_CREATED)
def add_incident_note(
    incident_id: int,
    payload: IncidentNoteCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    inc = db.query(Incident).filter(Incident.id == incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found.")
    note = IncidentNote(
        incident_id=incident_id,
        author_name=current_user.full_name,
        content=payload.content,
    )
    db.add(note)
    inc.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(inc)
    nodes = {n.id: n for n in db.query(InfrastructureNode).all()}
    return _serialize_incident(inc, nodes)


@router.delete("/incidents/{incident_id}")
def delete_incident(
    incident_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "analyst")),
):
    inc = db.query(Incident).filter(Incident.id == incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found.")
    db.delete(inc)
    db.commit()
    return {"deleted": True, "id": incident_id}


# ---------- Reports ----------
@router.get("/reports")
def list_reports(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = db.query(GeneratedReport).order_by(GeneratedReport.created_at.desc()).limit(30).all()
    return {
        "items": [
            {
                "id": r.id,
                "report_code": r.report_code,
                "title": r.title,
                "report_type": r.report_type,
                "file_size_bytes": r.file_size_bytes,
                "summary": r.summary,
                "created_by": r.created_by,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in rows
        ]
    }


@router.post("/reports/generate", status_code=status.HTTP_201_CREATED)
def create_report(
    payload: ReportGenerateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    record = generate_pdf_report(
        db,
        title=payload.title,
        report_type=payload.report_type,
        include_simulation_id=payload.include_simulation_id,
        created_by=current_user.full_name,
    )
    return {
        "id": record.id,
        "report_code": record.report_code,
        "title": record.title,
        "report_type": record.report_type,
        "file_size_bytes": record.file_size_bytes,
        "summary": record.summary,
        "created_by": record.created_by,
        "created_at": record.created_at.isoformat() if record.created_at else None,
    }


@router.get("/reports/{report_id}/download")
def download_report(
    report_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    record = db.query(GeneratedReport).filter(GeneratedReport.id == report_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Report not found.")
    path = Path(record.file_path)
    if not path.exists():
        raise HTTPException(status_code=404, detail="PDF file missing on disk.")
    return FileResponse(
        str(path),
        media_type="application/pdf",
        filename=f"{record.report_code}.pdf",
    )


# ---------- Settings ----------
@router.get("/settings")
def get_settings(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = db.query(AppSetting).all()
    data = {r.key: json.loads(r.value_json or "{}") for r in rows}
    return {"settings": data, "role": current_user.role}


@router.put("/settings/{key}")
def update_settings(
    key: str,
    payload: SettingUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    row = db.query(AppSetting).filter(AppSetting.key == key).first()
    if row:
        existing = json.loads(row.value_json or "{}")
        existing.update(payload.values)
        row.value_json = json.dumps(existing)
    else:
        row = AppSetting(key=key, value_json=json.dumps(payload.values))
        db.add(row)
    db.commit()
    return {"key": key, "values": json.loads(row.value_json)}
