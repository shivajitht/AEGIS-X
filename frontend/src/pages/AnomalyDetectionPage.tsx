import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Play, XCircle } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../services/api';
import { useSystem } from '../contexts/SystemContext';
import { soundEngine } from '../audio/soundEngine';
import type { AnomalyItem } from '../types';
import {
  EmptyState,
  GlassCard,
  LoadingState,
  SectionHeader,
  SectorBadge,
  SeverityBadge,
} from '../components/UI';

export const AnomalyDetectionPage: React.FC = () => {
  const { setSelectedNodeId, pushToast } = useSystem();
  const [items, setItems] = useState<AnomalyItem[]>([]);
  const [disclaimer, setDisclaimer] = useState('');
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [severity, setSeverity] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [zThreshold, setZThreshold] = useState(2.2);
  const [contamination, setContamination] = useState(0.1);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getAnomalies(severity, statusFilter);
      setItems(res.items);
      setDisclaimer(res.disclaimer);
    } catch (err: any) {
      pushToast('error', err.message);
    } finally {
      setLoading(false);
    }
  }, [severity, statusFilter, pushToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleRun = async () => {
    setRunning(true);
    soundEngine.play('scan');
    try {
      const res = await api.runAnomalyDetection(contamination, zThreshold);
      pushToast(
        'success',
        `Scan complete (${res.engine}): ${res.new_anomalies_found} new anomalies across ${res.analyzed_nodes} nodes.`
      );
      await load();
    } catch (err: any) {
      pushToast('error', err.message);
    } finally {
      setRunning(false);
    }
  };

  const handleStatus = async (id: number, status: 'ACKNOWLEDGED' | 'DISMISSED') => {
    try {
      await api.updateAnomalyStatus(id, status);
      pushToast('info', `Anomaly marked as ${status.toLowerCase()}.`);
      await load();
    } catch (err: any) {
      pushToast('error', err.message);
    }
  };

  const chartData = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map((sev) => ({
    name: sev,
    count: items.filter((i) => i.severity === sev).length,
    color: sev === 'CRITICAL' ? '#F43F5E' : sev === 'HIGH' ? '#F97316' : sev === 'MEDIUM' ? '#F59E0B' : '#38BDF8',
  }));

  return (
    <div className="space-y-5">
      <SectionHeader
        title="AI Anomaly Detection"
        badge="IsolationForest + Z-Score"
        subtitle="Hybrid unsupervised machine learning and statistical residual analysis over simulated infrastructure readings."
        actions={
          <button
            onClick={handleRun}
            disabled={running}
            className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-orange-600 px-3.5 py-2 text-xs font-semibold text-white shadow-glow-amber transition hover:from-amber-400 hover:to-orange-500 disabled:opacity-60"
          >
            <Play className="h-3.5 w-3.5" />
            {running ? 'Scanning...' : 'Run ML Detection'}
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <GlassCard className="lg:col-span-2">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <div className="flex justify-between text-xs text-slate-300">
                <span>Z-Score Sensitivity Threshold</span>
                <span className="font-mono text-cyan-300">{zThreshold.toFixed(1)}σ</span>
              </div>
              <input
                type="range"
                min="1.5"
                max="4.0"
                step="0.1"
                value={zThreshold}
                onChange={(e) => setZThreshold(parseFloat(e.target.value))}
                className="mt-2 w-full accent-cyan-400"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs text-slate-300">
                <span>IsolationForest Contamination</span>
                <span className="font-mono text-cyan-300">{(contamination * 100).toFixed(0)}%</span>
              </div>
              <input
                type="range"
                min="0.04"
                max="0.3"
                step="0.02"
                value={contamination}
                onChange={(e) => setContamination(parseFloat(e.target.value))}
                className="mt-2 w-full accent-amber-400"
              />
            </div>
          </div>
          {disclaimer && (
            <div className="mt-3 rounded-lg border border-amber-500/25 bg-amber-500/5 px-3 py-2 text-[11px] text-amber-200/90">
              {disclaimer}
            </div>
          )}
        </GlassCard>

        <GlassCard>
          <div className="mb-2 text-xs font-semibold text-slate-200">Severity Distribution</div>
          <div className="h-28 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 4, right: 8, left: -24, bottom: 0 }}>
                <CartesianGrid stroke="rgba(56,189,248,0.08)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#94A3B8', fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fill: '#64748B', fontSize: 10 }} />
                <Tooltip contentStyle={{ backgroundColor: '#060D1F', borderColor: '#22D3EE44', fontSize: 11 }} />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {chartData.map((d, i) => (
                    <Cell key={i} fill={d.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map((s) => (
          <button
            key={s}
            onClick={() => setSeverity(s)}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              severity === s ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200' : 'border-slate-700 bg-slate-900/60 text-slate-400'
            }`}
          >
            {s}
          </button>
        ))}
        <span className="mx-1 text-slate-600">|</span>
        {['ALL', 'DETECTED', 'ACKNOWLEDGED', 'DISMISSED'].map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              statusFilter === s ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200' : 'border-slate-700 bg-slate-900/60 text-slate-400'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingState message="Analyzing anomaly records..." />
      ) : items.length === 0 ? (
        <EmptyState
          title="No Matching Anomalies"
          description="Try adjusting your severity/status filter or run a new ML detection scan."
        />
      ) : (
        <div className="space-y-3">
          {items.map((a) => (
            <GlassCard key={a.id} className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-400" />
                  <button
                    onClick={() => setSelectedNodeId(a.node_id)}
                    className="font-mono text-xs font-bold text-cyan-300 hover:underline"
                  >
                    {a.node_code} · {a.node_name}
                  </button>
                  <SectorBadge sector={a.sector} />
                  <SeverityBadge severity={a.severity} />
                  <span className="rounded border border-slate-700 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                    {a.status}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-slate-300">{a.explanation}</p>
                <div className="flex flex-wrap gap-4 font-mono text-[11px] text-slate-400">
                  <span>Observed: <b className="text-white">{a.observed_value}%</b></span>
                  <span>Expected: <b className="text-slate-200">{a.expected_value}%</b></span>
                  <span>Z-Score: <b className="text-amber-300">{a.z_score > 0 ? `+${a.z_score}` : a.z_score}</b></span>
                  <span>Outlier Score: <b className="text-cyan-300">{a.iforest_score.toFixed(3)}</b></span>
                </div>
              </div>
              {a.status === 'DETECTED' && (
                <div className="flex shrink-0 gap-2">
                  <button
                    onClick={() => handleStatus(a.id, 'ACKNOWLEDGED')}
                    className="flex items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Acknowledge
                  </button>
                  <button
                    onClick={() => handleStatus(a.id, 'DISMISSED')}
                    className="flex items-center gap-1 rounded-lg border border-slate-600 bg-slate-800/70 px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 hover:bg-slate-700"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Dismiss
                  </button>
                </div>
              )}
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  );
};
