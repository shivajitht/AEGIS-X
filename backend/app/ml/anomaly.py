"""Hybrid AI anomaly detection: IsolationForest + rolling Z-score + IQR analysis."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Dict, List

import numpy as np
from sqlalchemy.orm import Session

from app.models.entities import Anomaly, InfrastructureNode, SensorReading

try:
    from sklearn.ensemble import IsolationForest

    HAS_SKLEARN = True
except Exception:
    HAS_SKLEARN = False


def _severity_from_scores(z_abs: float, if_score: float) -> str:
    combined = z_abs + max(0.0, if_score * 3.0)
    if combined >= 4.6:
        return "CRITICAL"
    if combined >= 3.4:
        return "HIGH"
    if combined >= 2.5:
        return "MEDIUM"
    return "LOW"


def _explain_anomaly(
    node: InfrastructureNode,
    observed: float,
    expected: float,
    z_score: float,
    if_score: float,
    used_iforest: bool,
) -> str:
    direction = "above" if observed > expected else "below"
    delta = abs(observed - expected)
    pct_diff = (delta / max(expected, 1.0)) * 100.0
    model_note = (
        f"IsolationForest outlier score {if_score:.2f}"
        if used_iforest
        else f"robust IQR outlier index {if_score:.2f}"
    )
    return (
        f"{node.name} ({node.code}) reported {node.primary_metric.replace('_', ' ')} "
        f"of {observed:.1f}% — {delta:.1f} pts ({pct_diff:.0f}%) {direction} its expected "
        f"baseline of {expected:.1f}% (Z-score: {z_score:+.2f}, {model_note}). "
        f"This is a statistical detection on simulated telemetry, not a confirmed real-world fault."
    )


def run_anomaly_detection(
    db: Session,
    contamination: float = 0.1,
    z_threshold: float = 2.2,
) -> Dict:
    """Analyze recent readings across all nodes and persist detected anomalies."""
    nodes = db.query(InfrastructureNode).all()
    now = datetime.now(timezone.utc)
    new_anomalies: List[Anomaly] = []

    # Avoid duplicating identical recent detections for same node & reading timestamp window
    existing_keys = {
        (a.node_id, round(a.observed_value, 1), a.metric_name)
        for a in db.query(Anomaly).filter(Anomaly.status == "DETECTED").all()
    }

    for node in nodes:
        readings = (
            db.query(SensorReading)
            .filter(SensorReading.node_id == node.id)
            .order_by(SensorReading.recorded_at.desc())
            .limit(48)
            .all()
        )
        if len(readings) < 8:
            continue

        values = np.array([r.value for r in reversed(readings)], dtype=float)
        baselines = np.array([r.baseline_value for r in reversed(readings)], dtype=float)
        residuals = values - baselines
        mean_val = float(np.mean(residuals))
        std_val = float(np.std(residuals)) or 1.0
        q1, q3 = np.percentile(residuals, [25, 75])
        iqr = max(float(q3 - q1), 1.0)

        # Multivariate feature matrix: [value, residual, rolling_diff, health]
        diffs = np.diff(values, prepend=values[0])
        healths = np.array([r.health_snapshot for r in reversed(readings)], dtype=float)
        features = np.column_stack([values, residuals, diffs, healths])

        if HAS_SKLEARN and len(values) >= 12:
            model = IsolationForest(
                n_estimators=80,
                contamination=min(max(contamination, 0.02), 0.3),
                random_state=42,
            )
            preds = model.fit_predict(features)
            raw_scores = -model.decision_function(features)  # higher = more anomalous
            used_iforest = True
        else:
            preds = np.where(np.abs(residuals - np.median(residuals)) > 1.8 * iqr, -1, 1)
            raw_scores = np.abs(residuals - np.median(residuals)) / iqr
            used_iforest = False

        # Evaluate most recent 10 readings for actionable detections
        recent_slice = list(reversed(readings))[-10:]
        start_idx = len(readings) - len(recent_slice)

        for offset, reading in enumerate(recent_slice):
            idx = start_idx + offset
            z_score = float((residuals[idx] - mean_val) / std_val)
            if_score = float(raw_scores[idx])
            flagged = (abs(z_score) >= z_threshold) or (preds[idx] == -1 and abs(z_score) >= z_threshold * 0.72) or reading.is_anomaly

            if not flagged:
                continue

            dedup_key = (node.id, round(reading.value, 1), reading.metric_name)
            if dedup_key in existing_keys:
                continue
            existing_keys.add(dedup_key)

            severity = _severity_from_scores(abs(z_score), if_score)
            reading.is_anomaly = True

            anomaly = Anomaly(
                node_id=node.id,
                metric_name=reading.metric_name,
                observed_value=round(float(reading.value), 2),
                expected_value=round(float(reading.baseline_value), 2),
                z_score=round(z_score, 2),
                iforest_score=round(if_score, 3),
                severity=severity,
                status="DETECTED",
                explanation=_explain_anomaly(
                    node, reading.value, reading.baseline_value, z_score, if_score, used_iforest
                ),
                detected_at=reading.recorded_at or now,
            )
            db.add(anomaly)
            new_anomalies.append(anomaly)

    db.commit()
    total_detected = db.query(Anomaly).filter(Anomaly.status == "DETECTED").count()
    return {
        "new_anomalies_found": len(new_anomalies),
        "total_active_anomalies": total_detected,
        "engine": "IsolationForest + Rolling Z-Score" if HAS_SKLEARN else "Robust IQR + Rolling Z-Score",
        "analyzed_nodes": len(nodes),
        "timestamp": now.isoformat(),
    }
