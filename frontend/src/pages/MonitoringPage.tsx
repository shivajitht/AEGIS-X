import React, { useMemo, useState } from 'react';
import { Activity, Pause, Play, RefreshCw, Zap } from 'lucide-react';
import { useSystem } from '../contexts/SystemContext';
import { api } from '../services/api';
import { GlassCard, SECTOR_META, SectionHeader, SectorBadge, StatusBadge } from '../components/UI';
import type { Sector } from '../types';

export const MonitoringPage: React.FC = () => {
  const {
    nodes,
    feedRunning,
    setFeedRunning,
    refreshGraph,
    setSelectedNodeId,
    globalSearch,
    pushToast,
  } = useSystem();
  const [sector, setSector] = useState<'all' | Sector>('all');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    const q = globalSearch.toLowerCase();
    return nodes.filter((n) => {
      if (sector !== 'all' && n.sector !== sector) return false;
      if (statusFilter !== 'ALL' && n.status !== statusFilter) return false;
      if (q && !n.name.toLowerCase().includes(q) && !n.code.toLowerCase().includes(q) && !n.district.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [nodes, sector, statusFilter, globalSearch]);

  const handleTick = async () => {
    setBusy(true);
    try {
      await api.triggerTick();
      await refreshGraph();
      pushToast('success', 'Generated synthetic telemetry tick for all 22 assets.');
    } catch (err: any) {
      pushToast('error', err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSpike = async (nodeId: number, code: string) => {
    try {
      await api.triggerTick(nodeId, 1.85);
      await refreshGraph();
      pushToast('warning', `Injected synthetic load/pressure anomaly at ${code}.`);
    } catch (err: any) {
      pushToast('error', err.message);
    }
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Infrastructure Monitoring"
        badge="Simulated Telemetry"
        subtitle="Real-time synthetic sensor generation across Power, Water, Healthcare, Transportation, and Emergency Services."
        actions={
          <>
            <button
              onClick={() => setFeedRunning(!feedRunning)}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                feedRunning
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                  : 'border-amber-400/40 bg-amber-500/15 text-amber-200'
              }`}
            >
              {feedRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {feedRunning ? 'Pause Feed' : 'Resume Feed'}
            </button>
            <button
              onClick={handleTick}
              disabled={busy}
              className="flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
              Tick Now
            </button>
          </>
        }
      />

      {/* Sector summary tiles */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {(['power', 'water', 'healthcare', 'transport', 'emergency'] as Sector[]).map((sec) => {
          const m = SECTOR_META[sec];
          const Icon = m.icon;
          const items = nodes.filter((n) => n.sector === sec);
          const avgH = items.length ? items.reduce((a, b) => a + b.health_score, 0) / items.length : 0;
          const avgL = items.length ? items.reduce((a, b) => a + b.load_pct, 0) / items.length : 0;
          return (
            <GlassCard
              key={sec}
              hover
              onClick={() => setSector(sector === sec ? 'all' : sec)}
              className={sector === sec ? 'border-cyan-400/60 shadow-glow' : ''}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-200">{m.short}</span>
                <Icon className="h-4 w-4" style={{ color: m.color }} />
              </div>
              <div className="mt-2 font-mono text-xl font-bold text-white tabular-nums">{avgH.toFixed(1)}%</div>
              <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
                <span>{items.length} assets</span>
                <span>Load {avgL.toFixed(0)}%</span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div className="h-full rounded-full" style={{ width: `${avgH}%`, backgroundColor: m.color }} />
              </div>
            </GlassCard>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {['ALL', 'NORMAL', 'WARNING', 'CRITICAL', 'RECOVERY'].map((st) => (
          <button
            key={st}
            onClick={() => setStatusFilter(st)}
            className={`rounded-lg border px-3 py-1 text-xs font-medium transition ${
              statusFilter === st
                ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                : 'border-slate-700 bg-slate-900/60 text-slate-400 hover:text-white'
            }`}
          >
            {st}
          </button>
        ))}
        <span className="ml-auto flex items-center gap-1 font-mono text-[11px] text-slate-400">
          <Activity className="h-3.5 w-3.5 text-cyan-400" />
          Showing {filtered.length} of {nodes.length} nodes
        </span>
      </div>

      {/* Table */}
      <GlassCard className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-cyan-500/15 bg-slate-950/60 font-mono text-[10px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">Asset</th>
                <th className="px-3 py-3">Sector</th>
                <th className="px-3 py-3">District</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Health</th>
                <th className="px-3 py-3 text-right">Load</th>
                <th className="px-3 py-3 text-right">Backup</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.map((n) => (
                <tr key={n.id} className="transition hover:bg-cyan-500/5">
                  <td className="px-4 py-2.5">
                    <button
                      onClick={() => setSelectedNodeId(n.id)}
                      className="text-left hover:text-cyan-300"
                    >
                      <div className="font-mono text-[11px] font-bold text-cyan-300">{n.code}</div>
                      <div className="font-medium text-slate-100">{n.name}</div>
                    </button>
                  </td>
                  <td className="px-3 py-2.5">
                    <SectorBadge sector={n.sector} />
                  </td>
                  <td className="px-3 py-2.5 text-slate-400">{n.district}</td>
                  <td className="px-3 py-2.5">
                    <StatusBadge status={n.status} />
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono font-semibold text-emerald-300 tabular-nums">
                    {n.health_score.toFixed(1)}%
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-slate-200 tabular-nums">
                    {n.load_pct.toFixed(1)}%
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-sky-300 tabular-nums">
                    {n.backup_capacity_pct.toFixed(0)}%
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="flex justify-end gap-1.5">
                      <button
                        onClick={() => handleSpike(n.id, n.code)}
                        className="inline-flex items-center gap-1 rounded border border-amber-400/35 bg-amber-500/10 px-2 py-1 text-[10px] font-semibold text-amber-200 hover:bg-amber-500/20"
                      >
                        <Zap className="h-3 w-3" />
                        Spike
                      </button>
                      <button
                        onClick={() => setSelectedNodeId(n.id)}
                        className="rounded border border-cyan-500/30 bg-cyan-500/10 px-2 py-1 text-[10px] font-semibold text-cyan-200 hover:bg-cyan-500/20"
                      >
                        Inspect
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  );
};
