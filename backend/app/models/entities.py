"""SQLAlchemy ORM models for AEGIS-X."""
from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from app.core.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, nullable=False, index=True)
    full_name = Column(String(255), nullable=False)
    password_hash = Column(String(512), nullable=False)
    role = Column(String(32), nullable=False, default="analyst")  # admin, analyst, operator
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)


class InfrastructureNode(Base):
    __tablename__ = "infrastructure_nodes"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(32), unique=True, nullable=False, index=True)
    name = Column(String(160), nullable=False)
    sector = Column(String(32), nullable=False, index=True)  # power, water, healthcare, transport, emergency
    subtype = Column(String(64), nullable=False)
    status = Column(String(24), nullable=False, default="NORMAL")  # NORMAL, WARNING, CRITICAL, RECOVERY
    health_score = Column(Float, nullable=False, default=95.0)
    load_pct = Column(Float, nullable=False, default=55.0)
    capacity = Column(Float, nullable=False, default=100.0)
    unit = Column(String(24), nullable=False, default="units")
    backup_capacity_pct = Column(Float, nullable=False, default=35.0)
    primary_metric = Column(String(64), nullable=False, default="output_load")
    x = Column(Float, nullable=False, default=0.0)
    y = Column(Float, nullable=False, default=0.0)
    z = Column(Float, nullable=False, default=0.0)
    district = Column(String(64), nullable=False, default="Central")
    description = Column(Text, nullable=False, default="")
    metadata_json = Column(Text, nullable=False, default="{}")
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    readings = relationship("SensorReading", back_populates="node", cascade="all, delete-orphan")
    anomalies = relationship("Anomaly", back_populates="node", cascade="all, delete-orphan")
    predictions = relationship("Prediction", back_populates="node", cascade="all, delete-orphan")


class DependencyEdge(Base):
    __tablename__ = "dependency_edges"

    id = Column(Integer, primary_key=True, index=True)
    source_id = Column(Integer, ForeignKey("infrastructure_nodes.id", ondelete="CASCADE"), nullable=False, index=True)
    target_id = Column(Integer, ForeignKey("infrastructure_nodes.id", ondelete="CASCADE"), nullable=False, index=True)
    weight = Column(Float, nullable=False, default=0.7)  # 0.0 to 1.0 propagation strength
    relationship_type = Column(String(48), nullable=False, default="supplies")
    latency_steps = Column(Integer, nullable=False, default=1)
    criticality = Column(String(24), nullable=False, default="HIGH")
    description = Column(String(255), nullable=False, default="")


class SensorReading(Base):
    __tablename__ = "sensor_readings"

    id = Column(Integer, primary_key=True, index=True)
    node_id = Column(Integer, ForeignKey("infrastructure_nodes.id", ondelete="CASCADE"), nullable=False, index=True)
    metric_name = Column(String(64), nullable=False)
    value = Column(Float, nullable=False)
    unit = Column(String(24), nullable=False, default="%")
    baseline_value = Column(Float, nullable=False, default=0.0)
    health_snapshot = Column(Float, nullable=False, default=95.0)
    is_anomaly = Column(Boolean, nullable=False, default=False)
    recorded_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, index=True)

    node = relationship("InfrastructureNode", back_populates="readings")


class Anomaly(Base):
    __tablename__ = "anomalies"

    id = Column(Integer, primary_key=True, index=True)
    node_id = Column(Integer, ForeignKey("infrastructure_nodes.id", ondelete="CASCADE"), nullable=False, index=True)
    metric_name = Column(String(64), nullable=False)
    observed_value = Column(Float, nullable=False)
    expected_value = Column(Float, nullable=False)
    z_score = Column(Float, nullable=False)
    iforest_score = Column(Float, nullable=False, default=0.0)
    severity = Column(String(24), nullable=False, default="MEDIUM")  # LOW, MEDIUM, HIGH, CRITICAL
    status = Column(String(24), nullable=False, default="DETECTED")  # DETECTED, ACKNOWLEDGED, DISMISSED
    explanation = Column(Text, nullable=False)
    detected_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, index=True)

    node = relationship("InfrastructureNode", back_populates="anomalies")


