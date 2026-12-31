"""Synthetic sensor telemetry generator with diurnal curves & optional spike injection."""
from __future__ import annotations

import math
import random
from datetime import datetime, timezone
from typing import Dict, List, Optional

from sqlalchemy.orm import Session

from app.models.entities import InfrastructureNode, SensorReading


def _compute_status(health_score: float, load_pct: float, prev_status: str) -> str:
    if health_score < 62.0:
        return "CRITICAL"
    if health_score < 80.0 or load_pct > 86.0:
        return "WARNING"
    if prev_status in ("CRITICAL", "WARNING") and health_score >= 80.0:
        return "RECOVERY"
    return "NORMAL"


def generate_sensor_tick(
    db: Session,
    inject_spike_node_id: Optional[int] = None,
    spike_magnitude: float = 1.6,
) -> Dict:
    """Append one realistic simulated sensor reading per node and refresh health/status."""
    now = datetime.now(timezone.utc)
    hour_float = now.hour + now.minute / 60.0
    diurnal = math.sin((hour_float - 6.0) * math.pi / 12.0) * 9.0

    nodes: List[InfrastructureNode] = db.query(InfrastructureNode).all()
    created = 0
    flagged_nodes: List[str] = []

    for node in nodes:
        baseline = max(18.0, min(92.0, 58.0 + diurnal + (node.id % 5) * 3.5))
        drift = random.gauss(0.0, 2.8)
        new_load = max(12.0, min(99.5, node.load_pct * 0.65 + baseline * 0.35 + drift))
        is_anomaly = False

        if inject_spike_node_id is not None and node.id == inject_spike_node_id:
            if node.sector == "water":
                new_load = max(8.0, new_load / spike_magnitude)
            else:
                new_load = min(118.0, max(92.0, new_load * spike_magnitude * 0.85))
            is_anomaly = True
            flagged_nodes.append(node.code)

        # Update node health smoothly in response to load stress
        if is_anomaly:
            new_health = max(38.0, node.health_score - random.uniform(14.0, 24.0))
        elif new_load > 86.0:
            new_health = max(52.0, node.health_score - random.uniform(1.2, 3.0))
        else:
            # Gentle mean-reversion toward nominal high health
            target_health = 94.0 - max(0.0, new_load - 70.0) * 0.35
            new_health = node.health_score + (target_health - node.health_score) * 0.25 + random.gauss(0, 0.5)
            new_health = max(40.0, min(99.0, new_health))

        node.load_pct = round(min(100.0, new_load), 2)
        node.health_score = round(new_health, 2)
        node.status = _compute_status(node.health_score, node.load_pct, node.status)
        node.updated_at = now

        reading = SensorReading(
            node_id=node.id,
            metric_name=node.primary_metric,
            value=round(new_load, 2),
            unit="%",
            baseline_value=round(baseline, 2),
            health_snapshot=node.health_score,
            is_anomaly=is_anomaly,
            recorded_at=now,
        )
        db.add(reading)
        created += 1

    db.commit()
    return {
        "readings_created": created,
        "timestamp": now.isoformat(),
        "injected_spike_nodes": flagged_nodes,
        "data_mode": "SIMULATED",
    }
