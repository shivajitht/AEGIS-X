"""Synthetic city infrastructure topology, historical readings, and demo seed data."""
from __future__ import annotations

import json
import math
import random
from datetime import datetime, timedelta, timezone
from typing import Dict, List, Tuple

from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import hash_password
from app.models.entities import (
    AppSetting,
    DependencyEdge,
    Incident,
    IncidentNote,
    InfrastructureNode,
    User,
)


# 22 carefully positioned nodes forming an authentic 3D metro topology across 5 sectors
SEED_NODES: List[Dict] = [
    # POWER (Electric Blue / Amber)
    {
        "code": "PWR-01",
        "name": "Helios Main Power Plant",
        "sector": "power",
        "subtype": "Generation Station",
        "health_score": 94.0,
        "load_pct": 74.0,
        "capacity": 850.0,
        "unit": "MW",
        "backup_capacity_pct": 45.0,
        "primary_metric": "grid_output",
        "x": -11.0, "y": 1.2, "z": -6.0,
        "district": "North Energy Corridor",
        "description": "Primary combined-cycle & solar hybrid generation plant supplying the metropolitan ring.",
    },
    {
        "code": "PWR-02",
        "name": "Grid Hub Alpha Substation",
        "sector": "power",
        "subtype": "Transmission Substation",
        "health_score": 81.5,
        "load_pct": 86.0,
        "capacity": 520.0,
        "unit": "MW",
        "backup_capacity_pct": 30.0,
        "primary_metric": "bus_load",
        "x": -4.5, "y": 0.9, "z": -4.5,
        "district": "Central Core",
        "description": "High-voltage distribution hub feeding hospitals, downtown transit, and water pumping.",
    },
    {
        "code": "PWR-03",
        "name": "Harbor Microgrid Storage",
        "sector": "power",
        "subtype": "Battery Array",
        "health_score": 96.0,
        "load_pct": 42.0,
        "capacity": 240.0,
        "unit": "MWh",
        "backup_capacity_pct": 80.0,
        "primary_metric": "storage_discharge",
        "x": 5.5, "y": 0.6, "z": -7.5,
        "district": "East Harbor",
        "description": "Utility-scale lithium-iron storage array buffering peak demand and east sector failover.",
    },
    {
        "code": "PWR-04",
        "name": "Westgate Distribution Node",
        "sector": "power",
        "subtype": "Substation",
        "health_score": 88.0,
        "load_pct": 68.0,
        "capacity": 380.0,
        "unit": "MW",
        "backup_capacity_pct": 25.0,
        "primary_metric": "bus_load",
        "x": -10.5, "y": 0.8, "z": 5.0,
        "district": "Westside",
        "description": "Regional step-down substation serving Westside water treatment and commuter rail.",
    },
    {
        "code": "PWR-05",
        "name": "SouthRing Relay Station",
        "sector": "power",
        "subtype": "Relay Substation",
        "health_score": 76.0,
        "load_pct": 89.0,
        "capacity": 310.0,
        "unit": "MW",
        "backup_capacity_pct": 20.0,
        "primary_metric": "transformer_temp",
        "x": 3.5, "y": 0.8, "z": 6.5,
        "district": "South Industrial",
        "description": "Southern ring tie-line relay operating near peak thermal threshold during demand surges.",
    },

    # WATER (Cyan / Teal)
    {
        "code": "WTR-01",
        "name": "Cascade Water Treatment",
        "sector": "water",
        "subtype": "Treatment Plant",
        "health_score": 92.5,
        "load_pct": 66.0,
        "capacity": 420.0,
        "unit": "ML/d",
        "backup_capacity_pct": 40.0,
        "primary_metric": "flow_pressure",
        "x": -12.0, "y": 1.0, "z": 0.0,
        "district": "River Basin West",
        "description": "Primary municipal purification facility supplying potable water across all city districts.",
    },
    {
        "code": "WTR-02",
        "name": "North Ridge Reservoir",
        "sector": "water",
        "subtype": "Elevated Reservoir",
        "health_score": 95.0,
        "load_pct": 54.0,
        "capacity": 280.0,
        "unit": "ML",
        "backup_capacity_pct": 70.0,
        "primary_metric": "reserve_level",
        "x": -1.5, "y": 1.5, "z": -9.0,
        "district": "North Heights",
        "description": "Gravity-fed strategic reserve reservoir maintaining emergency pressure for healthcare zones.",
    },
    {
        "code": "WTR-03",
        "name": "Central Booster Station",
        "sector": "water",
        "subtype": "Pumping Station",
        "health_score": 84.0,
        "load_pct": 77.0,
        "capacity": 210.0,
        "unit": "ML/d",
        "backup_capacity_pct": 28.0,
        "primary_metric": "flow_pressure",
        "x": -2.0, "y": 0.6, "z": 1.5,
        "district": "Central Core",
        "description": "High-pressure booster pumps serving hospitals, fire hydrants, and downtown towers.",
    },
    {
        "code": "WTR-04",
        "name": "Eastside Reclamation Hub",
        "sector": "water",
        "subtype": "Distribution Hub",
        "health_score": 90.0,
        "load_pct": 61.0,
        "capacity": 190.0,
        "unit": "ML/d",
        "backup_capacity_pct": 35.0,
        "primary_metric": "flow_pressure",
        "x": 9.5, "y": 0.7, "z": -2.0,
        "district": "East Harbor",
        "description": "Secondary treatment and industrial cooling distribution loop for eastern facilities.",
    },

    # HEALTHCARE (Emerald / Mint)
    {
        "code": "HLT-01",
        "name": "Aegis Central Trauma Hospital",
        "sector": "healthcare",
        "subtype": "Level-1 Trauma Center",
        "health_score": 93.0,
        "load_pct": 79.0,
        "capacity": 650.0,
        "unit": "beds",
        "backup_capacity_pct": 55.0,
        "primary_metric": "icu_utilization",
        "x": 1.5, "y": 1.6, "z": -2.0,
        "district": "Civic Medical Quarter",
        "description": "Flagship trauma & ICU facility requiring uninterrupted electricity, clean water, and ambulance corridors.",
    },
    {
        "code": "HLT-02",
        "name": "Metro General Hospital",
        "sector": "healthcare",
        "subtype": "General Hospital",
        "health_score": 89.0,
        "load_pct": 71.0,
        "capacity": 480.0,
        "unit": "beds",
        "backup_capacity_pct": 48.0,
        "primary_metric": "bed_occupancy",
        "x": -6.0, "y": 1.3, "z": 3.5,
        "district": "Westside",
        "description": "Regional hospital handling surgical care, dialysis units, and west-corridor emergency intake.",
    },
    {
        "code": "HLT-03",
        "name": "Harborview Medical Institute",
        "sector": "healthcare",
        "subtype": "Specialty Clinic",
        "health_score": 94.5,
        "load_pct": 58.0,
        "capacity": 240.0,
        "unit": "beds",
        "backup_capacity_pct": 42.0,
        "primary_metric": "bed_occupancy",
        "x": 8.0, "y": 1.1, "z": 3.0,
        "district": "East Harbor",
        "description": "Specialty respiratory and cold-chain vaccine storage clinic serving eastern districts.",
    },
    {
        "code": "HLT-04",
        "name": "Northside Rapid Clinic",
        "sector": "healthcare",
        "subtype": "Urgent Care Hub",
        "health_score": 86.0,
        "load_pct": 64.0,
        "capacity": 140.0,
        "unit": "beds",
        "backup_capacity_pct": 38.0,
        "primary_metric": "triage_load",
        "x": 2.5, "y": 0.9, "z": -7.0,
        "district": "North Heights",
        "description": "Triage and urgent care station absorbing overflow from Central Trauma during peaks.",
    },

    # TRANSPORT (Violet / Indigo)
    {
        "code": "TRN-01",
        "name": "Nexus Grand Metro Hub",
        "sector": "transport",
        "subtype": "Rail Interchange",
        "health_score": 85.0,
        "load_pct": 82.0,
        "capacity": 12000.0,
        "unit": "pax/h",
        "backup_capacity_pct": 22.0,
        "primary_metric": "traffic_index",
        "x": -0.5, "y": 0.7, "z": -0.5,
        "district": "Central Core",
        "description": "Major subterranean transit interchange connecting four metro lines and emergency evac lanes.",
    },
    {
        "code": "TRN-02",
        "name": "Arterial Skyway Bridge",
        "sector": "transport",
        "subtype": "Highway Corridor",
        "health_score": 78.5,
        "load_pct": 84.0,
        "capacity": 6800.0,
        "unit": "veh/h",
        "backup_capacity_pct": 15.0,
        "primary_metric": "congestion_pct",
        "x": 5.5, "y": 1.1, "z": 1.0,
        "district": "River Crossing East",
        "description": "Primary ambulance & logistics bridge linking East Harbor clinics to the Central Trauma center.",
    },
    {
        "code": "TRN-03",
        "name": "West Corridor Express",
        "sector": "transport",
        "subtype": "Transit Arterial",
        "health_score": 91.0,
        "load_pct": 63.0,
        "capacity": 5200.0,
        "unit": "veh/h",
        "backup_capacity_pct": 30.0,
        "primary_metric": "congestion_pct",
        "x": -7.5, "y": 0.5, "z": -1.0,
        "district": "Westside",
        "description": "Signalized expressway carrying emergency vehicles and utility repair crews from Westgate.",
    },
    {
        "code": "TRN-04",
        "name": "South Freight & Fuel Depot",
        "sector": "transport",
        "subtype": "Logistics Terminal",
        "health_score": 87.5,
        "load_pct": 69.0,
        "capacity": 950.0,
        "unit": "t/d",
        "backup_capacity_pct": 35.0,
        "primary_metric": "throughput_pct",
        "x": -1.8, "y": 0.6, "z": 8.6,
        "district": "South Industrial",
        "description": "Strategic fuel, backup generator diesel, and medical supply distribution terminal.",
    },
    {
        "code": "TRN-05",
        "name": "Harbor Automated Port",
        "sector": "transport",
        "subtype": "Cargo Terminal",
        "health_score": 92.0,
        "load_pct": 57.0,
        "capacity": 1400.0,
        "unit": "t/d",
        "backup_capacity_pct": 40.0,
        "primary_metric": "throughput_pct",
        "x": 11.5, "y": 0.5, "z": -6.0,
        "district": "East Harbor",
        "description": "Automated dock supplying water-treatment chemicals and grid replacement transformers.",
    },

    # EMERGENCY SERVICES (Rose / Red-Orange)
    {
        "code": "EMG-01",
        "name": "City Crisis Command HQ",
        "sector": "emergency",
        "subtype": "Dispatch Center",
        "health_score": 97.0,
        "load_pct": 48.0,
        "capacity": 120.0,
        "unit": "units",
        "backup_capacity_pct": 75.0,
        "primary_metric": "dispatch_load",
        "x": 3.0, "y": 1.4, "z": -4.5,
        "district": "Civic Medical Quarter",
        "description": "Integrated 911/dispatch coordination hub directing ambulance, fire, and utility recovery units.",
    },
    {
        "code": "EMG-02",
        "name": "Fire & Rescue Station 1",
        "sector": "emergency",
        "subtype": "Fire Station",
        "health_score": 94.0,
        "load_pct": 52.0,
        "capacity": 36.0,
        "unit": "crews",
        "backup_capacity_pct": 50.0,
        "primary_metric": "response_readiness",
        "x": -6.5, "y": 0.8, "z": 9.2,
        "district": "South Industrial",
        "description": "Heavy hazmat & high-rise rescue brigade protecting substations and industrial corridors.",
    },
    {
        "code": "EMG-03",
        "name": "Metro Ambulance Depot",
        "sector": "emergency",
        "subtype": "EMS Depot",
        "health_score": 89.5,
        "load_pct": 67.0,
        "capacity": 64.0,
        "unit": "ambulances",
        "backup_capacity_pct": 38.0,
        "primary_metric": "dispatch_load",
        "x": 1.5, "y": 0.7, "z": 3.5,
        "district": "Central Core",
        "description": "Rapid-response ambulance fleet tightly coupled to road congestion and hospital intake capacity.",
    },
    {
        "code": "EMG-04",
        "name": "Eastside Response Outpost",
        "sector": "emergency",
        "subtype": "Joint Response Hub",
        "health_score": 91.5,
        "load_pct": 55.0,
        "capacity": 28.0,
        "unit": "crews",
        "backup_capacity_pct": 45.0,
        "primary_metric": "response_readiness",
        "x": 10.5, "y": 0.8, "z": 6.0,
        "district": "East Harbor",
        "description": "Combined fire, EMS, and marine rescue outpost safeguarding the harbor district.",
    },
]

