import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertOctagon,
  ArrowDownRight,
  ArrowUpRight,
  FilePlus2,
  X,
  Zap,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../services/api';
import { useSystem } from '../contexts/SystemContext';
import { LoadingState, SectorBadge, SeverityBadge, StatusBadge } from './UI';

export const NodeDetailDrawer: React.FC = () => {
  const {
    selectedNodeId,
    setSelectedNodeId,
    setActivePage,
    setActiveSimulation,
    setSimStepIndex,
    refreshGraph,
    pushToast,
  } = useSystem();
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedNodeId) {
      setData(null);
      return;
    }
    setLoading(true);
    api
      .getNodeDetail(selectedNodeId)
      .then((res) => setData(res))
      .catch((err) => pushToast('error', err.message))
      .finally(() => setLoading(false));
  }, [selectedNodeId, pushToast]);

  if (!selectedNodeId) return null;

  const handleInjectSpike = async () => {
    try {
      await api.triggerTick(selectedNodeId, 1.85);
      await refreshGraph();
      const updated = await api.getNodeDetail(selectedNodeId);
      setData(updated);
      pushToast('warning', `Injected synthetic anomaly spike at ${updated.node.code}.`);
    } catch (err: any) {
      pushToast('error', err.message);
    }
  };

  const handleRunCascadeHere = async () => {
    if (!data?.node) return;
    try {
      const sim = await api.runSimulation({
        name: `Inspector Cascade: ${data.node.code}`,
        initial_node_id: data.node.id,
        severity: 0.85,
        recovery_enabled: true,
        max_steps: 8,
      });
      setActiveSimulation(sim);
      setSimStepIndex(0);
      setActivePage('twin');
      pushToast('warning', `Cascade simulated from ${data.node.code}: ${sim.total_affected} nodes impacted.`);
    } catch (err: any) {
      pushToast('error', err.message);
    }
  };

  const handleQuickIncident = async () => {
    if (!data?.node) return;
    try {
      await api.createIncident({
        title: `Investigate ${data.node.code} — ${data.node.name}`,
        description: `Logged from node inspector (Health: ${data.node.health_score}%, Load: ${data.node.load_pct}%).`,
        sector: data.node.sector,
        severity: data.node.status === 'CRITICAL' ? 'CRITICAL' : 'HIGH',
        node_id: data.node.id,
        assigned_to: 'Rapid Assessment Team',
      });
      pushToast('success', `Incident created for ${data.node.code}.`);
      setActivePage('incidents');
    } catch (err: any) {
      pushToast('error', err.message);
    }
  };

  return (
    <motion.div
      initial={{ x: 40, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-y-0 right-0 z-40 flex w-full max-w-[336px] flex-col border-l border-cyan-500/25 bg-[#050c1b]/95 shadow-2xl backdrop-blur-xl 2xl:max-w-[376px]"
    >
      <div className="flex items-center justify-between border-b border-cyan-500/20 px-4 py-3.5">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-widest text-cyan-400">Asset Telemetry Inspector</div>
          <div className="font-display text-base font-bold text-white">
            {data?.node ? `${data.node.code} · ${data.node.name}` : 'Loading...'}
          </div>
        </div>
        <button
          onClick={() => setSelectedNodeId(null)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {loading || !data ? (
          <LoadingState message="Fetching node telemetry..." />
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <SectorBadge sector={data.node.sector} />
              <StatusBadge status={data.node.status} />
              <span className="rounded-full border border-cyan-500/25 bg-cyan-500/10 px-2 py-0.5 text-[10.5px] text-cyan-200">
                {data.node.subtype}
              </span>
              <span className="rounded-full border border-slate-700 px-2 py-0.5 text-[11px] text-slate-300">
                {data.node.district}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-1.5 font-mono text-[10.5px] text-slate-300">
              <span>ID: <strong className="text-cyan-300">{data.node.code}</strong> (#{data.node.id})</span>
              <span>Cap: <strong className="text-white">{data.node.capacity} {data.node.unit}</strong></span>
            </div>

            <p className="text-xs leading-relaxed text-slate-300">{data.node.description}</p>

            {/* Metric grid */}
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-lg border border-cyan-500/15 bg-slate-900/60 p-2.5">
                <div className="text-[10px] uppercase text-slate-400">Health</div>
                <div className="font-mono text-lg font-bold text-emerald-300 tabular-nums">
                  {data.node.health_score.toFixed(1)}%
                </div>
              </div>
              <div className="rounded-lg border border-cyan-500/15 bg-slate-900/60 p-2.5">
                <div className="text-[10px] uppercase text-slate-400">Load</div>
                <div className="font-mono text-lg font-bold text-cyan-300 tabular-nums">
                  {data.node.load_pct.toFixed(1)}%
                </div>
              </div>
              <div className="rounded-lg border border-cyan-500/15 bg-slate-900/60 p-2.5">
                <div className="text-[10px] uppercase text-slate-400">Backup</div>
                <div className="font-mono text-lg font-bold text-sky-300 tabular-nums">
                  {data.node.backup_capacity_pct.toFixed(0)}%
                </div>
              </div>
            </div>

            {/* Maintenance & Resilience Advisory (derived from real telemetry & topology) */}
            {(() => {
              const incomingCnt = data.upstream.length;
              const redundancy = incomingCnt >= 2 ? 18 : incomingCnt === 1 ? 8 : 14;
              const headroom = Math.max(0, 100 - data.node.load_pct) / 100;
              const resScore = Math.min(
                99,
                Math.max(10, Math.round(data.node.health_score * 0.4 + data.node.backup_capacity_pct * 0.24 + headroom * 18 + redundancy))
              );
              const maintTier =
                data.node.status === 'CRITICAL' || data.node.health_score < 65
                  ? 'Immediate Dispatch'
                  : data.node.load_pct > 82 || data.node.health_score < 82
                  ? 'Priority Inspection'
                  : 'Routine Schedule';
              const maintColor =
                maintTier === 'Immediate Dispatch'
                  ? 'text-rose-300 border-rose-500/35 bg-rose-950/20'
                  : maintTier === 'Priority Inspection'
                  ? 'text-amber-300 border-amber-500/35 bg-amber-950/20'
                  : 'text-emerald-300 border-emerald-500/30 bg-emerald-950/15';
              return (
                <div className={`rounded-lg border px-3 py-2 text-[11px] ${maintColor}`}>
                  <div className="flex items-center justify-between font-mono uppercase tracking-wider">
                    <span>Resilience: <strong>{resScore}/100</strong></span>
                    <span className="font-bold">{maintTier}</span>
                  </div>
                  <div className="mt-1 text-[10.5px] text-slate-300">
                    {data.anomalies.length > 0
                      ? `${data.anomalies.length} recent anomaly record(s) logged. Verify failover readiness.`
                      : incomingCnt <= 1 && data.downstream.length > 0
                      ? 'Single-source or root feeder — consider adding redundant upstream capacity.'
                      : 'Nominal operating margin based on current simulated telemetry.'}
                  </div>
                </div>
              );
            })()}

            {/* Quick actions */}
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={handleInjectSpike}
                className="flex items-center justify-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2 py-2 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-500/25"
              >
                <Zap className="h-3.5 w-3.5" />
                Spike
              </button>
              <button
                onClick={handleRunCascadeHere}
                className="flex items-center justify-center gap-1 rounded-lg border border-rose-400/40 bg-rose-500/15 px-2 py-2 text-[11px] font-semibold text-rose-200 transition hover:bg-rose-500/25"
              >
                <AlertOctagon className="h-3.5 w-3.5" />
                Simulate
              </button>
              <button
                onClick={handleQuickIncident}
                className="flex items-center justify-center gap-1 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-2 py-2 text-[11px] font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                Incident
              </button>
            </div>

            {/* Time series */}
            <div className="rounded-xl border border-cyan-500/15 bg-slate-950/60 p-3">
              <div className="mb-2 flex items-center justify-between text-[11px] font-medium text-slate-300">
                <span>Telemetry Trend ({data.node.primary_metric.replace('_', ' ')})</span>
                <span className="font-mono text-[10px] text-cyan-400">Simulated</span>
              </div>
              <div className="h-40 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.readings.slice(-24)}>
                    <defs>
                      <linearGradient id="nodeValGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#22D3EE" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#22D3EE" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="rgba(56,189,248,0.08)" vertical={false} />
                    <XAxis dataKey="recorded_at" hide />
                    <YAxis domain={[0, 120]} tick={{ fill: '#64748B', fontSize: 10 }} width={28} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#060D1F',
                        borderColor: 'rgba(34,211,238,0.35)',
                        fontSize: 11,
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="value"
                      stroke="#22D3EE"
                      strokeWidth={2}
                      fill="url(#nodeValGrad)"
                      name="Observed %"
                    />
                    <Area
                      type="monotone"
                      dataKey="baseline_value"
                      stroke="#64748B"
                      strokeDasharray="4 4"
                      fill="none"
                      name="Baseline %"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Prediction summary */}
            {data.prediction && (
              <div className="rounded-xl border border-cyan-500/20 bg-gradient-to-br from-cyan-500/10 to-blue-600/5 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                    {data.prediction.horizon_hours}h Failure Risk
                  </span>
                  <SeverityBadge severity={data.prediction.risk_level} />
                </div>
                <div className="mt-1.5 flex items-baseline gap-3">
                  <span className="font-mono text-2xl font-bold text-white tabular-nums">
                    {data.prediction.risk_score.toFixed(1)}
                  </span>
                  <span className="text-xs text-slate-400">
                    Prob: {(data.prediction.failure_probability * 100).toFixed(1)}% · Trend: {data.prediction.trend}
                  </span>
                </div>
              </div>
            )}

            {/* Dependencies */}
            <div className="space-y-2.5">
              <div>
                <div className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <ArrowDownRight className="h-3.5 w-3.5 text-amber-400" />
                  Depends On ({data.upstream.length})
                </div>
                {data.upstream.length === 0 ? (
                  <div className="text-xs text-slate-500">Root source node — no upstream feeders.</div>
                ) : (
                  <div className="space-y-1.5">
                    {data.upstream.map((u: any) => (
                      <button
                        key={u.edge_id}
                        onClick={() => setSelectedNodeId(u.node_id)}
                        className="flex w-full items-center justify-between rounded-lg border border-slate-800 bg-slate-900/60 px-2.5 py-1.5 text-left text-xs transition hover:border-cyan-400/40"
                      >
                        <div>
                          <span className="font-mono font-semibold text-cyan-300">{u.code}</span>{' '}
                          <span className="text-slate-300">{u.name}</span>
                        </div>
                        <span className="font-mono text-[10px] text-slate-400">{Math.round(u.weight * 100)}%</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <ArrowUpRight className="h-3.5 w-3.5 text-rose-400" />
                  Impacts Downstream ({data.downstream.length})
                </div>
                {data.downstream.length === 0 ? (
                  <div className="text-xs text-slate-500">Terminal service node — no downstream edges.</div>
                ) : (
                  <div className="space-y-1.5">
                    {data.downstream.map((d: any) => (
                      <button
                        key={d.edge_id}
                        onClick={() => setSelectedNodeId(d.node_id)}
                        className="flex w-full items-center justify-between rounded-lg border border-slate-800 bg-slate-900/60 px-2.5 py-1.5 text-left text-xs transition hover:border-cyan-400/40"
                      >
                        <div>
                          <span className="font-mono font-semibold text-cyan-300">{d.code}</span>{' '}
                          <span className="text-slate-300">{d.name}</span>
                        </div>
                        <span className="font-mono text-[10px] text-slate-400">{Math.round(d.weight * 100)}%</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
};
