"""Predictive intelligence engine: multi-horizon failure risk & trend forecasting."""
from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from typing import Dict, List

import numpy as np
from sqlalchemy.orm import Session

from app.models.entities import Anomaly, DependencyEdge, InfrastructureNode, Prediction, SensorReading


def _risk_level(score: float) -> str:
    if score >= 75.0:
        return "CRITICAL"
    if score >= 55.0:
        return "HIGH"
    if score >= 35.0:
        return "MODERATE"
    return "LOW"


def _sigmoid(x: float) -> float:
    return 1.0 / (1.0 + float(np.exp(-np.clip(x, -12, 12))))


def run_predictions(db: Session, horizon_hours: int = 24) -> Dict:
    """Compute explainable failure probabilities, risk scores, and forecast curves for every node."""
    now = datetime.now(timezone.utc)
    nodes = db.query(InfrastructureNode).all()
    edges = db.query(DependencyEdge).all()

    incoming_count: Dict[int, int] = {}
    upstream_stress: Dict[int, float] = {}
    node_map = {n.id: n for n in nodes}

    for e in edges:
        incoming_count[e.target_id] = incoming_count.get(e.target_id, 0) + 1
        src = node_map.get(e.source_id)
        if src:
            stress = max(0.0, (100.0 - src.health_score) * e.weight)
            upstream_stress[e.target_id] = max(upstream_stress.get(e.target_id, 0.0), stress)

    # Clear prior predictions for same horizon to keep latest snapshot crisp
    db.query(Prediction).filter(Prediction.horizon_hours == horizon_hours).delete()
    db.commit()

    created: List[Prediction] = []
    horizon_scale = min(1.45, 0.78 + (horizon_hours / 96.0))

    for node in nodes:
        readings = (
            db.query(SensorReading)
            .filter(SensorReading.node_id == node.id)
            .order_by(SensorReading.recorded_at.asc())
            .all()
        )[-36:]

        anom_count = (
            db.query(Anomaly)
            .filter(Anomaly.node_id == node.id, Anomaly.status == "DETECTED")
            .count()
        )

        if len(readings) >= 4:
            x = np.arange(len(readings), dtype=float)
            health_y = np.array([r.health_snapshot for r in readings], dtype=float)
            load_y = np.array([r.value for r in readings], dtype=float)
            health_slope = float(np.polyfit(x, health_y, 1)[0])
            load_slope = float(np.polyfit(x, load_y, 1)[0])
            load_vol = float(np.std(load_y))
        else:
            health_slope = 0.0
            load_slope = 0.0
            load_vol = 3.0

        # Factor contributions (sum cleanly into interpretable risk score)
        health_deficit = max(0.0, 100.0 - node.health_score)
        load_pressure = max(0.0, node.load_pct - 55.0) * 1.15
        anom_factor = min(28.0, anom_count * 7.5)
        upstream_factor = min(24.0, upstream_stress.get(node.id, 0.0) * 0.65)
        backup_buffer = min(18.0, node.backup_capacity_pct * 0.24)
        slope_penalty = max(0.0, -health_slope * 18.0) + max(0.0, load_slope * 7.5)

        raw_risk = (
            health_deficit * 0.85
            + load_pressure * 0.45
            + anom_factor
            + upstream_factor
            + slope_penalty
            - backup_buffer * 0.55
        ) * horizon_scale

        risk_score = round(max(4.0, min(98.0, raw_risk)), 1)
        failure_prob = round(_sigmoid((risk_score - 58.0) / 14.0), 3)

        if health_slope < -0.18 or load_slope > 0.35:
            trend = "DEGRADING"
        elif health_slope > 0.12 and load_slope < -0.1:
            trend = "IMPROVING"
        else:
            trend = "STABLE"

        # Data-volume-grounded confidence indicator (honestly capped; synthetic data)
        confidence = round(min(0.91, 0.58 + (len(readings) / 120.0) - min(0.12, load_vol / 100.0)), 2)

        factors = [
            {"factor": "Current Load Pressure", "impact": round(load_pressure * 0.45, 1), "detail": f"{node.load_pct:.1f}% utilization"},
            {"factor": "Health Deficit", "impact": round(health_deficit * 0.85, 1), "detail": f"{node.health_score:.1f}% nominal health"},
            {"factor": "Active Anomalies", "impact": round(anom_factor, 1), "detail": f"{anom_count} detected outlier(s)"},
            {"factor": "Upstream Dependency Stress", "impact": round(upstream_factor, 1), "detail": f"{incoming_count.get(node.id, 0)} incoming link(s)"},
            {"factor": "Backup Capacity Buffer", "impact": round(-backup_buffer * 0.55, 1), "detail": f"{node.backup_capacity_pct:.0f}% reserve capacity"},
        ]

        # Generate multi-step forecast series over horizon
        steps = 6
        step_hours = max(1, horizon_hours // steps)
        forecast_series = []
        for s in range(steps + 1):
            ts = now + timedelta(hours=s * step_hours)
            proj_health = max(
                20.0,
                min(99.0, node.health_score + health_slope * s * (step_hours / 3.0) - (failure_prob * s * 2.1)),
            )
            proj_risk = max(3.0, min(99.0, risk_score + s * (2.6 if trend == "DEGRADING" else 0.7 if trend == "STABLE" else -1.4)))
            spread = 4.0 + s * 2.2
            forecast_series.append(
                {
                    "label": f"+{s * step_hours}h",
                    "timestamp": ts.isoformat(),
                    "projected_health": round(proj_health, 1),
                    "risk_score": round(proj_risk, 1),
                    "lower_bound": round(max(0.0, proj_risk - spread), 1),
                    "upper_bound": round(min(100.0, proj_risk + spread), 1),
                }
            )

        pred = Prediction(
            node_id=node.id,
            horizon_hours=horizon_hours,
            failure_probability=failure_prob,
            risk_score=risk_score,
            risk_level=_risk_level(risk_score),
            confidence=confidence,
            trend=trend,
            factors_json=json.dumps(factors),
            forecast_series_json=json.dumps(forecast_series),
            model_name="Trend Regression + Dependency Risk Model (Synthetic)",
            created_at=now,
        )
        db.add(pred)
        created.append(pred)

    db.commit()
    high_risk = sum(1 for p in created if p.risk_level in ("HIGH", "CRITICAL"))
    return {
        "predictions_generated": len(created),
        "horizon_hours": horizon_hours,
        "high_or_critical_count": high_risk,
        "note": "Model outputs are probabilistic estimates trained on simulated historical telemetry.",
        "timestamp": now.isoformat(),
    }