# Directed weighted dependency graph: (source_code, target_code, weight, rel_type, latency_steps, criticality, desc)
SEED_EDGES: List[Tuple[str, str, float, str, int, str, str]] = [
    # Power backbone
    ("PWR-01", "PWR-02", 0.92, "power_feed", 1, "CRITICAL", "Primary 230kV feed to Central Substation"),
    ("PWR-01", "PWR-04", 0.82, "power_feed", 1, "HIGH", "Westside transmission line"),
    ("PWR-01", "PWR-03", 0.70, "charges", 1, "MEDIUM", "Battery reserve charging bus"),
    ("PWR-02", "PWR-05", 0.78, "power_feed", 1, "HIGH", "Southern ring tie-line"),
    ("PWR-03", "PWR-02", 0.55, "backup_feed", 1, "HIGH", "Peak-shaving & failover support"),
    ("PWR-03", "WTR-04", 0.65, "power_feed", 1, "HIGH", "Powers Eastside reclamation pumps"),
    ("PWR-03", "TRN-05", 0.68, "power_feed", 1, "MEDIUM", "Harbor automated crane power"),

    # Power -> Water
    ("PWR-04", "WTR-01", 0.88, "power_feed", 1, "CRITICAL", "Drives Cascade water purification & pumps"),
    ("PWR-02", "WTR-03", 0.86, "power_feed", 1, "CRITICAL", "Powers central high-pressure boosters"),
    ("PWR-05", "WTR-03", 0.45, "backup_feed", 2, "MEDIUM", "Secondary pump power circuit"),

    # Power -> Healthcare
    ("PWR-02", "HLT-01", 0.90, "power_feed", 1, "CRITICAL", "Primary grid feed to Central Trauma Hospital"),
    ("PWR-04", "HLT-02", 0.82, "power_feed", 1, "CRITICAL", "Primary feed to Metro General Hospital"),
    ("PWR-03", "HLT-03", 0.72, "power_feed", 1, "HIGH", "Harborview clinic & cold-chain power"),
    ("PWR-02", "HLT-04", 0.68, "power_feed", 1, "HIGH", "Northside Rapid Clinic feed"),

    # Power -> Transport & Emergency
    ("PWR-02", "TRN-01", 0.84, "power_feed", 1, "CRITICAL", "Subway traction & signal power"),
    ("PWR-04", "TRN-03", 0.62, "power_feed", 1, "MEDIUM", "Traffic signal corridor power"),
    ("PWR-05", "TRN-04", 0.74, "power_feed", 1, "HIGH", "Fuel pumps & rail depot power"),
    ("PWR-02", "EMG-01", 0.78, "power_feed", 1, "CRITICAL", "City Crisis Command primary feed"),
    ("PWR-05", "EMG-02", 0.60, "power_feed", 1, "MEDIUM", "Fire & Rescue Station 1 power"),
    ("PWR-03", "EMG-04", 0.58, "power_feed", 1, "MEDIUM", "Eastside Outpost power"),

    # Water dependencies
    ("WTR-01", "WTR-02", 0.80, "water_supply", 1, "HIGH", "Fills North Ridge elevated reserve"),
    ("WTR-01", "WTR-03", 0.88, "water_supply", 1, "CRITICAL", "Primary main into central booster"),
    ("WTR-01", "HLT-02", 0.76, "water_supply", 1, "HIGH", "Dialysis & clinical water to Metro General"),
    ("WTR-02", "HLT-01", 0.72, "water_supply", 1, "HIGH", "Gravity reserve to Central Trauma"),
    ("WTR-02", "HLT-04", 0.64, "water_supply", 1, "MEDIUM", "Northside clinic water supply"),
    ("WTR-03", "HLT-01", 0.82, "water_supply", 1, "CRITICAL", "Pressurized clinical supply to Trauma Hospital"),
    ("WTR-03", "EMG-02", 0.74, "hydrant_pressure", 1, "HIGH", "High-pressure fire suppression supply"),
    ("WTR-04", "HLT-03", 0.70, "water_supply", 1, "HIGH", "Harborview utility & sanitation supply"),
    ("WTR-04", "EMG-04", 0.62, "hydrant_pressure", 1, "MEDIUM", "Eastside fire hydrant loop"),

    # Healthcare <-> Emergency
    ("HLT-01", "EMG-03", 0.76, "capacity_pressure", 1, "HIGH", "Trauma intake delays increase EMS turnaround"),
    ("HLT-02", "EMG-03", 0.60, "capacity_pressure", 2, "MEDIUM", "Overflow diverts ambulances to Central"),
    ("HLT-01", "HLT-04", 0.52, "overflow_routing", 2, "MEDIUM", "Diverts urgent cases to Northside"),
    ("EMG-01", "EMG-03", 0.82, "dispatch_coord", 1, "CRITICAL", "Live ambulance routing & telemetry"),
    ("EMG-01", "EMG-02", 0.78, "dispatch_coord", 1, "HIGH", "Fire brigade dispatch coordination"),
    ("EMG-01", "EMG-04", 0.74, "dispatch_coord", 1, "HIGH", "Eastside incident command link"),

    # Transport -> Healthcare / Emergency / Power
    ("TRN-01", "EMG-03", 0.58, "corridor_access", 1, "MEDIUM", "Evacuation & central congestion coupling"),
    ("TRN-02", "HLT-01", 0.70, "access_corridor", 1, "HIGH", "East-to-Central ambulance access bridge"),
    ("TRN-02", "EMG-04", 0.62, "access_corridor", 1, "HIGH", "Mutual-aid bridge access"),
    ("TRN-03", "HLT-02", 0.64, "access_corridor", 1, "MEDIUM", "Ambulance access to Metro General"),
    ("TRN-04", "PWR-01", 0.52, "fuel_supply", 2, "HIGH", "Backup fuel supply for generation units"),
    ("TRN-04", "EMG-02", 0.55, "fuel_supply", 2, "MEDIUM", "Fleet diesel logistics"),
    ("TRN-05", "PWR-03", 0.45, "parts_supply", 2, "LOW", "Grid hardware spares & equipment"),
]


