import React, { useMemo, useState } from 'react';
import { Eye, EyeOff, RotateCcw, Tag } from 'lucide-react';
import { useSystem } from '../contexts/SystemContext';
import { DigitalTwin3D } from '../digital-twin/DigitalTwin3D';
import { GlassCard, SECTOR_META, SectionHeader } from '../components/UI';
import type { Sector } from '../types';

export const DigitalTwinPage: React.FC = () => {
  const {
    nodes,
    edges,
    selectedNodeId,
    setSelectedNodeId,
    reducedMotion,
    activeSimulation,
    simStepIndex,
    setActiveSimulation,
    simNodeStatusOverrides,
  } = useSystem();
  const [sectorFilter, setSectorFilter] = useState<'all' | Sector>('all');
  const [showLabels, setShowLabels] = useState(true);

  const visibleNodes = useMemo(
    () => (sectorFilter === 'all' ? nodes : nodes.filter((n) => n.sector === sectorFilter)),
    [nodes, sectorFilter]
  );

  const visibleEdges = useMemo(() => {
    const idSet = new Set(visibleNodes.map((n) => n.id));
    return edges.filter((e) => idSet.has(e.source_id) && idSet.has(e.target_id));
  }, [edges, visibleNodes]);

  const currentStep = activeSimulation?.timeline[simStepIndex] || null;

  return (
    <div className="flex h-[calc(100vh-5.5rem)] flex-col gap-3">
      <SectionHeader
        title="3D Digital Twin"
        badge={activeSimulation ? `Sim Sync: ${currentStep?.time_label || 'T+0'}` : 'Live Sandbox Topology'}
        subtitle="Interactive metropolitan infrastructure twin. Orbit, pan, pinch-to-zoom, and select assets to highlight cross-sector dependencies."
        actions={
          <>
            <button
              onClick={() => setShowLabels(!showLabels)}
              className="flex items-center gap-1.5 rounded-lg border border-cyan-500/25 bg-slate-900/70 px-3 py-1.5 text-xs text-slate-200 hover:border-cyan-400/50"
            >
              {showLabels ? <Eye className="h-3.5 w-3.5 text-cyan-400" /> : <EyeOff className="h-3.5 w-3.5" />}
              Labels
            </button>
            {activeSimulation && (
              <button
                onClick={() => setActiveSimulation(null)}
                className="flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Exit Sim Overlay
              </button>
            )}
            <button
              onClick={() => setSelectedNodeId(null)}
              className="rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-1.5 text-xs text-slate-300 hover:border-cyan-400/40"
            >
              Clear Selection
            </button>
          </>
        }
      />

      {/* Sector filter pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setSectorFilter('all')}
          className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
            sectorFilter === 'all'
              ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
              : 'border-slate-700 bg-slate-900/60 text-slate-400 hover:text-white'
          }`}
        >
          All Sectors ({nodes.length})
        </button>
        {(['power', 'water', 'healthcare', 'transport', 'emergency'] as Sector[]).map((sec) => {
          const m = SECTOR_META[sec];
          const Icon = m.icon;
          const active = sectorFilter === sec;
          return (
            <button
              key={sec}
              onClick={() => setSectorFilter(sec)}
              className="flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition"
              style={{
                color: active ? '#fff' : m.color,
                backgroundColor: active ? `${m.color}33` : 'rgba(15,23,42,0.6)',
                borderColor: active ? m.color : 'rgba(51,65,85,0.7)',
              }}
            >
              <Icon className="h-3.5 w-3.5" />
              {m.short}
            </button>
          );
        })}
      </div>

      {/* Main 3D viewport */}
      <GlassCard className="relative flex-1 overflow-hidden p-1.5">
        <DigitalTwin3D
          nodes={visibleNodes}
          edges={visibleEdges}
          selectedNodeId={selectedNodeId}
          onSelectNode={(id) => setSelectedNodeId(id || null)}
          statusOverrides={simNodeStatusOverrides}
          healthOverrides={currentStep?.node_healths || null}
          reducedMotion={reducedMotion}
          showLabels={showLabels}
        />
      </GlassCard>

      {/* Quick asset selector strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <Tag className="h-3.5 w-3.5 shrink-0 text-slate-500" />
        {visibleNodes.map((n) => (
          <button
            key={n.id}
            onClick={() => setSelectedNodeId(n.id)}
            className={`shrink-0 rounded-md border px-2 py-1 font-mono text-[10px] transition ${
              selectedNodeId === n.id
                ? 'border-cyan-400 bg-cyan-500/20 text-white'
                : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:border-cyan-500/40 hover:text-slate-100'
            }`}
          >
            {n.code}
          </button>
        ))}
      </div>
    </div>
  );
};
