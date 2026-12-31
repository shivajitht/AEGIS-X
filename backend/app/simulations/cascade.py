"""Graph-based cascading failure propagation engine with backup capacity & recovery."""
from __future__ import annotations

import json
from collections import defaultdict
from datetime import datetime, timezone
from typing import Dict, List

from sqlalchemy.orm import Session

from app.models.entities import DependencyEdge, InfrastructureNode, SimulationRun


def _state_from_health(health: float, recovering: bool = False) -> str:
    if health < 55.0:
        return "CRITICAL"
    if health < 80.0:
        return "RECOVERY" if recovering else "WARNING"
    return "RECOVERY" if recovering else "NORMAL"


def run_cascade_simulation(
    db: Session,
    name: str,
    initial_node_id: int,
    severity: float = 0.85,
    recovery_enabled: bool = True,
    max_steps: int = 8,
    created_by: str = "operator",
) -> SimulationRun:
    """Execute a weighted directed graph cascade simulation and persist the run."""
    nodes = db.query(InfrastructureNode).all()
    edges = db.query(DependencyEdge).all()
    node_map: Dict[int, InfrastructureNode] = {n.id: n for n in nodes}

    if initial_node_id not in node_map:
        raise ValueError(f"Initial node {initial_node_id} not found.")

    outgoing: Dict[int, List[DependencyEdge]] = defaultdict(list)
    for edge in edges:
        outgoing[edge.source_id].append(edge)

    # Working health / impact state per node
    health: Dict[int, float] = {n.id: n.health_score for n in nodes}
    impact: Dict[int, float] = {n.id: 0.0 for n in nodes}
    backup_used: Dict[int, bool] = {n.id: False for n in nodes}
    recovering: Dict[int, bool] = {n.id: False for n in nodes}
    status_map: Dict[int, str] = {n.id: n.status for n in nodes}

    # Queue of scheduled stress arrivals: step -> list of (target_id, source_id, stress, rel_type)
    scheduled: Dict[int, List[tuple]] = defaultdict(list)

    initial_node = node_map[initial_node_id]
    initial_drop = severity * 68.0
    health[initial_node_id] = max(5.0, health[initial_node_id] - initial_drop)
    impact[initial_node_id] = round(severity, 3)
    status_map[initial_node_id] = "CRITICAL" if health[initial_node_id] < 55.0 else "WARNING"

    for edge in outgoing.get(initial_node_id, []):
        arrive = min(max_steps, max(1, edge.latency_steps))
        scheduled[arrive].append((edge.target_id, initial_node_id, severity * edge.weight, edge.relationship_type))

    timeline: List[Dict] = [
        {
            "step": 0,
            "time_label": "T+0 min",
            "events": [
                {
                    "node_id": initial_node.id,
                    "node_code": initial_node.code,
                    "node_name": initial_node.name,
                    "sector": initial_node.sector,
                    "action": "INITIAL_FAILURE",
                    "status": status_map[initial_node.id],
                    "health_after": round(health[initial_node.id], 1),
                    "detail": f"Simulated initial disruption (severity {int(severity * 100)}%) at {initial_node.name}.",
                }
            ],
            "node_statuses": {node_map[nid].code: status_map[nid] for nid in node_map},
            "node_healths": {node_map[nid].code: round(health[nid], 1) for nid in node_map},
            "active_critical": sum(1 for s in status_map.values() if s == "CRITICAL"),
            "active_warning": sum(1 for s in status_map.values() if s == "WARNING"),
            "active_recovery": 0,
        }
    ]

    visited_edges: set = set()
    peak_risk = round(severity * 60.0, 1)

    for step in range(1, max_steps + 1):
        step_events: List[Dict] = []
        arrivals = scheduled.get(step, [])

        # Aggregate incoming stress per node this step
        incoming_stress: Dict[int, List[tuple]] = defaultdict(list)
        for tgt_id, src_id, stress, rel in arrivals:
            incoming_stress[tgt_id].append((src_id, stress, rel))

        for tgt_id, causes in incoming_stress.items():
            node = node_map[tgt_id]
            raw_stress = sum(c[1] for c in causes) * 0.62
            # Backup capacity mitigates first-hit stress
            mitigation = 0.0
            if not backup_used[tgt_id] and node.backup_capacity_pct > 0:
                mitigation = (node.backup_capacity_pct / 100.0) * 0.45
                backup_used[tgt_id] = True

            effective_stress = max(0.0, raw_stress * (1.0 - mitigation))
            if effective_stress < 0.14:
                continue

            drop = min(56.0, effective_stress * 52.0)
            prev_health = health[tgt_id]
            health[tgt_id] = max(6.0, health[tgt_id] - drop)
            impact[tgt_id] = round(min(1.0, impact[tgt_id] + effective_stress), 3)
            recovering[tgt_id] = False
            new_status = _state_from_health(health[tgt_id], recovering=False)
            status_map[tgt_id] = new_status

            primary_src = node_map[causes[0][0]]
            mit_note = " (partially buffered by backup capacity)" if mitigation > 0 else ""
            step_events.append(
                {
                    "node_id": node.id,
                    "node_code": node.code,
                    "node_name": node.name,
                    "sector": node.sector,
                    "action": "PROPAGATED_IMPACT",
                    "status": new_status,
                    "health_after": round(health[tgt_id], 1),
                    "source_code": primary_src.code,
                    "detail": (
                        f"{node.name} degraded {prev_health:.1f}% → {health[tgt_id]:.1f}% "
                        f"via {causes[0][2].replace('_', ' ')} from {primary_src.code}{mit_note}."
                    ),
                }
            )

            # Propagate further if node degraded significantly
            if health[tgt_id] < 78.0:
                for edge in outgoing.get(tgt_id, []):
                    key = (tgt_id, edge.target_id, step)
                    if key in visited_edges:
                        continue
                    visited_edges.add(key)
                    next_step = step + max(1, edge.latency_steps)
                    if next_step <= max_steps:
                        # Attenuation factor avoids runaway infinite loops
                        forwarded = effective_stress * edge.weight * 0.72
                        if forwarded >= 0.18:
                            scheduled[next_step].append((edge.target_id, tgt_id, forwarded, edge.relationship_type))

        # Apply automated recovery response starting at step 3 when enabled
        if recovery_enabled and step >= 3:
            for nid, node in node_map.items():
                if nid == initial_node_id and step < 5:
                    continue
                if status_map[nid] in ("CRITICAL", "WARNING", "RECOVERY") and impact[nid] > 0:
                    gain = 6.5 + (node.backup_capacity_pct / 100.0) * 6.0
                    prev = health[nid]
                    health[nid] = min(node.health_score, health[nid] + gain)
                    if health[nid] > prev + 0.5:
                        recovering[nid] = True
                        status_map[nid] = _state_from_health(health[nid], recovering=True)
                        if health[nid] >= min(node.health_score - 1.0, 88.0):
                            status_map[nid] = "NORMAL"
                            recovering[nid] = False
                        step_events.append(
                            {
                                "node_id": node.id,
                                "node_code": node.code,
                                "node_name": node.name,
                                "sector": node.sector,
                                "action": "RECOVERY_ACTION",
                                "status": status_map[nid],
                                "health_after": round(health[nid], 1),
                                "detail": f"Failover / dispatch crew raised {node.code} health from {prev:.1f}% → {health[nid]:.1f}%.",
                            }
                        )

        crit_cnt = sum(1 for s in status_map.values() if s == "CRITICAL")
        warn_cnt = sum(1 for s in status_map.values() if s == "WARNING")
        rec_cnt = sum(1 for s in status_map.values() if s == "RECOVERY")
        step_risk = min(99.0, crit_cnt * 13.5 + warn_cnt * 6.5 + severity * 18.0)
        peak_risk = max(peak_risk, round(step_risk, 1))

        timeline.append(
            {
                "step": step,
                "time_label": f"T+{step * 15} min",
                "events": step_events,
                "node_statuses": {node_map[nid].code: status_map[nid] for nid in node_map},
                "node_healths": {node_map[nid].code: round(health[nid], 1) for nid in node_map},
                "active_critical": crit_cnt,
                "active_warning": warn_cnt,
                "active_recovery": rec_cnt,
            }
        )

    # Summarize final affected nodes & sector impacts
    affected_ids = [nid for nid, imp in impact.items() if imp > 0.01]
    critical_affected = sum(1 for step_d in timeline for _k, v in step_d["node_statuses"].items() if v == "CRITICAL")
    # Distinct nodes that ever hit CRITICAL
    ever_critical = {
        code
        for step_d in timeline
        for code, st in step_d["node_statuses"].items()
        if st == "CRITICAL"
    }

    node_states = {}
    sector_rollup: Dict[str, Dict[str, float]] = {}
    for nid, node in node_map.items():
        min_h = min(step_d["node_healths"][node.code] for step_d in timeline)
        node_states[node.code] = {
            "id": node.id,
            "name": node.name,
            "sector": node.sector,
            "initial_health": node.health_score,
            "min_health": round(min_h, 1),
            "final_health": round(health[nid], 1),
            "final_status": status_map[nid],
            "impact_score": impact[nid],
            "backup_triggered": backup_used[nid],
        }
        sec = sector_rollup.setdefault(
            node.sector, {"nodes": 0, "affected": 0, "avg_drop": 0.0, "total_drop": 0.0}
        )
        sec["nodes"] += 1
        drop_val = max(0.0, node.health_score - min_h)
        if drop_val > 1.0:
            sec["affected"] += 1
            sec["total_drop"] += drop_val

    for sec_data in sector_rollup.values():
        sec_data["avg_drop"] = round(sec_data["total_drop"] / max(1, sec_data["nodes"]), 1)
        sec_data.pop("total_drop", None)

    summary = (
        f"Simulated {int(severity * 100)}% disruption at {initial_node.name} ({initial_node.code}) "
        f"propagated across {len(affected_ids)} of {len(nodes)} nodes "
        f"({len(ever_critical)} reached CRITICAL state). "
        f"Peak system risk score reached {peak_risk:.1f}/100."
    )

    run = SimulationRun(
        name=name,
        initial_node_id=initial_node_id,
        severity=severity,
        recovery_enabled=recovery_enabled,
        total_affected=len(affected_ids),
        critical_affected=len(ever_critical),
        peak_risk_score=peak_risk,
        duration_steps=max_steps,
        timeline_json=json.dumps(timeline),
        node_states_json=json.dumps(node_states),
        sector_impact_json=json.dumps(sector_rollup),
        summary=summary,
        created_by=created_by,
        created_at=datetime.now(timezone.utc),
    )
    db.add(run)
    db.commit()
    db.refresh(run)
    return run