class Prediction(Base):
    __tablename__ = "predictions"

    id = Column(Integer, primary_key=True, index=True)
    node_id = Column(Integer, ForeignKey("infrastructure_nodes.id", ondelete="CASCADE"), nullable=False, index=True)
    horizon_hours = Column(Integer, nullable=False, default=24)
    failure_probability = Column(Float, nullable=False)  # 0.0 to 1.0
    risk_score = Column(Float, nullable=False)  # 0 to 100
    risk_level = Column(String(24), nullable=False)  # LOW, MODERATE, HIGH, CRITICAL
    confidence = Column(Float, nullable=False, default=0.78)
    trend = Column(String(24), nullable=False, default="STABLE")  # IMPROVING, STABLE, DEGRADING
    factors_json = Column(Text, nullable=False, default="[]")
    forecast_series_json = Column(Text, nullable=False, default="[]")
    model_name = Column(String(80), nullable=False, default="Hybrid Trend + Gradient Risk Model")
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, index=True)

    node = relationship("InfrastructureNode", back_populates="predictions")


class SimulationRun(Base):
    __tablename__ = "simulation_runs"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(160), nullable=False)
    initial_node_id = Column(Integer, ForeignKey("infrastructure_nodes.id", ondelete="SET NULL"), nullable=True)
    severity = Column(Float, nullable=False, default=0.8)  # 0.2 to 1.0
    recovery_enabled = Column(Boolean, nullable=False, default=True)
    total_affected = Column(Integer, nullable=False, default=0)
    critical_affected = Column(Integer, nullable=False, default=0)
    peak_risk_score = Column(Float, nullable=False, default=0.0)
    duration_steps = Column(Integer, nullable=False, default=0)
    timeline_json = Column(Text, nullable=False, default="[]")
    node_states_json = Column(Text, nullable=False, default="{}")
    sector_impact_json = Column(Text, nullable=False, default="{}")
    summary = Column(Text, nullable=False, default="")
    created_by = Column(String(255), nullable=False, default="system")
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, index=True)


class Incident(Base):
    __tablename__ = "incidents"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(32), unique=True, nullable=False, index=True)
    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=False, default="")
    sector = Column(String(32), nullable=False, default="power")
    severity = Column(String(24), nullable=False, default="MEDIUM")  # LOW, MEDIUM, HIGH, CRITICAL
    status = Column(String(24), nullable=False, default="New")  # New, Investigating, Active, Contained, Resolved
    node_id = Column(Integer, ForeignKey("infrastructure_nodes.id", ondelete="SET NULL"), nullable=True)
    assigned_to = Column(String(160), nullable=False, default="Unassigned")
    resolution_summary = Column(Text, nullable=False, default="")
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, index=True)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    notes = relationship("IncidentNote", back_populates="incident", cascade="all, delete-orphan")


class IncidentNote(Base):
    __tablename__ = "incident_notes"

    id = Column(Integer, primary_key=True, index=True)
    incident_id = Column(Integer, ForeignKey("incidents.id", ondelete="CASCADE"), nullable=False, index=True)
    author_name = Column(String(160), nullable=False)
    content = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    incident = relationship("Incident", back_populates="notes")


class GeneratedReport(Base):
    __tablename__ = "generated_reports"

    id = Column(Integer, primary_key=True, index=True)
    report_code = Column(String(48), unique=True, nullable=False, index=True)
    title = Column(String(200), nullable=False)
    report_type = Column(String(64), nullable=False, default="executive_summary")
    file_path = Column(String(512), nullable=False)
    file_size_bytes = Column(Integer, nullable=False, default=0)
    summary = Column(Text, nullable=False, default="")
    created_by = Column(String(255), nullable=False, default="system")
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, index=True)


class AppSetting(Base):
    __tablename__ = "app_settings"

    key = Column(String(80), primary_key=True)
    value_json = Column(Text, nullable=False, default="{}")
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)
