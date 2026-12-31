"""Constrained cross-sector resource optimization engine."""
from __future__ import annotations

from typing import Dict, List

import numpy as np
from sqlalchemy.orm import Session

from app.models.entities import InfrastructureNode

try:
    from scipy.optimize import linprog

    HAS_SCIPY = True
except Exception:
    HAS_SCIPY = False


SECTOR_LABELS = {
    "power": "Electricity & Power",
    "water": "Water Supply",
    "healthcare": "Healthcare",
    "transport": "Transportation",
    "emergency": "Emergency Services",
}

DEFAULT_PRIORITY_WEIGHT = {
    "healthcare": 1.65,
    "emergency": 1.55,
    "water": 1.35,
    "power": 1.25,
    "transport": 1.00,
}


def run_resource_optimization(
    db: Session,
    demand_surge_pct: float = 18.0,
    reserve_floor_pct: float = 12.0,
    priority_sectors: List[str] | None = None,
) -> Dict:
    """Compare baseline allocation vs priority-constrained optimized allocation across all 5 sectors."""
    nodes = db.query(InfrastructureNode).all()
    sectors_order = ["power", "water", "healthcare", "transport", "emergency"]

    if priority_sectors:
        weights = {}
        for idx, sec in enumerate(priority_sectors):
            weights[sec] = round(1.8 - idx * 0.16, 2)
        for sec in sectors_order:
            weights.setdefault(sec, 1.0)
    else:
        weights = dict(DEFAULT_PRIORITY_WEIGHT)

    # Aggregate normalized capacity / demand / baseline allocation per sector
    sector_stats: Dict[str, Dict] = {}
    for sec in sectors_order:
        snodes = [n for n in nodes if n.sector == sec]
        avg_load = float(np.mean([n.load_pct for n in snodes])) if snodes else 60.0
        avg_health = float(np.mean([n.health_score for n in snodes])) if snodes else 90.0
        avg_backup = float(np.mean([n.backup_capacity_pct for n in snodes])) if snodes else 35.0
        # Normalized resource units (0..100 index) so cross-sector allocation is transparent
        demand_idx = round(min(115.0, avg_load * (1.0 + demand_surge_pct / 100.0)), 1)
        available_idx = round(max(45.0, avg_health * 0.88 + avg_backup * 0.24), 1)
        baseline_alloc = round(min(available_idx, avg_load), 1)
        sector_stats[sec] = {
            "sector": sec,
            "label": SECTOR_LABELS[sec],
            "node_count": len(snodes),
            "priority_weight": weights[sec],
            "demand": demand_idx,
            "available": available_idx,
            "baseline_alloc": baseline_alloc,
            "reserve_min": round(demand_idx * (reserve_floor_pct / 100.0) + 15.0, 1),
        }

    # Global pool of redistributable reserve capacity index
    total_available = sum(s["available"] for s in sector_stats.values())
    usable_budget = total_available * (1.0 - max(0.0, reserve_floor_pct) / 200.0)

    n = len(sectors_order)
    demands = np.array([sector_stats[s]["demand"] for s in sectors_order], dtype=float)
    avails = np.array([sector_stats[s]["available"] for s in sectors_order], dtype=float)
    w_vec = np.array([sector_stats[s]["priority_weight"] for s in sectors_order], dtype=float)

    # Optimize allocation x_i to maximize weighted demand coverage within per-sector ceiling & global pool
    if HAS_SCIPY:
        # Maximize sum(w_i * x_i)  => minimize sum(-w_i * x_i)
        c = -w_vec
        A_ub = np.ones((1, n))
        b_ub = np.array([usable_budget])
        bounds = [
            (min(demands[i] * 0.65, avails[i] * 0.6), min(demands[i], avails[i] * 1.12))
            for i in range(n)
        ]
        res = linprog(c, A_ub=A_ub, b_ub=b_ub, bounds=bounds, method="highs")
        if res.success and res.x is not None:
            opt_alloc = res.x
            solver_name = "SciPy HiGHS Linear Program"
        else:
            opt_alloc = np.minimum(demands, avails * (usable_budget / max(total_available, 1.0)))
            solver_name = "Priority Proportional Fallback"
    else:
        # Clean greedy priority-ordered allocation
        opt_alloc = np.array([min(demands[i] * 0.65, avails[i] * 0.6) for i in range(n)])
        remaining = max(0.0, usable_budget - float(np.sum(opt_alloc)))
        for idx in np.argsort(-w_vec):
            cap = min(demands[idx], avails[idx] * 1.12)
            add = min(remaining, max(0.0, cap - opt_alloc[idx]))
            opt_alloc[idx] += add
            remaining -= add
        solver_name = "Priority Greedy Solver"

    comparison: List[Dict] = []
    total_base_shortage = 0.0
    total_opt_shortage = 0.0

    for i, sec in enumerate(sectors_order):
        s = sector_stats[sec]
        opt_val = round(float(opt_alloc[i]), 1)
        base_short = round(max(0.0, s["demand"] - s["baseline_alloc"]), 1)
        opt_short = round(max(0.0, s["demand"] - opt_val), 1)
        total_base_shortage += base_short
        total_opt_shortage += opt_short
        base_cov = round(min(100.0, (s["baseline_alloc"] / max(s["demand"], 1.0)) * 100.0), 1)
        opt_cov = round(min(100.0, (opt_val / max(s["demand"], 1.0)) * 100.0), 1)
        comparison.append(
            {
                "sector": sec,
                "label": s["label"],
                "priority_weight": s["priority_weight"],
                "demand_index": s["demand"],
                "available_index": s["available"],
                "baseline_allocation": s["baseline_alloc"],
                "optimized_allocation": opt_val,
                "baseline_shortage": base_short,
                "optimized_shortage": opt_short,
                "baseline_coverage_pct": base_cov,
                "optimized_coverage_pct": opt_cov,
                "gain_pct": round(opt_cov - base_cov, 1),
                "utilization_pct": round(min(100.0, (opt_val / max(s["available"], 1.0)) * 100.0), 1),
            }
        )

    shortage_reduction_pct = round(
        ((total_base_shortage - total_opt_shortage) / max(total_base_shortage, 0.1)) * 100.0,
        1,
    ) if total_base_shortage > 0 else 0.0

    return {
        "solver": solver_name,
        "demand_surge_pct": demand_surge_pct,
        "reserve_floor_pct": reserve_floor_pct,
        "total_baseline_shortage": round(total_base_shortage, 1),
        "total_optimized_shortage": round(total_opt_shortage, 1),
        "shortage_reduction_pct": max(0.0, shortage_reduction_pct),
        "sectors": comparison,
        "assumptions": (
            "Normalized cross-sector resource index (0–100 scale) derived from simulated node health, "
            "utilization, and backup reserves. Cross-sector pooling models flexible emergency support "
            "(mobile generators, tankers, triage diversion, dispatch). Results are decision-support estimates."
        ),
    }