def _seed_historical_readings(db: Session, nodes: List[InfrastructureNode]) -> None:
    """Populate 48 hourly historical synthetic sensor readings per node with realistic anomalies."""
    from app.models.entities import SensorReading

    rng = random.Random(42)
    now = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
    rows: List[SensorReading] = []

    spike_targets = {
        "PWR-02": {4, 5},      # Recent substation load spikes
        "PWR-05": {2, 3, 6},   # Thermal stress spikes
        "WTR-03": {7},         # Pressure drop anomaly
        "TRN-02": {3, 4},      # Heavy bridge congestion
        "HLT-01": {1},         # Recent ICU surge
    }

    for node in nodes:
        base_load = node.load_pct
        for hours_ago in range(47, -1, -1):
            ts = now - timedelta(hours=hours_ago)
            hour_of_day = ts.hour
            # Smooth diurnal wave peaking mid-day / early evening
            diurnal = math.sin((hour_of_day - 6) * math.pi / 12.0) * 11.0
            noise = rng.gauss(0, 3.1)
            baseline = max(18.0, min(95.0, base_load + diurnal))
            value = baseline + noise
            is_anom = False

            if hours_ago in spike_targets.get(node.code, set()):
                if node.sector == "water":
                    value = max(12.0, baseline - rng.uniform(22.0, 31.0))
                else:
                    value = min(115.0, baseline + rng.uniform(19.0, 29.0))
                is_anom = True

            value = round(max(5.0, value), 2)
            # Derive health snapshot cleanly from deviation + load stress
            stress = max(0.0, value - 78.0) * 0.9 + (16.0 if is_anom else 0.0)
            health_snap = round(max(32.0, min(99.5, node.health_score - stress * 0.35 + rng.gauss(0, 1.1))), 2)

            rows.append(
                SensorReading(
                    node_id=node.id,
                    metric_name=node.primary_metric,
                    value=value,
                    unit="%",
                    baseline_value=round(baseline, 2),
                    health_snapshot=health_snap,
                    is_anomaly=is_anom,
                    recorded_at=ts,
                )
            )
    db.bulk_save_objects(rows)
    db.commit()


