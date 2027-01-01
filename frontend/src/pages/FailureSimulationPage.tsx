import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertOctagon,
  FileDown,
  GitCompare,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  SkipForward,
  Trash2,
  Box,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../services/api';
import { useSystem } from '../contexts/SystemContext';
import { soundEngine } from '../audio/soundEngine';
import type { SimulationRun } from '../types';
import { DigitalTwin3D } from '../digital-twin/DigitalTwin3D';
import {
  ConfirmModal,
  GlassCard,
  LoadingState,
  SECTOR_META,
  SectionHeader,
  StatusBadge,
} from '../components/UI';

export const FailureSimulationPage: React.FC = () => {
  const {
    nodes,
    edges,
    selectedNodeId,
    setSelectedNodeId,
    reducedMotion,
    activeSimulation,
    setActiveSimulation,
    simStepIndex,
    setSimStepIndex,
    setActivePage,
    pushToast,
  } = useSystem();

  const [history, setHistory] = useState<SimulationRun[]>([]);
  const [compareId, setCompareId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [comparing, setComparing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<number | null>(null);

  const [name, setName] = useState('Grid Hub Alpha Peak Failure');
  const [initNodeId, setInitNodeId] = useState<number>(0);
  const [severity, setSeverity] = useState(0.85);
  const [recoveryEnabled, setRecoveryEnabled] = useState(true);

  useEffect(() => {
    if (nodes.length > 0 && initNodeId === 0) {
      const pwr2 = nodes.find((n) => n.code === 'PWR-02') || nodes[0];
      setInitNodeId(pwr2.id);
    }
  }, [nodes, initNodeId]);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getSimulations();
      setHistory(res.items);
      if (res.items.length > 0 && !activeSimulation) {
        setActiveSimulation(res.items[0]);
        setSimStepIndex(0);
      }
    } catch (err: any) {
      pushToast('error', err.message);
    } finally {
      setLoading(false);
    }
  }, [activeSimulation, setActiveSimulation, setSimStepIndex, pushToast]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  // Playback timer
  useEffect(() => {
    if (!playing || !activeSimulation) return;
    if (simStepIndex >= activeSimulation.timeline.length - 1) {
      setPlaying(false);
      return;
    }
    const id = window.setTimeout(() => {
      setSimStepIndex((prev) => Math.min(activeSimulation.timeline.length - 1, prev + 1));
    }, 1250);
    return () => window.clearTimeout(id);
  }, [playing, activeSimulation, simStepIndex, setSimStepIndex]);

  const handleRun = async () => {
    if (!initNodeId) return;
    setRunning(true);
    setPlaying(false);
    soundEngine.play('scan');
    try {
      const sim = await api.runSimulation({
        name: name.trim() || 'Cascade Stress Scenario',
        initial_node_id: initNodeId,
        severity,
        recovery_enabled: recoveryEnabled,
        max_steps: 8,
      });
      setActiveSimulation(sim);
      setSimStepIndex(0);
      setHistory((prev) => [sim, ...prev]);
      setPlaying(true);
      pushToast('warning', `Simulation executed: ${sim.total_affected} nodes impacted.`);
    } catch (err: any) {
      pushToast('error', err.message);
    } finally {
      setRunning(false);
    }
  };

  const handleCompareMitigation = async () => {
    if (!initNodeId) return;
    setComparing(true);
    setPlaying(false);
    soundEngine.play('scan');
    try {
      const baseName = name.trim() || 'Cascade Stress Scenario';
      const [unmitigated, mitigated] = await Promise.all([
        api.runSimulation({
          name: `${baseName} (No Recovery)`,
          initial_node_id: initNodeId,
          severity,
          recovery_enabled: false,
          max_steps: 8,
        }),
        api.runSimulation({
          name: `${baseName} (With Failover)`,
          initial_node_id: initNodeId,
          severity,
          recovery_enabled: true,
          max_steps: 8,
        }),
      ]);
      setActiveSimulation(mitigated);
      setCompareId(unmitigated.id);
      setSimStepIndex(0);
      setHistory((prev) => [mitigated, unmitigated, ...prev]);
      setPlaying(true);
      const savedCrit = Math.max(0, unmitigated.critical_affected - mitigated.critical_affected);
      pushToast('success', `Mitigation comparison ready: failover prevented ${savedCrit} peak critical state(s).`);
    } catch (err: any) {
      pushToast('error', err.message);
    } finally {
      setComparing(false);
    }
  };

  const handleExportPdf = async () => {
    if (!activeSimulation) return;
    setExporting(true);
    try {
      const rep = await api.generateReport({
        title: `Simulation Report: ${activeSimulation.name}`,
        report_type: 'simulation_brief',
        include_simulation_id: activeSimulation.id,
      });
      await api.downloadReportBlob(rep.id, `${rep.report_code}.pdf`);
      pushToast('success', `PDF report exported: ${rep.report_code}.pdf`);
    } catch (err: any) {
      pushToast('error', err.message);
    } finally {
      setExporting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.deleteSimulation(deleteTarget);
      const next = history.filter((h) => h.id !== deleteTarget);
      setHistory(next);
      if (activeSimulation?.id === deleteTarget) {
        setActiveSimulation(next[0] || null);
        setSimStepIndex(0);
      }
      pushToast('info', 'Simulation run removed.');
    } catch (err: any) {
      pushToast('error', err.message);
    } finally {
      setDeleteTarget(null);
    }
  };

  const stepData = activeSimulation?.timeline[simStepIndex] || null;
  const compareSim = history.find((h) => h.id === compareId) || null;
  const sectorData = activeSimulation
    ? Object.entries(activeSimulation.sector_impact).map(([sec, val]) => ({
        name: SECTOR_META[sec as keyof typeof SECTOR_META]?.short || sec,
        affected: val.affected,
        avgDrop: val.avg_drop,
        compareDrop: compareSim?.sector_impact[sec]?.avg_drop ?? 0,
      }))
    : [];

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Cascading Failure Simulation"
        badge="Graph Propagation Engine"
        subtitle="Simulate weighted multi-sector failures, backup capacity buffering, and automated recovery synced live to the 3D Digital Twin."
      />

      {/* Config + 3D viewport */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <GlassCard className="space-y-4">
          <div className="flex items-center gap-2 font-display text-sm font-semibold text-white">
            <AlertOctagon className="h-4 w-4 text-rose-400" />
            Scenario Configuration
          </div>

          <div>
            <label className="mb-1 block text-[11px] text-slate-400">Scenario Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-cyan-500/25 bg-slate-950/70 px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] text-slate-400">Initial Failing Asset</label>
            <select
              value={initNodeId}
              onChange={(e) => setInitNodeId(Number(e.target.value))}
              className="w-full rounded-lg border border-cyan-500/25 bg-slate-950/70 px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
            >
              {nodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.code} — {n.name} ({n.sector})
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex justify-between text-xs text-slate-300">
              <span>Disruption Severity</span>
              <span className="font-mono font-bold text-rose-300">{Math.round(severity * 100)}%</span>
            </div>
            <input
              type="range"
              min="0.25"
              max="1.0"
              step="0.05"
              value={severity}
              onChange={(e) => setSeverity(parseFloat(e.target.value))}
              className="mt-2 w-full accent-rose-500"
            />
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-800 bg-slate-950/50 px-3 py-2 text-xs text-slate-200">
            <span>Automated Recovery & Failover</span>
            <input
              type="checkbox"
              checked={recoveryEnabled}
              onChange={(e) => setRecoveryEnabled(e.target.checked)}
              className="h-4 w-4 accent-cyan-400"
            />
          </label>

          <button
            onClick={handleRun}
            disabled={running || comparing}
            className="w-full rounded-lg bg-gradient-to-r from-rose-600 to-orange-600 px-4 py-2.5 text-sm font-semibold text-white shadow-glow-red transition hover:from-rose-500 hover:to-orange-500 disabled:opacity-60"
          >
            {running ? 'Propagating Cascade...' : 'Execute Cascade Simulation'}
          </button>

          <button
            onClick={handleCompareMitigation}
            disabled={running || comparing}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-cyan-400/45 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-100 transition hover:bg-cyan-500/25 disabled:opacity-60"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-cyan-300" />
            {comparing ? 'Comparing Strategies...' : 'Compare With vs. Without Recovery'}
          </button>

          {activeSimulation && (
            <div className="space-y-2 rounded-lg border border-cyan-500/20 bg-slate-950/60 p-3 text-xs text-slate-300">
              <div className="font-semibold text-cyan-300">{activeSimulation.name}</div>
              <p className="leading-relaxed text-slate-400">{activeSimulation.summary}</p>
              <button
                onClick={handleExportPdf}
                disabled={exporting}
                className="flex w-full items-center justify-center gap-1.5 rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-60"
              >
                <FileDown className="h-3.5 w-3.5" />
                {exporting ? 'Generating PDF...' : 'Export Simulation PDF Report'}
              </button>
            </div>
          )}
        </GlassCard>

        <GlassCard className="flex flex-col p-3 xl:col-span-2">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
            <div>
              <div className="font-display text-sm font-semibold text-white">
                Synchronized 3D Cascade View
                {stepData && <span className="ml-2 font-mono text-xs text-cyan-300">{stepData.time_label}</span>}
              </div>
              <div className="text-[11px] text-slate-400">
                Red = Critical · Amber = Warning · Blue = Recovery · Green = Nominal
              </div>
            </div>
            <button
              onClick={() => setActivePage('twin')}
              className="flex items-center gap-1 rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-[11px] text-cyan-200 hover:bg-cyan-500/20"
            >
              <Box className="h-3.5 w-3.5" />
              Fullscreen Twin
            </button>
          </div>

          <div className="h-[380px] w-full overflow-hidden rounded-xl border border-cyan-500/15 xl:h-[420px]">
            <DigitalTwin3D
              nodes={nodes}
              edges={edges}
              selectedNodeId={selectedNodeId}
              onSelectNode={(id) => setSelectedNodeId(id || null)}
              statusOverrides={stepData?.node_statuses || null}
              healthOverrides={stepData?.node_healths || null}
              overlayMode={activeSimulation ? 'simulation' : 'health'}
              connectionLevel="standard"
              compact
              reducedMotion={reducedMotion}
              showLabels={false}
            />
          </div>

          {/* Playback controls */}
          {activeSimulation && (
            <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2">
              <button
                onClick={() => {
                  setSimStepIndex(0);
                  setPlaying(true);
                }}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-700 text-slate-300 hover:border-cyan-400/50 hover:text-cyan-200"
                title="Restart simulation playback"
                aria-label="Restart simulation playback"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setPlaying(!playing)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/30"
                title={playing ? 'Pause' : simStepIndex > 0 ? 'Resume' : 'Play'}
                aria-label={playing ? 'Pause simulation' : 'Play or resume simulation'}
              >
                {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </button>
              <button
                onClick={() => setSimStepIndex(Math.min(activeSimulation.timeline.length - 1, simStepIndex + 1))}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-700 text-slate-300 hover:border-cyan-400/50"
                title="Next step"
              >
                <SkipForward className="h-3.5 w-3.5" />
              </button>
              <input
                type="range"
                min={0}
                max={Math.max(0, activeSimulation.timeline.length - 1)}
                value={simStepIndex}
                onChange={(e) => {
                  setPlaying(false);
                  setSimStepIndex(Number(e.target.value));
                }}
                className="flex-1 accent-cyan-400"
              />
              <span className="font-mono text-xs text-slate-300">
                Step {simStepIndex} / {activeSimulation.timeline.length - 1}
              </span>
              {stepData && (
                <div className="flex gap-2 font-mono text-[11px]">
                  <span className="text-slate-300">{activeSimulation.total_affected} Aff</span>
                  <span className="text-rose-400">{stepData.active_critical}C</span>
                  <span className="text-amber-400">{stepData.active_warning}W</span>
                  <span className="text-sky-400">{stepData.active_recovery}R</span>
                </div>
              )}
            </div>
          )}
        </GlassCard>
      </div>

      {/* Event log + sector impact comparison */}
      {loading ? (
        <LoadingState />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <GlassCard>
            <div className="mb-3 font-display text-sm font-semibold text-white">
              Timeline Events — {stepData?.time_label || 'Select a scenario'}
            </div>
            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {stepData && stepData.events.length > 0 ? (
                stepData.events.map((ev, idx) => (
                  <div key={idx} className="rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-cyan-300">
                        {ev.node_code} · {ev.action.replace('_', ' ')}
                      </span>
                      <StatusBadge status={ev.status} />
                    </div>
                    <p className="mt-1 text-slate-300">{ev.detail}</p>
                  </div>
                ))
              ) : (
                <div className="py-8 text-center text-xs text-slate-500">
                  No new propagation events in this step. Scrub the timeline slider to inspect impacts.
                </div>
              )}
            </div>
          </GlassCard>

          <GlassCard>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-display text-sm font-semibold text-white">
                <GitCompare className="h-4 w-4 text-cyan-400" />
                Sector Avg Health Drop (%)
              </div>
              <select
                value={compareId ?? ''}
                onChange={(e) => setCompareId(e.target.value ? Number(e.target.value) : null)}
                className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-200"
              >
                <option value="">No comparison</option>
                {history
                  .filter((h) => h.id !== activeSimulation?.id)
                  .map((h) => (
                    <option key={h.id} value={h.id}>
                      vs. {h.name}
                    </option>
                  ))}
              </select>
            </div>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sectorData} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(56,189,248,0.08)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#64748B', fontSize: 10 }} />
                  <Tooltip contentStyle={{ backgroundColor: '#060D1F', borderColor: '#22D3EE44', fontSize: 11 }} />
                  <Bar dataKey="avgDrop" name="Active Scenario Drop" fill="#F43F5E" radius={[4, 4, 0, 0]} />
                  {compareSim && <Bar dataKey="compareDrop" name="Comparison Drop" fill="#38BDF8" radius={[4, 4, 0, 0]} />}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </GlassCard>
        </div>
      )}

      {/* Saved scenario history */}
      <GlassCard>
        <div className="mb-3 font-display text-sm font-semibold text-white">Saved Simulation Runs ({history.length})</div>
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3">
          {history.map((run) => (
            <div
              key={run.id}
              onClick={() => {
                setActiveSimulation(run);
                setSimStepIndex(0);
                setPlaying(false);
              }}
              className={`cursor-pointer rounded-xl border p-3 transition ${
                activeSimulation?.id === run.id
                  ? 'border-cyan-400/60 bg-cyan-500/10'
                  : 'border-slate-800 bg-slate-950/50 hover:border-cyan-500/35'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-white">{run.name}</div>
                  <div className="truncate text-[10px] text-slate-400">{run.initial_node_name}</div>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setDeleteTarget(run.id);
                  }}
                  className="text-slate-500 hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="mt-2 flex items-center gap-3 font-mono text-[11px] text-slate-300">
                <span>{run.total_affected} affected</span>
                <span className="text-rose-300">{run.critical_affected} critical</span>
                <span className="text-amber-300">Peak {run.peak_risk_score}</span>
              </div>
            </div>
          ))}
        </div>
      </GlassCard>

      <ConfirmModal
        open={deleteTarget !== null}
        title="Delete Simulation Run?"
        description="This removes the saved simulation timeline from the local database."
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
