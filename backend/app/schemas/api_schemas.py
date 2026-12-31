"""Pydantic v2 request and response schemas for AEGIS-X API."""
from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


# ---------- Auth ----------
class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=4, max_length=128)


class RegisterRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=255)
    full_name: str = Field(..., min_length=2, max_length=160)
    password: str = Field(..., min_length=8, max_length=128)


class UserOut(BaseModel):
    id: int
    email: str
    full_name: str
    role: str
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class AuthTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ---------- Infrastructure ----------
class NodeOut(BaseModel):
    id: int
    code: str
    name: str
    sector: str
    subtype: str
    status: str
    health_score: float
    load_pct: float
    capacity: float
    unit: str
    backup_capacity_pct: float
    primary_metric: str
    x: float
    y: float
    z: float
    district: str
    description: str
    updated_at: datetime

    model_config = {"from_attributes": True}


class EdgeOut(BaseModel):
    id: int
    source_id: int
    target_id: int
    weight: float
    relationship_type: str
    latency_steps: int
    criticality: str
    description: str

    model_config = {"from_attributes": True}


class SensorReadingOut(BaseModel):
    id: int
    node_id: int
    metric_name: str
    value: float
    unit: str
    baseline_value: float
    health_snapshot: float
    is_anomaly: bool
    recorded_at: datetime

    model_config = {"from_attributes": True}


class FeedTickRequest(BaseModel):
    inject_spike_node_id: Optional[int] = None
    spike_magnitude: float = Field(default=1.6, ge=1.1, le=3.5)


# ---------- Anomaly ----------
class AnomalyOut(BaseModel):
    id: int
    node_id: int
    node_code: str = ""
    node_name: str = ""
    sector: str = ""
    metric_name: str
    observed_value: float
    expected_value: float
    z_score: float
    iforest_score: float
    severity: str
    status: str
    explanation: str
    detected_at: datetime


class AnomalyRunRequest(BaseModel):
    contamination: float = Field(default=0.1, ge=0.02, le=0.35)
    z_threshold: float = Field(default=2.2, ge=1.5, le=4.5)


class AnomalyStatusUpdate(BaseModel):
    status: str = Field(..., pattern="^(DETECTED|ACKNOWLEDGED|DISMISSED)$")


# ---------- Predictions ----------
class PredictionOut(BaseModel):
    id: int
    node_id: int
    node_code: str = ""
    node_name: str = ""
    sector: str = ""
    horizon_hours: int
    failure_probability: float
    risk_score: float
    risk_level: str
    confidence: float
    trend: str
    factors: List[Dict[str, Any]]
    forecast_series: List[Dict[str, Any]]
    model_name: str
    created_at: datetime


class PredictionRunRequest(BaseModel):
    horizon_hours: int = Field(default=24, ge=6, le=168)


# ---------- Simulation ----------
class SimulationRequest(BaseModel):
    name: str = Field(default="Cascade Stress Scenario", min_length=2, max_length=160)
    initial_node_id: int
    severity: float = Field(default=0.85, ge=0.2, le=1.0)
    recovery_enabled: bool = True
    max_steps: int = Field(default=8, ge=3, le=16)


class SimulationOut(BaseModel):
    id: int
    name: str
    initial_node_id: Optional[int]
    initial_node_name: str = ""
    severity: float
    recovery_enabled: bool
    total_affected: int
    critical_affected: int
    peak_risk_score: float
    duration_steps: int
    timeline: List[Dict[str, Any]]
    node_states: Dict[str, Any]
    sector_impact: Dict[str, Any]
    summary: str
    created_by: str
    created_at: datetime


# ---------- Optimization ----------
class OptimizationRequest(BaseModel):
    demand_surge_pct: float = Field(default=18.0, ge=0.0, le=80.0)
    reserve_floor_pct: float = Field(default=12.0, ge=0.0, le=35.0)
    priority_sectors: List[str] = Field(
        default_factory=lambda: ["healthcare", "emergency", "water", "power", "transport"]
    )


# ---------- Incidents ----------
class IncidentCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=200)
    description: str = Field(default="", max_length=4000)
    sector: str = Field(default="power", pattern="^(power|water|healthcare|transport|emergency)$")
    severity: str = Field(default="MEDIUM", pattern="^(LOW|MEDIUM|HIGH|CRITICAL)$")
    node_id: Optional[int] = None
    assigned_to: str = Field(default="Ops Team Alpha", max_length=160)


class IncidentUpdate(BaseModel):
    status: Optional[str] = Field(default=None, pattern="^(New|Investigating|Active|Contained|Resolved)$")
    severity: Optional[str] = Field(default=None, pattern="^(LOW|MEDIUM|HIGH|CRITICAL)$")
    assigned_to: Optional[str] = Field(default=None, max_length=160)
    resolution_summary: Optional[str] = Field(default=None, max_length=4000)


class IncidentNoteCreate(BaseModel):
    content: str = Field(..., min_length=1, max_length=2000)


class IncidentNoteOut(BaseModel):
    id: int
    incident_id: int
    author_name: str
    content: str
    created_at: datetime

    model_config = {"from_attributes": True}


class IncidentOut(BaseModel):
    id: int
    code: str
    title: str
    description: str
    sector: str
    severity: str
    status: str
    node_id: Optional[int]
    node_name: str = ""
    assigned_to: str
    resolution_summary: str
    created_at: datetime
    updated_at: datetime
    notes: List[IncidentNoteOut] = []


# ---------- Reports ----------
class ReportGenerateRequest(BaseModel):
    title: str = Field(default="AEGIS-X Infrastructure Intelligence Brief", min_length=3, max_length=200)
    report_type: str = Field(default="executive_summary", pattern="^(executive_summary|simulation_brief|vulnerability_audit)$")
    include_simulation_id: Optional[int] = None


class ReportOut(BaseModel):
    id: int
    report_code: str
    title: str
    report_type: str
    file_size_bytes: int
    summary: str
    created_by: str
    created_at: datetime


# ---------- Settings ----------
class SettingUpdateRequest(BaseModel):
    values: Dict[str, Any]
