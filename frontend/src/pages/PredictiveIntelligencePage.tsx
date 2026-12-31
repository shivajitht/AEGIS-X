import React, { useCallback, useEffect, useState } from 'react';
import { BrainCircuit, RefreshCw, TrendingDown, TrendingUp, Minus } from 'lucide-react';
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
import type { PredictionItem } from '../types';
import { GlassCard, LoadingState, SectionHeader, SectorBadge, SeverityBadge } from '../components/UI';

export const PredictiveIntelligencePage: React.FC = () => {
  const { pushToast, setSelectedNodeId } = useSystem();
  const [horizon, setHorizon] = useState(24);
  const [items, setItems] = useState<PredictionItem[]>([]);
  const [selected, setSelected] = useState<PredictionItem | null>(null);
  const [disclaimer, setDisclaimer] = useState('');
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);

  const load = useCallback(async (h: number) => {
    setLoading(true);
    try {
      const res = await api.getPredictions(h);
      setItems(res.items);
      setSelected(res.items[0] || null);
      setDisclaimer(res.disclaimer);
    } catch (err: any) {
      pushToast('error', err.message);
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    load(horizon);
  }, [horizon, load]);

  const handleRerun = async () => {
    setRunning(true);
    try {
      const res = await api.runPredictions(horizon);
      pushToast('success', `Generated ${res.predictions_generated} forecasts (${res.high_or_critical_count} high/critical).`);
      await load(horizon);
    } catch (err: any) {
      pushToast('error', err.message);
    } finally {
      setRunning(false);
    }
  };

  const TrendIcon = ({ trend }: { trend: string }) =>
    trend === 'DEGRADING' ? (
      <TrendingDown className="h-3.5 w-3.5 text-rose-400" />
    ) : trend === 'IMPROVING' ? (
      <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
    ) : (
      <Minus className="h-3.5 w-3.5 text-slate-400" />
    );

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Predictive Intelligence"
        badge={`${horizon}h Horizon`}
        subtitle="Multi-horizon failure probability estimation, trend slopes, and explainable risk factor attributions."
        actions={
          <>
            <div className="flex rounded-lg border border-cyan-500/25 bg-slate-950/70 p-0.5">
              {[6, 24, 48, 72].map((h) => (
                <button
                  key={h}
                  onClick={() => setHorizon(h)}
                  className={`rounded-md px-2.5 py-1 font-mono text-xs font-semibold transition ${
                    horizon === h ? 'bg-cyan-500/25 text-cyan-200' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {h}h
                </button>
              ))}
            </div>
            <button
              onClick={handleRerun}
              disabled={running}
              className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-glow"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${running ? 'animate-spin' : ''}`} />
              Recompute
            </button>
          </>
        }
      />

      {disclaimer && (
        <div className="rounded-xl border border-cyan-500/25 bg-cyan-500/5 px-3.5 py-2 text-xs text-cyan-200/90">
          {disclaimer}
        </div>
      )}

      {loading ? (
        <LoadingState message="Computing multi-horizon risk projections..." />
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          {/* Ranked asset list */}
          <GlassCard className="max-h-[600px] overflow-y-auto p-3 xl:col-span-1">
            <div className="mb-2 px-1 text-xs font-semibold text-slate-300">
              Ranked Asset Risk ({items.length})
            </div>
            <div className="space-y-1.5">
              {items.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setSelected(p)}
                  className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left transition ${
                    selected?.id === p.id
                      ? 'border-cyan-400/60 bg-cyan-500/15'
                      : 'border-slate-800 bg-slate-950/50 hover:border-cyan-500/30'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[11px] font-bold text-cyan-300">{p.node_code}</span>
                      <TrendIcon trend={p.trend} />
                    </div>
                    <div className="truncate text-xs text-slate-200">{p.node_name}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-sm font-bold text-white tabular-nums">{p.risk_score.toFixed(1)}</div>
                    <SeverityBadge severity={p.risk_level} />
                  </div>
                </button>
              ))}
            </div>
          </GlassCard>

          {/* Forecast detail panel */}
          {selected && (
            <div className="space-y-4 xl:col-span-2">
              <GlassCard>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <BrainCircuit className="h-4 w-4 text-cyan-400" />
                      <button
                        onClick={() => setSelectedNodeId(selected.node_id)}
                        className="font-display text-lg font-bold text-white hover:text-cyan-300"
                      >
                        {selected.node_code} · {selected.node_name}
                      </button>
                      <SectorBadge sector={selected.sector} />
                    </div>
                    <div className="mt-1 text-xs text-slate-400">{selected.model_name}</div>
                  </div>
                  <SeverityBadge severity={selected.risk_level} />
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
                    <div className="text-[10px] uppercase text-slate-400">Risk Score</div>
                    <div className="font-mono text-2xl font-bold text-white tabular-nums">{selected.risk_score.toFixed(1)}</div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
                    <div className="text-[10px] uppercase text-slate-400">Failure Prob.</div>
                    <div className="font-mono text-2xl font-bold text-rose-300 tabular-nums">
                      {(selected.failure_probability * 100).toFixed(1)}%
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
                    <div className="text-[10px] uppercase text-slate-400">Confidence</div>
                    <div className="font-mono text-2xl font-bold text-cyan-300 tabular-nums">
                      {(selected.confidence * 100).toFixed(0)}%
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
                    <div className="text-[10px] uppercase text-slate-400">Trend</div>
                    <div className="mt-1 flex items-center gap-1.5 font-mono text-sm font-bold text-slate-100">
                      <TrendIcon trend={selected.trend} />
                      {selected.trend}
                    </div>
                  </div>
                </div>

                <div className="mt-4 h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={selected.forecast_series}>
                      <defs>
                        <linearGradient id="riskGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#F43F5E" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#F43F5E" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="rgba(56,189,248,0.08)" vertical={false} />
                      <XAxis dataKey="label" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                      <YAxis domain={[0, 100]} tick={{ fill: '#64748B', fontSize: 10 }} />
                      <Tooltip contentStyle={{ backgroundColor: '#060D1F', borderColor: '#22D3EE55', fontSize: 11 }} />
                      <Area type="monotone" dataKey="upper_bound" stroke="transparent" fill="rgba(244,63,94,0.12)" name="Upper Band" />
                      <Area type="monotone" dataKey="risk_score" stroke="#F43F5E" strokeWidth={2.4} fill="url(#riskGrad)" name="Risk Score" />
                      <Area type="monotone" dataKey="projected_health" stroke="#34D399" strokeWidth={2} fill="none" strokeDasharray="4 4" name="Projected Health %" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </GlassCard>

              <GlassCard>
                <div className="mb-3 font-display text-sm font-semibold text-white">
                  Explainable Factor Contributions
                </div>
                <div className="space-y-2.5">
                  {selected.factors.map((f, i) => {
                    const isPositive = f.impact >= 0;
                    const barW = Math.min(100, Math.abs(f.impact) * 3.2);
                    return (
                      <div key={i}>
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-slate-200">{f.factor} <span className="text-slate-500">({f.detail})</span></span>
                          <span className={`font-mono font-semibold ${isPositive ? 'text-rose-300' : 'text-emerald-300'}`}>
                            {isPositive ? `+${f.impact}` : f.impact} pts
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={`h-full rounded-full ${isPositive ? 'bg-rose-500/80' : 'bg-emerald-400/80'}`}
                            style={{ width: `${barW}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </GlassCard>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
