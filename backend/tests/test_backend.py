"""Automated Pytest verification suite for the AEGIS-X backend."""
from __future__ import annotations

import os
import secrets
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

os.environ.setdefault("AEGIS_SECRET_KEY", secrets.token_urlsafe(32))

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import _require_secret_key, settings
from app.main import app


def test_missing_secret_key_raises_clear_error(monkeypatch):
    monkeypatch.delenv("AEGIS_SECRET_KEY", raising=False)
    with pytest.raises(RuntimeError, match="AEGIS_SECRET_KEY"):
        _require_secret_key()


def _get_auth_headers(client: TestClient) -> dict:
    resp = client.post(
        "/api/auth/login",
        json={
            "email": settings.demo_admin_email,
            "password": settings.demo_admin_password,
        },
    )
    assert resp.status_code == 200, resp.text
    data = resp.json()
    assert data["user"]["role"] == "admin"
    return {"Authorization": f"Bearer {data['access_token']}"}


def test_health_and_auth_flow():
    with TestClient(app) as client:
        h = client.get("/api/health")
        assert h.status_code == 200
        assert h.json()["data_mode"] == "SIMULATED"

        # Protected endpoint blocks unauthenticated call
        unauth = client.get("/api/dashboard/overview")
        assert unauth.status_code == 401

        # Invalid password rejected
        bad = client.post("/api/auth/login", json={"email": settings.demo_admin_email, "password": "wrong"})
        assert bad.status_code == 401

        headers = _get_auth_headers(client)
        me = client.get("/api/auth/me", headers=headers)
        assert me.status_code == 200
        assert me.json()["email"] == settings.demo_admin_email


def test_dashboard_and_infrastructure_graph():
    with TestClient(app) as client:
        headers = _get_auth_headers(client)
        ov = client.get("/api/dashboard/overview", headers=headers)
        assert ov.status_code == 200
        body = ov.json()
        assert body["kpis"]["total_nodes"] == 22
        assert body["kpis"]["total_edges"] >= 35
        assert len(body["sectors"]) == 5

        graph = client.get("/api/infrastructure/graph", headers=headers).json()
        assert len(graph["nodes"]) == 22
        node_id = graph["nodes"][0]["id"]
        detail = client.get(f"/api/infrastructure/nodes/{node_id}", headers=headers)
        assert detail.status_code == 200
        assert len(detail.json()["readings"]) >= 24


def test_monitoring_tick_and_anomaly_detection():
    with TestClient(app) as client:
        headers = _get_auth_headers(client)
        nodes = client.get("/api/infrastructure/graph", headers=headers).json()["nodes"]
        target_id = nodes[0]["id"]

        tick = client.post(
            "/api/monitoring/tick",
            headers=headers,
            json={"inject_spike_node_id": target_id, "spike_magnitude": 1.8},
        )
        assert tick.status_code == 200
        assert tick.json()["readings_created"] == 22

        run = client.post(
            "/api/anomalies/run",
            headers=headers,
            json={"contamination": 0.12, "z_threshold": 2.0},
        )
        assert run.status_code == 200
        assert run.json()["total_active_anomalies"] >= 1

        listed = client.get("/api/anomalies", headers=headers)
        assert listed.status_code == 200
        assert len(listed.json()["items"]) >= 1


def test_predictions_cascade_vulnerability_optimization():
    with TestClient(app) as client:
        headers = _get_auth_headers(client)

        preds = client.post("/api/predictions/run", headers=headers, json={"horizon_hours": 48})
        assert preds.status_code == 200
        assert preds.json()["predictions_generated"] == 22

        nodes = client.get("/api/infrastructure/graph", headers=headers).json()["nodes"]
        pwr_alpha = next(n for n in nodes if n["code"] == "PWR-02")

        sim = client.post(
            "/api/simulations/run",
            headers=headers,
            json={
                "name": "Pytest Grid Hub Stress",
                "initial_node_id": pwr_alpha["id"],
                "severity": 0.9,
                "recovery_enabled": True,
                "max_steps": 6,
            },
        )
        assert sim.status_code == 200
        sdata = sim.json()
        assert sdata["total_affected"] >= 4
        assert len(sdata["timeline"]) == 7

        vuln = client.get("/api/vulnerability", headers=headers)
        assert vuln.status_code == 200
        assert vuln.json()["total_nodes"] == 22
        assert vuln.json()["spof_count"] >= 1

        opt = client.post(
            "/api/optimization/run",
            headers=headers,
            json={"demand_surge_pct": 25.0, "reserve_floor_pct": 10.0},
        )
        assert opt.status_code == 200
        assert len(opt.json()["sectors"]) == 5


def test_incidents_and_pdf_report_generation():
    with TestClient(app) as client:
        headers = _get_auth_headers(client)

        inc = client.post(
            "/api/incidents",
            headers=headers,
            json={
                "title": "Pytest Synthetic Feeder Alert",
                "description": "Created by automated test suite.",
                "sector": "power",
                "severity": "HIGH",
            },
        )
        assert inc.status_code == 201
        inc_id = inc.json()["id"]

        upd = client.patch(
            f"/api/incidents/{inc_id}",
            headers=headers,
            json={"status": "Contained"},
        )
        assert upd.status_code == 200
        assert upd.json()["status"] == "Contained"

        note = client.post(
            f"/api/incidents/{inc_id}/notes",
            headers=headers,
            json={"content": "Automated failover verified."},
        )
        assert note.status_code == 201
        assert len(note.json()["notes"]) == 1

        rep = client.post(
            "/api/reports/generate",
            headers=headers,
            json={"title": "Pytest Brief", "report_type": "executive_summary"},
        )
        assert rep.status_code == 201
        rep_id = rep.json()["id"]
        assert rep.json()["file_size_bytes"] > 1000

        dl = client.get(f"/api/reports/{rep_id}/download", headers=headers)
        assert dl.status_code == 200
        assert dl.headers["content-type"] == "application/pdf"
        assert dl.content[:4] == b"%PDF"

        # Cleanup test incident
        d = client.delete(f"/api/incidents/{inc_id}", headers=headers)
        assert d.status_code == 200
