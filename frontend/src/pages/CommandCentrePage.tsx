import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  BrainCircuit,
  FileText,
  Gauge,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../services/api';
import { useSystem } from '../contexts/SystemContext';
import type { DashboardOverview } from '../types';
import { DigitalTwin3D } from '../digital-twin/DigitalTwin3D';
import { useAI } from '../contexts/AIContext';
import {
  GlassCard,
  LoadingState,
  SECTOR_META,
  SectionHeader,
  SectorBadge,
  SeverityBadge,
  StatTile,
} from '../components/UI';

export const CommandCentrePage: React.FC = () => {
  const {
    nodes,
    edges,
    selectedNodeId,
    setSelectedNodeId,
    setActivePage,
    reducedMotion,
    pushToast,
  } = useSystem();
  const { summonCompanion } = useAI();
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getOverview()
      .then(setOverview)
      .catch((err) => pushToast('error', err.message))
      .finally(() => setLoading(false));
  }, [nodes.length, pushToast]);

  if (loading && !overview) return <LoadingState message="Synchronizing AEGIS-X Command Centre..." />;
  if (!overview) return null;

  const sectorChartData = overview.sectors.map((s) => ({
    name: SECTOR_META[s.sector]?.short || s.sector,
    health: s.avg_health,
    load: s.avg_load,
    color: SECTOR_META[s.sector]?.color || '#22D3EE',
  }));

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Command Centre"
        badge={`System: ${overview.system_status}`}
        subtitle="Autonomous cross-sector intelligence across simulated power, water, healthcare, transit, and emergency infrastructure."
        actions={
          <>
            <button
              onClick={() => summonCompanion(true)}
              className="flex items-center gap-1.5 rounded-lg border border-cyan-400/55 bg-cyan-950/55 px-3 py-1.5 text-xs font-bold text-cyan-100 shadow-glow transition hover:border-cyan-200 hover:bg-cyan-800/55"
            >
              <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
              Activate AEGIS-X
            </button>
            <button
              onClick={() => setActivePage('simulation')}
              className="flex items-center gap-1.5 rounded-lg border border-rose-400/40 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25"
            >
              <AlertOctagon className="h-3.5 w-3.5" />
              Run Cascade Sim
            </button>
            <button
              onClick={() => setActivePage('reports')}
              className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-glow transition hover:from-cyan-400 hover:to-blue-500"
            >
              <FileText className="h-3.5 w-3.5" />
              Generate PDF Brief
            </button>
          </>
        }
      />

      {/* AI Briefing strip */}
      <GlassCard className="border-cyan-400/30 bg-gradient-to-r from-cyan-500/10 via-blue-600/5 to-transparent">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cyan-400/40 bg-cyan-500/15 text-cyan-300">
            <BrainCircuit className="h-4 w-4" />
          </div>
          <div className="flex-1">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-cyan-300">
              AI Intelligence Summary
            </div>
            <p className="mt-1 text-sm leading-relaxed text-slate-200">{overview.ai_summary}</p>
          </div>
        </div>
      </GlassCard>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
        <StatTile
          label="Avg System Health"
          value={`${overview.kpis.avg_health}%`}
          sublabel={`${overview.kpis.total_nodes} nodes · ${overview.kpis.total_edges} links`}
          icon={Activity}
          accent="#34D399"
          onClick={() => setActivePage('monitoring')}
        />
        <StatTile
          label="Active Anomalies"
          value={overview.kpis.active_anomalies}
          sublabel="IsolationForest + Z-Score"
          icon={AlertTriangle}
          accent="#F59E0B"
          onClick={() => setActivePage('anomalies')}
        />
        <StatTile
          label="Open Incidents"
          value={overview.kpis.open_incidents}
          sublabel="Tracked in database"
          icon={Gauge}
          accent="#FB7185"
          onClick={() => setActivePage('incidents')}
        />
        <StatTile
          label="Vulnerability Index"
          value={`${overview.kpis.vulnerability_index}/100`}
          sublabel={`${overview.kpis.spof_count} SPOF asset(s)`}
          icon={ShieldAlert}
          accent="#A78BFA"
          onClick={() => setActivePage('vulnerability')}
        />
      </div>

      {/* Digital Twin Preview + Sector Health */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <GlassCard className="flex flex-col p-3 xl:col-span-2">
          <div className="mb-2 flex items-center justify-between px-1">
            <div>
              <div className="font-display text-sm font-semibold text-white">Interactive 3D Digital Twin Preview</div>
              <div className="text-[11px] text-slate-400">Drag to orbit · Scroll/pinch to zoom · Click any node to inspect</div>
            </div>
            <button
              onClick={() => setActivePage('twin')}
              className="flex items-center gap-1 text-xs font-medium text-cyan-300 hover:text-cyan-200"
            >
              Expand <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="h-[340px] w-full overflow-hidden rounded-xl border border-cyan-500/15">
            <DigitalTwin3D
              nodes={nodes}
              edges={edges}
              selectedNodeId={selectedNodeId}
              onSelectNode={(id) => setSelectedNodeId(id || null)}
              compact
              reducedMotion={reducedMotion}
              showLabels={false}
            />
          </div>
        </GlassCard>

        <GlassCard className="flex flex-col">
          <div className="mb-3 font-display text-sm font-semibold text-white">Sector Health vs Load (%)</div>
          <div className="h-60 w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sectorChartData} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid stroke="rgba(56,189,248,0.08)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fill: '#64748B', fontSize: 10 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#060D1F',
                    borderColor: 'rgba(34,211,238,0.35)',
                    fontSize: 11,
                  }}
                />
                <Bar dataKey="health" name="Health %" radius={[4, 4, 0, 0]}>
                  {sectorChartData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
                <Bar dataKey="load" name="Load %" fill="rgba(148,163,184,0.35)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {overview.latest_simulation && (
            <div className="mt-3 rounded-lg border border-cyan-500/20 bg-slate-950/60 p-3">
              <div className="font-mono text-[10px] uppercase tracking-wider text-cyan-400">
                Latest Simulation
              </div>
              <div className="mt-0.5 text-xs font-semibold text-white">{overview.latest_simulation.name}</div>
              <div className="mt-1 text-[11px] text-slate-400">
                {overview.latest_simulation.total_affected} affected · {overview.latest_simulation.critical_affected} critical · Peak risk{' '}
                <span className="font-mono text-rose-300">{overview.latest_simulation.peak_risk_score}</span>
              </div>
            </div>
          )}
        </GlassCard>
      </div>

      {/* Bottom triple row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Top Predictions */}
        <GlassCard>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-white">Top 24h Failure Risks</h3>
            <button onClick={() => setActivePage('predictions')} className="text-[11px] text-cyan-300 hover:underline">
              View all
            </button>
          </div>
          <div className="space-y-2">
            {overview.top_predictions.map((p) => (
              <button
                key={p.id}
                onClick={() => setSelectedNodeId(p.node_id)}
                className="flex w-full items-center justify-between rounded-lg border border-slate-800/80 bg-slate-950/50 px-3 py-2 text-left transition hover:border-cyan-400/40"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-slate-100">
                    <span className="font-mono text-cyan-300">{p.node_code}</span> · {p.node_name}
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-400">
                    Prob {(p.failure_probability * 100).toFixed(0)}% · {p.trend}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-bold text-white tabular-nums">{p.risk_score.toFixed(0)}</span>
                  <SeverityBadge severity={p.risk_level} />
                </div>
              </button>
            ))}
          </div>
        </GlassCard>

        {/* Active Anomalies */}
        <GlassCard>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-white">Detected Anomalies</h3>
            <button onClick={() => setActivePage('anomalies')} className="text-[11px] text-cyan-300 hover:underline">
              Inspect
            </button>
          </div>
          <div className="space-y-2">
            {overview.recent_anomalies.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">No active anomalies detected.</div>
            ) : (
              overview.recent_anomalies.map((a) => (
                <button
                  key={a.id}
                  onClick={() => setSelectedNodeId(a.node_id)}
                  className="flex w-full items-center justify-between rounded-lg border border-slate-800/80 bg-slate-950/50 px-3 py-2 text-left transition hover:border-amber-400/40"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-slate-100">
                      <span className="font-mono text-amber-300">{a.node_code}</span> · {a.metric_name.replace('_', ' ')}
                    </div>
                    <div className="mt-0.5 text-[10px] text-slate-400">
                      {a.observed_value}% vs {a.expected_value}% baseline
                    </div>
                  </div>
                  <SeverityBadge severity={a.severity} />
                </button>
              ))
            )}
          </div>
        </GlassCard>

        {/* Recent Incidents */}
        <GlassCard>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-white">Recent Incidents</h3>
            <button onClick={() => setActivePage('incidents')} className="text-[11px] text-cyan-300 hover:underline">
              Manage
            </button>
          </div>
          <div className="space-y-2">
            {overview.recent_incidents.map((inc) => (
              <div
                key={inc.id}
                className="rounded-lg border border-slate-800/80 bg-slate-950/50 px-3 py-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-cyan-400">{inc.code}</span>
                  <div className="flex items-center gap-1.5">
                    <SectorBadge sector={inc.sector} />
                    <SeverityBadge severity={inc.severity} />
                  </div>
                </div>
                <div className="mt-1 truncate text-xs font-semibold text-slate-100">{inc.title}</div>
                <div className="mt-0.5 text-[10px] text-slate-400">Status: {inc.status}</div>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>
    </div>
  );
};
