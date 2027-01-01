import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  Camera,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Eye,
  EyeOff,
  GitBranch,
  Layers,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Tag,
  TrainFront,
  Zap,
} from 'lucide-react';
import { api } from '../services/api';
import { useSystem } from '../contexts/SystemContext';
import { DigitalTwin3D } from '../digital-twin/DigitalTwin3D';
import {
  CAMERA_PRESETS,
  type CameraPresetKey,
  type ConnectionLevel,
  type TwinLayerMode,
  type TwinOverlayMode,
} from '../digital-twin/metroLayout';
import { GlassCard, SectionHeader } from '../components/UI';

const OVERLAY_MODES: { key: TwinOverlayMode; label: string; icon: React.FC<{ className?: string }> }[] = [
  { key: 'health', label: 'Health', icon: Activity },
  { key: 'risk', label: 'Risk Map', icon: ShieldAlert },
  { key: 'dependency', label: 'Dependencies', icon: GitBranch },
  { key: 'simulation', label: 'Simulation', icon: AlertOctagon },
  { key: 'power', label: 'Power Net', icon: Zap },
  { key: 'water', label: 'Water Net', icon: Droplets },
  { key: 'transport', label: 'Transport', icon: TrainFront },
  { key: 'emergency', label: 'Emergency', icon: ShieldCheck },
];

const LAYER_MODES: { key: TwinLayerMode; label: string }[] = [
  { key: 'surface', label: 'Surface' },
  { key: 'underground', label: 'Underground' },
  { key: 'combined', label: 'Combined' },
];

