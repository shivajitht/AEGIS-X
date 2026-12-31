"""Branded AEGIS-X executive PDF report generator using ReportLab."""
from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    HRFlowable,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)
from sqlalchemy.orm import Session

from app.core.config import REPORTS_DIR
from app.models.entities import (
    Anomaly,
    GeneratedReport,
    Incident,
    InfrastructureNode,
    Prediction,
    SimulationRun,
)
from app.optimization.optimizer import run_resource_optimization
from app.vulnerability.analyzer import analyze_vulnerability


NAVY = colors.HexColor("#0A1628")
CYAN = colors.HexColor("#06B6D4")
SLATE = colors.HexColor("#334155")
LIGHT_BG = colors.HexColor("#F1F5F9")
BORDER = colors.HexColor("#CBD5E1")
RED = colors.HexColor("#DC2626")
AMBER = colors.HexColor("#D97706")
GREEN = colors.HexColor("#059669")


def generate_pdf_report(
    db: Session,
    title: str,
    report_type: str = "executive_summary",
    include_simulation_id: Optional[int] = None,
    created_by: str = "operator",
) -> GeneratedReport:
    """Create a polished multi-section PDF report from live database records."""
    now = datetime.now(timezone.utc)
    report_code = f"AEG-{now.strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"
    file_path: Path = REPORTS_DIR / f"{report_code}.pdf"

    nodes = db.query(InfrastructureNode).order_by(InfrastructureNode.sector, InfrastructureNode.code).all()
    anomalies = db.query(Anomaly).order_by(Anomaly.detected_at.desc()).limit(10).all()
    preds = db.query(Prediction).order_by(Prediction.risk_score.desc()).limit(10).all()
    incidents = db.query(Incident).order_by(Incident.created_at.desc()).limit(8).all()
    sim = (
        db.query(SimulationRun).filter(SimulationRun.id == include_simulation_id).first()
        if include_simulation_id
        else db.query(SimulationRun).order_by(SimulationRun.created_at.desc()).first()
    )
    vuln = analyze_vulnerability(db)
    opt = run_resource_optimization(db, demand_surge_pct=18.0, reserve_floor_pct=12.0)

    node_map = {n.id: n for n in nodes}
    avg_health = round(sum(n.health_score for n in nodes) / max(1, len(nodes)), 1)
    active_anoms = db.query(Anomaly).filter(Anomaly.status == "DETECTED").count()
    open_incidents = db.query(Incident).filter(Incident.status != "Resolved").count()

    doc = SimpleDocTemplate(
        str(file_path),
        pagesize=letter,
        rightMargin=0.6 * inch,
        leftMargin=0.6 * inch,
        topMargin=0.55 * inch,
        bottomMargin=0.55 * inch,
        title=title,
        author="AEGIS-X Intelligence Platform",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "AegisTitle", parent=styles["Heading1"], fontSize=20, textColor=NAVY, spaceAfter=4
    )
    subtitle_style = ParagraphStyle(
        "AegisSub", parent=styles["Normal"], fontSize=9.5, textColor=SLATE, spaceAfter=10
    )
    h2_style = ParagraphStyle(
        "AegisH2", parent=styles["Heading2"], fontSize=12.5, textColor=NAVY, spaceBefore=12, spaceAfter=6
    )
    body_style = ParagraphStyle(
        "AegisBody", parent=styles["Normal"], fontSize=9, leading=13, textColor=colors.HexColor("#1E293B")
    )

    story = []

    # Branded header banner
    banner = Table(
        [
            [
                Paragraph(
                    "<font color='#22D3EE'><b>AEGIS-X</b></font> &nbsp;|&nbsp; "
                    "<font color='#FFFFFF'><b>INFRASTRUCTURE INTELLIGENCE BRIEF</b></font>",
                    ParagraphStyle("Banner", fontSize=11, leading=14),
                ),
                Paragraph(
                    f"<font color='#CBD5E1'>{report_code}<br/>{now.strftime('%Y-%m-%d %H:%M UTC')}</font>",
                    ParagraphStyle("BannerR", fontSize=8, leading=11, alignment=2),
                ),
            ]
        ],
        colWidths=[5.1 * inch, 2.2 * inch],
    )
    banner.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), NAVY),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 12),
                ("RIGHTPADDING", (0, 0), (-1, -1), 12),
                ("TOPPADDING", (0, 0), (-1, -1), 10),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
            ]
        )
    )
    story.append(banner)
    story.append(Spacer(1, 10))
    story.append(Paragraph(title, title_style))
    story.append(
        Paragraph(
            "Predict. Simulate. Optimize. Protect. &nbsp;•&nbsp; Prepared by: "
            f"{created_by} &nbsp;•&nbsp; <b>SIMULATED DEMONSTRATION DATA</b>",
            subtitle_style,
        )
    )
    story.append(HRFlowable(width="100%", thickness=1, color=CYAN, spaceAfter=10))

    # Executive Summary KPIs
    story.append(Paragraph("1. Executive Summary", h2_style))
    kpi_table = Table(
        [
            ["Infrastructure Nodes", "Avg System Health", "Active Anomalies", "Open Incidents", "SPOF Assets"],
            [str(len(nodes)), f"{avg_health}%", str(active_anoms), str(open_incidents), str(vuln["spof_count"])],
        ],
        colWidths=[1.46 * inch] * 5,
    )
    kpi_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), NAVY),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, 0), 8),
                ("BACKGROUND", (0, 1), (-1, 1), LIGHT_BG),
                ("FONTNAME", (0, 1), (-1, 1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 1), (-1, 1), 14),
                ("TEXTCOLOR", (0, 1), (-1, 1), NAVY),
                ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                ("GRID", (0, 0), (-1, -1), 0.5, BORDER),
                ("TOPPADDING", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
            ]
        )
    )
    story.append(kpi_table)
    story.append(Spacer(1, 6))
    story.append(
        Paragraph(
            f"This report synthesizes current synthetic telemetry across {len(nodes)} interconnected infrastructure "
            f"assets spanning power, water, healthcare, transport, and emergency response. "
            f"Overall network vulnerability index is <b>{vuln['overall_vulnerability_index']}/100</b>, "
            f"with {vuln['spof_count']} identified single point(s) of failure requiring redundancy review. "
            "All metrics originate from safe simulated datasets for decision-support analysis only.",
            body_style,
        )
    )

    # 2. Infrastructure Health Overview
    story.append(Paragraph("2. Infrastructure Health Snapshot", h2_style))
    node_rows = [["Code", "Asset Name", "Sector", "Status", "Health", "Load", "Backup"]]
    for n in nodes[:14]:
        node_rows.append(
            [n.code, n.name[:30], n.sector.title(), n.status, f"{n.health_score:.1f}%", f"{n.load_pct:.1f}%", f"{n.backup_capacity_pct:.0f}%"]
        )
    nt = Table(node_rows, colWidths=[0.65 * inch, 2.35 * inch, 0.9 * inch, 0.85 * inch, 0.8 * inch, 0.8 * inch, 0.8 * inch])
    nt.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), NAVY),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 7.5),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, LIGHT_BG]),
                ("GRID", (0, 0), (-1, -1), 0.35, BORDER),
                ("ALIGN", (3, 0), (-1, -1), "CENTER"),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    story.append(nt)

    # 3. Anomaly Detection & Predictions
    story.append(Paragraph("3. AI Anomaly Detection & Predictive Risk", h2_style))
    if anomalies:
        anom_rows = [["Node", "Metric", "Observed", "Expected", "Z-Score", "Severity"]]
        for a in anomalies[:6]:
            nd = node_map.get(a.node_id)
            anom_rows.append(
                [nd.code if nd else str(a.node_id), a.metric_name, f"{a.observed_value:.1f}%", f"{a.expected_value:.1f}%", f"{a.z_score:+.2f}", a.severity]
            )
        at = Table(anom_rows, colWidths=[0.8 * inch, 1.8 * inch, 1.0 * inch, 1.0 * inch, 0.9 * inch, 1.0 * inch])
        at.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), SLATE),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 7.5),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, LIGHT_BG]),
                    ("GRID", (0, 0), (-1, -1), 0.35, BORDER),
                    ("ALIGN", (2, 0), (-1, -1), "CENTER"),
                ]
            )
        )
        story.append(at)
    else:
        story.append(Paragraph("No anomalies currently recorded.", body_style))

    story.append(Spacer(1, 6))
    if preds:
        pred_rows = [["Node", "Horizon", "Risk Score", "Failure Prob.", "Trend", "Level"]]
        for p in preds[:6]:
            nd = node_map.get(p.node_id)
            pred_rows.append(
                [nd.code if nd else str(p.node_id), f"{p.horizon_hours}h", f"{p.risk_score:.1f}", f"{p.failure_probability * 100:.1f}%", p.trend, p.risk_level]
            )
        pt = Table(pred_rows, colWidths=[0.9 * inch, 0.9 * inch, 1.0 * inch, 1.2 * inch, 1.2 * inch, 1.3 * inch])
        pt.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), SLATE),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 7.5),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, LIGHT_BG]),
                    ("GRID", (0, 0), (-1, -1), 0.35, BORDER),
                    ("ALIGN", (1, 0), (-1, -1), "CENTER"),
                ]
            )
        )
        story.append(pt)

    # 4. Cascading Simulation Highlight
    if sim:
        story.append(Paragraph("4. Cascading Failure Simulation Findings", h2_style))
        story.append(Paragraph(f"<b>Scenario:</b> {sim.name}", body_style))
        story.append(Paragraph(sim.summary, body_style))

    # 5. Vulnerability & Resource Optimization
    story.append(Paragraph("5. Vulnerability Analysis & Resource Optimization", h2_style))
    spof_names = ", ".join(f"{s['code']} ({s['name']})" for s in vuln["single_points_of_failure"][:4]) or "None"
    story.append(
        Paragraph(
            f"<b>Top Single Points of Failure:</b> {spof_names}. "
            f"Resource optimizer ({opt['solver']}) reduced simulated total sector shortage from "
            f"<b>{opt['total_baseline_shortage']:.1f}</b> to <b>{opt['total_optimized_shortage']:.1f}</b> "
            f"index units (<b>{opt['shortage_reduction_pct']:.1f}%</b> reduction under +{opt['demand_surge_pct']:.0f}% surge).",
            body_style,
        )
    )
    opt_rows = [["Sector", "Demand", "Baseline", "Optimized", "Coverage Gain"]]
    for s in opt["sectors"]:
        opt_rows.append(
            [s["label"], f"{s['demand_index']:.1f}", f"{s['baseline_allocation']:.1f}", f"{s['optimized_allocation']:.1f}", f"+{s['gain_pct']:.1f}%"]
        )
    ot = Table(opt_rows, colWidths=[2.0 * inch, 1.1 * inch, 1.2 * inch, 1.2 * inch, 1.2 * inch])
    ot.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), NAVY),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 7.8),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, LIGHT_BG]),
                ("GRID", (0, 0), (-1, -1), 0.35, BORDER),
                ("ALIGN", (1, 0), (-1, -1), "CENTER"),
            ]
        )
    )
    story.append(Spacer(1, 5))
    story.append(ot)

    # 6. Incidents & Recommendations
    story.append(Paragraph("6. Active Incidents & Decision-Support Recommendations", h2_style))
    for inc in incidents[:4]:
        story.append(
            Paragraph(
                f"• <b>[{inc.code} | {inc.severity} | {inc.status}]</b> {inc.title}",
                body_style,
            )
        )
    story.append(Spacer(1, 5))
    top_recs = []
    for n in vuln["nodes"][:3]:
        for rec in n["recommendations"][:1]:
            top_recs.append(f"{n['code']}: {rec}")
    for r in top_recs:
        story.append(Paragraph(f"→ <i>Recommendation:</i> {r}", body_style))

    story.append(Spacer(1, 14))
    story.append(HRFlowable(width="100%", thickness=0.5, color=BORDER, spaceAfter=6))
    story.append(
        Paragraph(
            "<font size='7' color='#64748B'>DISCLAIMER: AEGIS-X is a simulation and decision-support intelligence platform. "
            "All metrics, predictions, anomalies, and recommendations in this document are derived from synthetic data "
            "and must not be treated as direct operational commands for real-world critical infrastructure.</font>",
            body_style,
        )
    )

    doc.build(story)
    file_size = file_path.stat().st_size if file_path.exists() else 0

    record = GeneratedReport(
        report_code=report_code,
        title=title,
        report_type=report_type,
        file_path=str(file_path),
        file_size_bytes=file_size,
        summary=(
            f"{len(nodes)} nodes | Avg health {avg_health}% | {active_anoms} active anomalies | "
            f"{vuln['spof_count']} SPOFs | Shortage reduced {opt['shortage_reduction_pct']:.1f}%"
        ),
        created_by=created_by,
        created_at=now,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record