def seed_database(db: Session) -> None:
    """Idempotently seed demo users, infrastructure graph, readings, incidents, and settings."""
    # 1. Demo accounts
    if not db.query(User).filter(User.email == settings.demo_admin_email).first():
        db.add(
            User(
                email=settings.demo_admin_email,
                full_name="Commander Elena Vance",
                password_hash=hash_password(settings.demo_admin_password),
                role="admin",
                is_active=True,
            )
        )
    if not db.query(User).filter(User.email == settings.demo_analyst_email).first():
        db.add(
            User(
                email=settings.demo_analyst_email,
                full_name="Dr. Marcus Chen",
                password_hash=hash_password(settings.demo_analyst_password),
                role="analyst",
                is_active=True,
            )
        )
    db.commit()

    # 2. Infrastructure nodes & edges
    existing_count = db.query(InfrastructureNode).count()
    if existing_count == 0:
        code_to_node: Dict[str, InfrastructureNode] = {}
        for nd in SEED_NODES:
            status = "NORMAL"
            if nd["health_score"] < 70:
                status = "CRITICAL"
            elif nd["health_score"] < 82 or nd["load_pct"] > 84:
                status = "WARNING"
            node = InfrastructureNode(**nd, status=status, metadata_json=json.dumps({"simulated": True}))
            db.add(node)
            code_to_node[nd["code"]] = node
        db.commit()

        for node in code_to_node.values():
            db.refresh(node)

        for src, tgt, weight, rel, lat, crit, desc in SEED_EDGES:
            db.add(
                DependencyEdge(
                    source_id=code_to_node[src].id,
                    target_id=code_to_node[tgt].id,
                    weight=weight,
                    relationship_type=rel,
                    latency_steps=lat,
                    criticality=crit,
                    description=desc,
                )
            )
        db.commit()

        _seed_historical_readings(db, list(code_to_node.values()))

        # 3. Initial seeded incidents
        inc1 = Incident(
            code="INC-2026-001",
            title="Elevated Transformer Thermal Load — SouthRing Relay",
            description="Synthetic telemetry indicates sustained load above 88% on PWR-05 during peak demand window.",
            sector="power",
            severity="HIGH",
            status="Investigating",
            node_id=code_to_node["PWR-05"].id,
            assigned_to="Grid Ops Team Alpha",
        )
        inc2 = Incident(
            code="INC-2026-002",
            title="Arterial Skyway Congestion Affecting EMS Route",
            description="Simulated rush-hour congestion index spiked on TRN-02, adding estimated 4.5 min delay to HLT-01 ambulance intake.",
            sector="transport",
            severity="MEDIUM",
            status="Active",
            node_id=code_to_node["TRN-02"].id,
            assigned_to="Traffic Coordination Unit",
        )
        inc3 = Incident(
            code="INC-2026-003",
            title="Scheduled Booster Pump Valve Calibration",
            description="Routine pressure transient observed at WTR-03 during simulated valve test. Pressure restored within nominal range.",
            sector="water",
            severity="LOW",
            status="Resolved",
            node_id=code_to_node["WTR-03"].id,
            assigned_to="Hydraulics Unit B",
            resolution_summary="Automated valve calibration completed; downstream hospital pressure remained nominal.",
        )
        db.add_all([inc1, inc2, inc3])
        db.commit()
        db.refresh(inc1)
        db.add(
            IncidentNote(
                incident_id=inc1.id,
                author_name="Commander Elena Vance",
                content="Activated load-shedding contingency model in AEGIS-X simulation sandbox to evaluate PWR-02 failover.",
            )
        )
        db.commit()

    # 4. Default settings
    default_settings = {
        "simulation": {
            "feed_enabled": True,
            "tick_interval_sec": 5,
            "auto_anomaly_threshold": 2.2,
            "data_mode": "SIMULATED",
        },
        "ui": {
            "particle_quality": "high",
            "reduced_motion": False,
            "theme_accent": "cyan",
        },
    }
    for k, v in default_settings.items():
        if not db.query(AppSetting).filter(AppSetting.key == k).first():
            db.add(AppSetting(key=k, value_json=json.dumps(v)))
    db.commit()

    # 5. Seed initial ML anomalies, predictions, and a reference simulation if empty
    from app.models.entities import Anomaly, Prediction, SimulationRun

    if db.query(Anomaly).count() == 0:
        from app.ml.anomaly import run_anomaly_detection
        run_anomaly_detection(db, contamination=0.1, z_threshold=2.2)

    if db.query(Prediction).count() == 0:
        from app.ml.predictor import run_predictions
        run_predictions(db, horizon_hours=24)

    if db.query(SimulationRun).count() == 0:
        pwr2 = db.query(InfrastructureNode).filter(InfrastructureNode.code == "PWR-02").first()
        if pwr2:
            from app.simulations.cascade import run_cascade_simulation
            run_cascade_simulation(
                db,
                name="Baseline: Grid Hub Alpha Outage",
                initial_node_id=pwr2.id,
                severity=0.85,
                recovery_enabled=True,
                max_steps=8,
                created_by="AEGIS-X Initial Seed",
            )