export const DigitalTwinPage: React.FC = () => {
  const {
    nodes,
    edges,
    selectedNodeId,
    setSelectedNodeId,
    reducedMotion,
    activeSimulation,
    simStepIndex,
    setSimStepIndex,
    setActiveSimulation,
    simNodeStatusOverrides,
    pushToast,
  } = useSystem();

  const [overlayMode, setOverlayMode] = useState<TwinOverlayMode>('health');
  const [layerMode, setLayerMode] = useState<TwinLayerMode>('surface');
  const [connectionLevel, setConnectionLevel] = useState<ConnectionLevel>('standard');
  const [showLabels, setShowLabels] = useState(true);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetKey | null>(null);
  const [cameraPresetToken, setCameraPresetToken] = useState(0);
  const [playingSim, setPlayingSim] = useState(false);
  const presetStripRef = useRef<HTMLDivElement>(null);
  const assetStripRef = useRef<HTMLDivElement>(null);

  const scrollStrip = (ref: React.RefObject<HTMLDivElement | null>, dir: -1 | 1) => {
    const el = ref.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const step = Math.max(280, Math.round(el.clientWidth * 0.78));
    let target = el.scrollLeft + dir * step;
    if (dir > 0 && target >= maxScroll - 96) target = maxScroll;
    if (dir < 0 && target <= 96) target = 0;
    el.scrollTo({ left: Math.max(0, Math.min(maxScroll, target)), behavior: 'smooth' });
  };

  // Real backend risk scores & SPOF sets for Risk Map overlay
  const [riskScores, setRiskScores] = useState<Record<string, number>>({});
  const [spofCodes, setSpofCodes] = useState<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [predRes, vulnRes] = await Promise.all([api.getPredictions(24), api.getVulnerability()]);
        if (cancelled) return;
        const rMap: Record<string, number> = {};
        predRes.items.forEach((p) => {
          rMap[p.node_code] = p.risk_score;
        });
        // Merge vulnerability score if no prediction exists
        vulnRes.nodes.forEach((v) => {
          if (rMap[v.code] === undefined) rMap[v.code] = v.vulnerability_score;
        });
        setRiskScores(rMap);
        setSpofCodes(new Set(vulnRes.single_points_of_failure.map((s) => s.code)));
      } catch {
        // leave empty cleanly if backend unavailable
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [nodes.length]);

  // Auto-switch to simulation overlay when a simulation runs
  useEffect(() => {
    if (activeSimulation) setOverlayMode('simulation');
  }, [activeSimulation]);

  // Playback timer for inline simulation scrubber
  useEffect(() => {
    if (!playingSim || !activeSimulation) return;
    const total = activeSimulation.timeline.length;
    if (total <= 1 || simStepIndex + 1 >= total) {
      setPlayingSim(false);
      return;
    }
    const id = window.setTimeout(() => {
      setSimStepIndex((prev) => Math.min(total - 1, prev + 1));
    }, 1250);
    return () => window.clearTimeout(id);
  }, [playingSim, activeSimulation, simStepIndex, setSimStepIndex]);

  const currentStep = activeSimulation?.timeline[simStepIndex] || null;

  const triggerPreset = (key: CameraPresetKey) => {
    if (key === 'underground') setLayerMode('underground');
    else if (layerMode === 'underground') setLayerMode('surface');
    setCameraPreset(key);
    setCameraPresetToken((v) => v + 1);
  };

  const handleQuickSim = async () => {
    const targetNode =
      (selectedNodeId && nodes.find((n) => n.id === selectedNodeId)) ||
      nodes.find((n) => n.code === 'PWR-02') ||
      nodes[0];
    if (!targetNode) return;
    try {
      const sim = await api.runSimulation({
        name: `Twin Cascade: ${targetNode.code}`,
        initial_node_id: targetNode.id,
        severity: 0.85,
        recovery_enabled: true,
        max_steps: 8,
      });
      setActiveSimulation(sim);
      setSimStepIndex(0);
      setOverlayMode('simulation');
      setPlayingSim(true);
      pushToast('warning', `Cascade simulation launched on ${targetNode.code} (${sim.total_affected} affected).`);
    } catch (err: any) {
      pushToast('error', err.message);
    }
  };

  const visibleSummary = useMemo(() => {
    const crit = nodes.filter((n) => (simNodeStatusOverrides?.[n.code] || n.status) === 'CRITICAL').length;
    const warn = nodes.filter((n) => (simNodeStatusOverrides?.[n.code] || n.status) === 'WARNING').length;
    return `${nodes.length} Assets · ${edges.length} Links · ${spofCodes.size} SPOFs · ${crit} CRIT / ${warn} WARN`;
  }, [nodes, edges, spofCodes, simNodeStatusOverrides]);

  return (
    <div
      className={`flex min-h-[580px] h-[calc(100vh-5.5rem)] flex-col gap-2 transition-[padding] duration-200 ${
        selectedNodeId ? 'lg:pr-[348px] 2xl:pr-[388px]' : ''
      }`}
    >
      <SectionHeader
        title="City-Scale 3D Digital Twin"
        badge={activeSimulation ? `Sim Sync: ${currentStep?.time_label || 'T+0'}` : visibleSummary}
        subtitle="Unified metropolitan critical infrastructure twin with surface & subterranean utility layers, 8 intelligence overlays, and live cascading simulations."
        actions={
          <>
            <button
              onClick={handleQuickSim}
              className="flex items-center gap-1.5 rounded-lg border border-rose-400/45 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
            >
              <AlertOctagon className="h-3.5 w-3.5" />
              Run Failure Sim
            </button>
            <button
              onClick={() => setShowLabels(!showLabels)}
              className="flex items-center gap-1.5 rounded-lg border border-cyan-500/25 bg-slate-900/70 px-3 py-1.5 text-xs text-slate-200 hover:border-cyan-400/50"
            >
              {showLabels ? <Eye className="h-3.5 w-3.5 text-cyan-400" /> : <EyeOff className="h-3.5 w-3.5" />}
              Labels
            </button>
            {activeSimulation && (
              <button
                onClick={() => {
                  setPlayingSim(false);
                  setActiveSimulation(null);
                  setOverlayMode('health');
                }}
                className="flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Exit Sim
              </button>
            )}
          </>
        }
      />

      {/* Row 1: 8 Intelligence Overlays + 3 Layer Modes */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {OVERLAY_MODES.map((m) => {
            const Icon = m.icon;
            const active = overlayMode === m.key;
            return (
              <button
                key={m.key}
                onClick={() => setOverlayMode(m.key)}
                className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                  active
                    ? 'border-cyan-300 bg-cyan-500/25 text-white shadow-glow'
                    : 'border-slate-700/80 bg-slate-900/65 text-slate-300 hover:border-cyan-400/50 hover:text-white'
                }`}
              >
                <Icon className="h-3 w-3" />
                {m.label}
              </button>
            );
          })}
        </div>

        {/* Terrain Layer + Connection Visibility Level */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-0.5 rounded-full border border-cyan-500/25 bg-[#020c1e]/80 p-0.5">
            {(['minimal', 'standard', 'detailed'] as ConnectionLevel[]).map((lvl) => (
              <button
                key={lvl}
                onClick={() => setConnectionLevel(lvl)}
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize transition ${
                  connectionLevel === lvl ? 'bg-blue-500/35 text-blue-100' : 'text-slate-400 hover:text-white'
                }`}
                title="Connection line visibility level"
              >
                {lvl}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1 rounded-full border border-cyan-500/25 bg-[#020c1e]/80 p-0.5">
            <Layers className="ml-2 mr-1 h-3.5 w-3.5 text-cyan-400" />
            {LAYER_MODES.map((l) => (
              <button
                key={l.key}
                onClick={() => setLayerMode(l.key)}
                className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold transition ${
                  layerMode === l.key
                    ? 'bg-cyan-500/30 text-cyan-100'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main 3D Viewport */}
      <GlassCard className="relative flex-1 overflow-hidden p-1.5">
        <DigitalTwin3D
          nodes={nodes}
          edges={edges}
          selectedNodeId={selectedNodeId}
          onSelectNode={(id) => setSelectedNodeId(id || null)}
          statusOverrides={simNodeStatusOverrides}
          healthOverrides={currentStep?.node_healths || null}
          riskScores={riskScores}
          spofCodes={spofCodes}
          overlayMode={overlayMode}
          layerMode={layerMode}
          connectionLevel={connectionLevel}
          cameraPreset={cameraPreset}
          cameraPresetToken={cameraPresetToken}
          reducedMotion={reducedMotion}
          showLabels={showLabels}
          drawerDocked
        />
      </GlassCard>

      {/* Inline Simulation Timeline Scrubber (when active) */}
      {activeSimulation && currentStep && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-400/35 bg-rose-950/25 px-3 py-2 text-xs backdrop-blur ${
            selectedNodeId ? '' : 'pr-[180px]'
          }`}
        >
          <div className="flex items-center gap-2">
            <button
              onClick={() => setSimStepIndex(Math.max(0, simStepIndex - 1))}
              className="rounded border border-slate-700 bg-slate-900 p-1 text-slate-200 hover:border-cyan-400"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => setPlayingSim(!playingSim)}
              className="flex items-center gap-1 rounded border border-cyan-400/50 bg-cyan-500/20 px-2.5 py-1 font-mono text-[10.5px] font-semibold text-cyan-100"
            >
              {playingSim ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              {playingSim ? 'Pause' : 'Play'}
            </button>
            <button
              onClick={() => setSimStepIndex(Math.min(activeSimulation.timeline.length - 1, simStepIndex + 1))}
              className="rounded border border-slate-700 bg-slate-900 p-1 text-slate-200 hover:border-cyan-400"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
            <span className="font-mono text-[11px] font-bold text-rose-200">
              {currentStep.time_label} · {activeSimulation.name}
            </span>
          </div>
          <div className="flex items-center gap-3 font-mono text-[10.5px]">
            <span className="text-rose-300">CRIT: {currentStep.active_critical}</span>
            <span className="text-amber-300">WARN: {currentStep.active_warning}</span>
            <span className="text-sky-300">REC: {currentStep.active_recovery}</span>
          </div>
        </div>
      )}

      {/* Responsive Camera Presets + Quick Asset Selector (with scroll buttons & floating-button clearance) */}
      <div className="flex flex-col gap-1.5">
        {/* Row A: Camera Presets */}
        <div className="flex min-w-0 items-center gap-1.5">
          <div className="flex shrink-0 items-center gap-1 text-cyan-400">
            <Camera className="h-3.5 w-3.5" />
            <span className="hidden font-mono text-[9.5px] uppercase tracking-wider text-slate-400 xl:inline">Views</span>
          </div>
          <button
            onClick={() => scrollStrip(presetStripRef, -1)}
            className="shrink-0 rounded border border-slate-800 bg-slate-900/75 p-0.5 text-slate-400 hover:border-cyan-500/45 hover:text-cyan-200"
            title="Scroll camera presets left"
            aria-label="Scroll camera presets left"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <div
            ref={presetStripRef}
            className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto scroll-smooth pb-0.5 pr-3"
          >
            {(Object.keys(CAMERA_PRESETS) as CameraPresetKey[]).map((key) => (
              <button
                key={key}
                onClick={() => triggerPreset(key)}
                className={`shrink-0 rounded-md border px-2 py-0.5 font-mono text-[10px] transition ${
                  cameraPreset === key
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                    : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:border-cyan-500/40 hover:text-white'
                }`}
              >
                {CAMERA_PRESETS[key].label}
              </button>
            ))}
          </div>
          <button
            onClick={() => scrollStrip(presetStripRef, 1)}
            className="shrink-0 rounded border border-slate-800 bg-slate-900/75 p-0.5 text-slate-400 hover:border-cyan-500/45 hover:text-cyan-200"
            title="Scroll camera presets right"
            aria-label="Scroll camera presets right"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Row B: Asset Selector Chips (right clearance reserves room for Activate AEGIS-X button) */}
        <div className={`flex min-w-0 items-center gap-1.5 ${selectedNodeId ? '' : 'pr-[180px]'}`}>
          <div className="flex shrink-0 items-center gap-1 text-slate-500">
            <Tag className="h-3.5 w-3.5" />
            <span className="hidden font-mono text-[9.5px] uppercase tracking-wider text-slate-400 xl:inline">Assets</span>
          </div>
          <button
            onClick={() => scrollStrip(assetStripRef, -1)}
            className="shrink-0 rounded border border-slate-800 bg-slate-900/75 p-0.5 text-slate-400 hover:border-cyan-500/45 hover:text-cyan-200"
            title="Scroll asset chips left"
            aria-label="Scroll asset chips left"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <div
            ref={assetStripRef}
            className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto scroll-smooth pb-0.5 pr-3"
          >
            {nodes.map((n) => (
              <button
                key={n.id}
                onClick={() => setSelectedNodeId(n.id)}
                className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[9.5px] transition ${
                  selectedNodeId === n.id
                    ? 'border-cyan-400 bg-cyan-500/20 text-white'
                    : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:border-cyan-500/40 hover:text-white'
                }`}
              >
                {n.code}
              </button>
            ))}
          </div>
          <button
            onClick={() => scrollStrip(assetStripRef, 1)}
            className="shrink-0 rounded border border-slate-800 bg-slate-900/75 p-0.5 text-slate-400 hover:border-cyan-500/45 hover:text-cyan-200"
            title="Scroll asset chips right"
            aria-label="Scroll asset chips right"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
