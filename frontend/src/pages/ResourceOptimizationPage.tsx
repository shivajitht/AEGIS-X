import React, { useCallback, useEffect, useState } from 'react';
import { Sliders, Play } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../services/api';
import { useSystem } from '../contexts/SystemContext';
import type { OptimizationResponse } from '../types';
import { GlassCard, LoadingState, SectionHeader, SectorBadge, StatTile } from '../components/UI';

export const ResourceOptimizationPage: React.FC = () => {
  const { pushToast } = useSystem();
  const [surge, setSurge] = useState(20);
  const [reserveFloor, setReserveFloor] = useState(12);
  const [result, setResult] = useState<OptimizationResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const run = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.runOptimization({
        demand_surge_pct: surge,
        reserve_floor_pct: reserveFloor,
        priority_sectors: ['healthcare', 'emergency', 'water', 'power', 'transport'],
      });
      setResult(res);
    } catch (err: any) {
      pushToast('error', err.message);
    } finally {
      setLoading(false);
    }
  }, [surge, reserveFloor, pushToast]);

  useEffect(() => {
    run();
  }, [run]);

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Resource Optimization"
        badge={result?.solver || 'Linear Program'}
        subtitle="Balances simulated cross-sector capacity against demand surges using constrained priority optimization."
        actions={
          <button
            onClick={run}
            disabled={loading}
            className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-cyan-600 px-3.5 py-2 text-xs font-semibold text-white shadow-glow"
          >
            <Play className="h-3.5 w-3.5" />
            Optimize Allocation
          </button>
        }
      />

      <GlassCard>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div>
            <div className="flex justify-between text-xs text-slate-300">
              <span>Simulated Demand Surge</span>
              <span className="font-mono font-bold text-amber-300">+{surge}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="60"
              step="2"
              value={surge}
              onChange={(e) => setSurge(Number(e.target.value))}
              className="mt-2 w-full accent-amber-400"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs text-slate-300">
              <span>Emergency Reserve Floor</span>
              <span className="font-mono font-bold text-cyan-300">{reserveFloor}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="30"
              step="2"
              value={reserveFloor}
              onChange={(e) => setReserveFloor(Number(e.target.value))}
              className="mt-2 w-full accent-cyan-400"
            />
          </div>
        </div>
      </GlassCard>

      {loading && !result ? (
        <LoadingState message="Solving cross-sector allocation program..." />
      ) : result ? (
        <>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <StatTile label="Baseline Shortage" value={result.total_baseline_shortage.toFixed(1)} sublabel="Normalized units" icon={Sliders} accent="#F43F5E" />
            <StatTile label="Optimized Shortage" value={result.total_optimized_shortage.toFixed(1)} sublabel="Post-reallocation" icon={Sliders} accent="#22D3EE" />
            <StatTile label="Shortage Reduction" value={`${result.shortage_reduction_pct.toFixed(1)}%`} sublabel={result.solver} icon={Sliders} accent="#34D399" />
          </div>

          <GlassCard>
            <h3 className="mb-3 font-display text-sm font-semibold text-white">Demand vs Baseline vs Optimized Allocation</h3>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={result.sectors} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(56,189,248,0.08)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#64748B', fontSize: 10 }} />
                  <Tooltip contentStyle={{ backgroundColor: '#060D1F', borderColor: '#22D3EE44', fontSize: 11 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="demand_index" name="Surge Demand" fill="#F43F5E" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="baseline_allocation" name="Baseline Allocation" fill="#64748B" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="optimized_allocation" name="Optimized Allocation" fill="#22D3EE" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </GlassCard>

          <GlassCard className="overflow-hidden p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-cyan-500/15 bg-slate-950/60 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Sector</th>
                    <th className="px-3 py-3 text-right">Priority</th>
                    <th className="px-3 py-3 text-right">Demand</th>
                    <th className="px-3 py-3 text-right">Baseline Cov.</th>
                    <th className="px-3 py-3 text-right">Optimized Cov.</th>
                    <th className="px-3 py-3 text-right">Gain</th>
                    <th className="px-4 py-3 text-right">Utilization</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {result.sectors.map((s) => (
                    <tr key={s.sector} className="hover:bg-cyan-500/5">
                      <td className="px-4 py-2.5"><SectorBadge sector={s.sector} /> <span className="ml-1.5 text-slate-200">{s.label}</span></td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-300">{s.priority_weight.toFixed(2)}×</td>
                      <td className="px-3 py-2.5 text-right font-mono text-white">{s.demand_index.toFixed(1)}</td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-400">{s.baseline_coverage_pct.toFixed(1)}%</td>
                      <td className="px-3 py-2.5 text-right font-mono text-cyan-300">{s.optimized_coverage_pct.toFixed(1)}%</td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-emerald-300">
                        {s.gain_pct >= 0 ? `+${s.gain_pct.toFixed(1)}%` : `${s.gain_pct.toFixed(1)}%`}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-slate-300">{s.utilization_pct.toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </GlassCard>

          <div className="rounded-xl border border-cyan-500/20 bg-slate-950/60 px-4 py-2.5 text-xs text-slate-400">
            <strong className="text-cyan-300">Assumptions:</strong> {result.assumptions}
          </div>
        </>
      ) : null}
    </div>
  );
};
