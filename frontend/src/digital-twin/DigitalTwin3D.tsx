import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Grid, Html, OrbitControls, Stars } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { DepEdge, InfraNode, NodeStatus } from '../types';
import { SECTOR_META, STATUS_COLORS } from '../components/UI';
import { Topology2DFallback, WebGLErrorBoundary } from './WebGLErrorBoundary';
import { useHoloTheme } from './holoMaterials';
import { SectorBuilding } from './SectorBuildings';
import { HoloCityEnvironment } from './HoloCityEnvironment';
import { DataStreamArc } from './DataStreams';

interface DigitalTwin3DProps {
  nodes: InfraNode[];
  edges: DepEdge[];
  selectedNodeId: number | null;
  onSelectNode: (id: number) => void;
  statusOverrides?: Record<string, NodeStatus> | null;
  healthOverrides?: Record<string, number> | null;
  compact?: boolean;
  reducedMotion?: boolean;
  showLabels?: boolean;
}

/**
 * Curated metropolitan layout spacing all 22 real infrastructure assets across districts
 * with wide architectural breathing room and zero overlaps.
 */
const METRO_LAYOUT: Record<string, [number, number]> = {
  // Northwest Power & Water Industrial Corridor
  'PWR-01': [-17.5, -11.0],
  'PWR-02': [-7.5, -7.5],
  'PWR-03': [10.5, -12.5],
  'PWR-04': [-16.5, 9.0],
  'PWR-05': [7.5, 11.5],

  // Riverfront Water Supply Belt
  'WTR-01': [-20.0, 0.5],
  'WTR-02': [-1.5, -15.0],
  'WTR-03': [-5.2, 2.5],
  'WTR-04': [16.5, -2.5],

  // Civic Medical Quarter (tallest landmark hospitals)
  'HLT-01': [1.8, -4.0],
  'HLT-02': [-10.5, 11.5],
  'HLT-03': [14.5, 5.5],
  'HLT-04': [4.8, -11.5],

  // Transportation Axis & River Crossing
  'TRN-01': [-0.5, 4.5],
  'TRN-02': [9.2, 1.5],
  'TRN-03': [-12.0, -1.8],
  'TRN-04': [-3.0, 14.5],
  'TRN-05': [19.5, -10.5],

  // Emergency Services Ring
  'EMG-01': [6.8, -5.2],
  'EMG-02': [-11.5, 16.2],
  'EMG-03': [4.2, 8.2],
  'EMG-04': [18.5, 11.5],
};

function getPlacedPos(node: InfraNode): { x: number; z: number } {
  const mapped = METRO_LAYOUT[node.code];
  if (mapped) return { x: mapped[0], z: mapped[1] };
  return { x: node.x * 1.45, z: node.z * 1.45 };
}

function getLabelHeight(node: InfraNode): number {
  if (node.code === 'HLT-01') return 8.3;
  if (node.code === 'HLT-02') return 6.8;
  if (node.code === 'EMG-01') return 6.7;
  if (node.code === 'PWR-01') return 6.5;
  if (node.code === 'WTR-02') return 6.3;
  if (node.code === 'TRN-01') return 6.1;
  if (node.code === 'TRN-02') return 5.8;
  return 4.8;
}

function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

function holoColorsForStatus(status: NodeStatus, sectorHex: string): { fill: string; rim: string } {
  switch (status) {
    case 'CRITICAL':
      return { fill: '#7f1d1d', rim: '#fb7185' };
    case 'WARNING':
      return { fill: '#78350f', rim: '#fbbf24' };
    case 'RECOVERY':
      return { fill: '#0c4a6e', rim: '#38bdf8' };
    default:
      return { fill: '#0369a1', rim: sectorHex === '#34D399' ? '#2dd4bf' : '#22d3ee' };
  }
}

const HoloAssetNode: React.FC<{
  node: InfraNode;
  pos: { x: number; z: number };
  effectiveStatus: NodeStatus;
  effectiveHealth: number;
  selected: boolean;
  dimmed: boolean;
  showLabels: boolean;
  reducedMotion: boolean;
  onSelect: () => void;
}> = ({
  node,
  pos,
  effectiveStatus,
  effectiveHealth,
  selected,
  dimmed,
  showLabels,
  reducedMotion,
  onSelect,
}) => {
  const [hovered, setHovered] = useState(false);
  const ringRef = useRef<THREE.Mesh>(null);
  const shockRef = useRef<THREE.Mesh>(null);
  const selRingRef = useRef<THREE.Mesh>(null);

  const sectorColor = SECTOR_META[node.sector].color;
  const statusHex = STATUS_COLORS[effectiveStatus]?.hex || '#10B981';
  const isCritical = effectiveStatus === 'CRITICAL';
  const isWarning = effectiveStatus === 'WARNING';
  const isRecovery = effectiveStatus === 'RECOVERY';

  const { fill, rim } = holoColorsForStatus(effectiveStatus, sectorColor);
  const theme = useHoloTheme(
    fill,
    hovered && !isCritical ? '#67e8f9' : rim,
    0.64,
    node.id * 0.73,
    selected || hovered,
    dimmed,
    isCritical,
    isWarning,
    isRecovery,
    reducedMotion
  );

  useFrame((state) => {
    if (reducedMotion) return;
    const t = state.clock.getElapsedTime();

    if (ringRef.current) {
      const speed = isCritical ? 5.0 : isWarning ? 2.6 : 1.1;
      const s = 1 + Math.sin(t * speed + node.id) * (isCritical ? 0.14 : 0.04);
      ringRef.current.scale.set(s, s, 1);
    }

    if (shockRef.current && (isCritical || isRecovery)) {
      const cycle = (t * (isCritical ? 0.85 : 0.52) + node.id * 0.2) % 1;
      const scale = 1.0 + cycle * 2.2;
      shockRef.current.scale.set(scale, scale, 1);
      (shockRef.current.material as THREE.MeshBasicMaterial).opacity =
        (1 - cycle) * (isCritical ? 0.72 : 0.45);
    }

    if (selRingRef.current && selected) {
      selRingRef.current.rotation.z = t * 0.85;
    }
  });

  const labelHeight = getLabelHeight(node);

  return (
    <group position={[pos.x, 0, pos.z]}>
      {/* Glowing holographic perimeter pad ring */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
        <ringGeometry args={[2.8, isCritical ? 3.22 : 2.98, 48]} />
        <meshBasicMaterial
          color={statusHex}
          transparent
          opacity={dimmed ? 0.08 : isCritical ? 0.9 : isWarning ? 0.7 : 0.36}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Expanding shockwave ring on CRITICAL / RECOVERY */}
      {(isCritical || isRecovery) && !dimmed && (
        <mesh ref={shockRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.07, 0]}>
          <ringGeometry args={[2.2, 2.55, 48]} />
          <meshBasicMaterial
            color={statusHex}
            transparent
            opacity={0.5}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Selection hex reticle + vertical beacon beam */}
      {selected && (
        <>
          <mesh ref={selRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.09, 0]}>
            <ringGeometry args={[3.4, 3.72, 6]} />
            <meshBasicMaterial
              color="#67e8f9"
              transparent
              opacity={0.95}
              side={THREE.DoubleSide}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
          <mesh position={[0, 5.2, 0]}>
            <cylinderGeometry args={[0.06, 0.28, 10.4, 12, 1, true]} />
            <meshBasicMaterial
              color="#22d3ee"
              transparent
              opacity={0.18}
              side={THREE.DoubleSide}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        </>
      )}

      {/* Subtle base glow pool */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
        <circleGeometry args={[3.15, 32]} />
        <meshBasicMaterial
          color={statusHex}
          transparent
          opacity={dimmed ? 0.02 : isCritical ? 0.22 : 0.09}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Hero Architectural Hologram */}
      <group
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = 'auto';
        }}
        scale={selected ? 1.05 : hovered ? 1.03 : 1.0}
      >
        <SectorBuilding
          node={node}
          theme={theme}
          reducedMotion={reducedMotion}
          isCritical={isCritical}
          isWarning={isWarning}
        />
      </group>

      {/* Crisp Fixed-Scale Floating HUD Identifier */}
      {(showLabels || hovered || selected || isCritical) && (
        <Html position={[0, labelHeight, 0]} center zIndexRange={[1, 10]} style={{ pointerEvents: 'none' }}>
          <div
            className={`whitespace-nowrap rounded border px-1.5 py-0.5 font-mono text-[9.5px] leading-tight tracking-wider backdrop-blur-md transition ${
              selected || hovered
                ? 'border-cyan-300 bg-[#021226]/95 text-cyan-100 shadow-glow'
                : isCritical
                ? 'border-rose-400/90 bg-rose-950/90 text-rose-100'
                : isWarning
                ? 'border-amber-400/80 bg-amber-950/85 text-amber-100'
                : 'border-cyan-400/40 bg-[#020c1b]/80 text-cyan-100/90'
            }`}
          >
            <span style={{ color: statusHex }}>◆</span> {node.code}
            {(hovered || selected || isCritical) && (
              <span className="ml-1 opacity-85">{effectiveHealth.toFixed(0)}%</span>
            )}
          </div>
          {hovered && (
            <div className="mt-1 whitespace-nowrap rounded border border-cyan-500/35 bg-[#020c1b]/95 px-2 py-0.5 text-center text-[10px] text-slate-200">
              {node.name} · <span style={{ color: sectorColor }}>{SECTOR_META[node.sector].short}</span>
            </div>
          )}
        </Html>
      )}
    </group>
  );
};

/** Smooth one-shot camera focus that yields immediately when the user interacts */
const CameraRig: React.FC<{
  targetPos: THREE.Vector3 | null;
  goalCamPos: THREE.Vector3 | null;
  resetToken: number;
  compact: boolean;
}> = ({ targetPos, goalCamPos, resetToken, compact }) => {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const animatingRef = useRef(false);
  const desiredTarget = useRef(new THREE.Vector3(0, 1.0, 0.5));
  const desiredCam = useRef(new THREE.Vector3(0, compact ? 22 : 20, compact ? 36 : 33));

  useEffect(() => {
    if (targetPos && goalCamPos) {
      desiredTarget.current.copy(targetPos);
      desiredCam.current.copy(goalCamPos);
      animatingRef.current = true;
    }
  }, [targetPos, goalCamPos]);

  useEffect(() => {
    if (resetToken > 0) {
      desiredTarget.current.set(0, 1.0, 0.5);
      desiredCam.current.set(0, compact ? 22 : 20, compact ? 36 : 33);
      animatingRef.current = true;
    }
  }, [resetToken, compact]);

  useFrame((_state, delta) => {
    if (!animatingRef.current || !controlsRef.current) return;
    const step = Math.min(1, delta * 3.6);
    camera.position.lerp(desiredCam.current, step);
    controlsRef.current.target.lerp(desiredTarget.current, step);
    controlsRef.current.update();
    if (
      camera.position.distanceTo(desiredCam.current) < 0.15 &&
      controlsRef.current.target.distanceTo(desiredTarget.current) < 0.15
    ) {
      animatingRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.065}
      minDistance={9}
      maxDistance={68}
      maxPolarAngle={Math.PI / 2.08}
      onStart={() => {
        animatingRef.current = false;
      }}
    />
  );
};

const SceneContent: React.FC<DigitalTwin3DProps & { resetToken: number }> = ({
  nodes,
  edges,
  selectedNodeId,
  onSelectNode,
  statusOverrides,
  healthOverrides,
  compact = false,
  reducedMotion = false,
  showLabels = true,
  resetToken,
}) => {
  const placedMap = useMemo(() => {
    const m = new Map<number, { x: number; z: number }>();
    nodes.forEach((n) => m.set(n.id, getPlacedPos(n)));
    return m;
  }, [nodes]);

  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  const connectedSet = useMemo(() => {
    if (!selectedNodeId) return null;
    const s = new Set<number>([selectedNodeId]);
    edges.forEach((e) => {
      if (e.source_id === selectedNodeId) s.add(e.target_id);
      if (e.target_id === selectedNodeId) s.add(e.source_id);
    });
    return s;
  }, [selectedNodeId, edges]);

  const roads = useMemo(() => {
    return edges
      .map((e) => {
        const from = placedMap.get(e.source_id);
        const to = placedMap.get(e.target_id);
        const src = nodeMap.get(e.source_id);
        const tgt = nodeMap.get(e.target_id);
        if (!from || !to || !src || !tgt) return null;
        const critical =
          (statusOverrides?.[src.code] || src.status) === 'CRITICAL' ||
          (statusOverrides?.[tgt.code] || tgt.status) === 'CRITICAL';
        return { from, to, critical };
      })
      .filter(Boolean) as { from: { x: number; z: number }; to: { x: number; z: number }; critical: boolean }[];
  }, [edges, placedMap, nodeMap, statusOverrides]);

  const { focusTarget, focusCam } = useMemo(() => {
    if (!selectedNodeId) return { focusTarget: null, focusCam: null };
    const pos = placedMap.get(selectedNodeId);
    const n = nodeMap.get(selectedNodeId);
    if (!pos || !n) return { focusTarget: null, focusCam: null };
    const xOffset = compact ? 0 : 2.8;
    return {
      focusTarget: new THREE.Vector3(pos.x + xOffset, 2.2, pos.z),
      focusCam: new THREE.Vector3(pos.x + xOffset + 8.5, 11.2, pos.z + 15.0),
    };
  }, [selectedNodeId, placedMap, nodeMap, compact]);

  return (
    <>
      <color attach="background" args={['#020816']} />
      <fogExp2 attach="fog" args={['#02091a', 0.0115]} />

      <ambientLight intensity={0.48} color="#38bdf8" />
      <directionalLight position={[18, 32, 20]} intensity={1.0} color="#bae6fd" />
      <pointLight position={[0, 16, 0]} intensity={2.1} color="#06b6d4" distance={55} />
      <pointLight position={[-20, 10, -14]} intensity={1.2} color="#0ea5e9" distance={42} />
      <pointLight position={[20, 10, 14]} intensity={1.2} color="#3b82f6" distance={42} />

      <Stars radius={85} depth={36} count={800} factor={2.1} saturation={0.35} fade speed={reducedMotion ? 0 : 0.2} />

      {/* Clean Blueprint Coordinate Grid */}
      <Grid
        position={[0, 0, 0]}
        args={[86, 86]}
        cellSize={2.0}
        cellThickness={0.42}
        cellColor="#0c4a6e"
        sectionSize={8}
        sectionThickness={1.05}
        sectionColor="#0891b2"
        fadeDistance={56}
        fadeStrength={1.7}
      />

      {/* Clutter-Free Holographic Road Network, River & Base Projection Table */}
      <HoloCityEnvironment roads={roads} reducedMotion={reducedMotion} />

      {/* Elevated Infrastructure Data Streams */}
      {edges.map((e) => {
        const src = nodeMap.get(e.source_id);
        const tgt = nodeMap.get(e.target_id);
        const srcPos = placedMap.get(e.source_id);
        const tgtPos = placedMap.get(e.target_id);
        if (!src || !tgt || !srcPos || !tgtPos) return null;
        const srcStatus = statusOverrides?.[src.code] || src.status;
        const tgtStatus = statusOverrides?.[tgt.code] || tgt.status;
        const critical = srcStatus === 'CRITICAL' || tgtStatus === 'CRITICAL';
        const warning = !critical && (srcStatus === 'WARNING' || tgtStatus === 'WARNING');
        const highlighted = selectedNodeId === src.id || selectedNodeId === tgt.id;
        const dimmed = selectedNodeId !== null && !highlighted;
        return (
          <DataStreamArc
            key={e.id}
            start={new THREE.Vector3(srcPos.x, 2.35, srcPos.z)}
            end={new THREE.Vector3(tgtPos.x, 2.35, tgtPos.z)}
            color={SECTOR_META[src.sector].color}
            highlighted={highlighted}
            dimmed={dimmed}
            critical={critical}
            warning={warning}
            speed={critical ? 0.52 : warning ? 0.34 : 0.18 + (e.id % 5) * 0.03}
            reducedMotion={reducedMotion}
          />
        );
      })}

      {/* 22 Towering Architectural Hologram Complexes */}
      {nodes.map((node) => {
        const pos = placedMap.get(node.id) || { x: node.x, z: node.z };
        const effectiveStatus = statusOverrides?.[node.code] || node.status;
        const effectiveHealth = healthOverrides?.[node.code] ?? node.health_score;
        const selected = selectedNodeId === node.id;
        const dimmed = connectedSet !== null && !connectedSet.has(node.id);
        return (
          <HoloAssetNode
            key={node.id}
            node={node}
            pos={pos}
            effectiveStatus={effectiveStatus}
            effectiveHealth={effectiveHealth}
            selected={selected}
            dimmed={dimmed}
            showLabels={showLabels}
            reducedMotion={reducedMotion}
            onSelect={() => onSelectNode(node.id)}
          />
        );
      })}

      <CameraRig
        targetPos={focusTarget}
        goalCamPos={focusCam}
        resetToken={resetToken}
        compact={compact}
      />
    </>
  );
};

export const DigitalTwin3D: React.FC<DigitalTwin3DProps> = (props) => {
  const webglOk = useMemo(() => isWebGLAvailable(), []);
  const [force2D, setForce2D] = useState(false);
  const [resetToken, setResetToken] = useState(0);

  if (!webglOk || force2D) {
    return (
      <div className="relative h-full w-full">
        <Topology2DFallback
          nodes={props.nodes}
          edges={props.edges}
          statusOverrides={props.statusOverrides}
          selectedNodeId={props.selectedNodeId}
          onSelectNode={props.onSelectNode}
          reason={
            webglOk
              ? '2D Blueprint Topology Mode (switch back to Holographic 3D anytime)'
              : 'WebGL unavailable — interactive 2D topology fallback'
          }
        />
        {webglOk && (
          <button
            onClick={() => setForce2D(false)}
            className="absolute right-3 top-2 rounded-md border border-cyan-400/40 bg-cyan-500/20 px-2.5 py-1 text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/30"
          >
            Holographic 3D
          </button>
        )}
      </div>
    );
  }

  return (
    <WebGLErrorBoundary
      fallback={
        <Topology2DFallback
          nodes={props.nodes}
          edges={props.edges}
          statusOverrides={props.statusOverrides}
          selectedNodeId={props.selectedNodeId}
          onSelectNode={props.onSelectNode}
        />
      }
    >
      <div className="relative h-full w-full overflow-hidden rounded-xl bg-[#020816]">
        <Canvas
          camera={{ position: props.compact ? [0, 22, 36] : [0, 20, 33], fov: 44 }}
          dpr={[1, 1.75]}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
          onPointerMissed={() => props.onSelectNode(0)}
        >
          <SceneContent {...props} resetToken={resetToken} />
        </Canvas>

        {/* Holographic HUD corner readout */}
        <div className="pointer-events-none absolute left-3 top-3 z-20 flex items-center gap-2 rounded-lg border border-cyan-400/30 bg-[#020c1e]/85 px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.16em] text-cyan-300 backdrop-blur">
          <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-glow" />
          Metro Hologram · {props.nodes.length} Architectural Complexes
        </div>

        {/* Status Legend */}
        <div className="pointer-events-none absolute bottom-3 left-3 z-20 flex flex-wrap items-center gap-1.5">
          {(['NORMAL', 'WARNING', 'CRITICAL', 'RECOVERY'] as NodeStatus[]).map((st) => (
            <span
              key={st}
              className="flex items-center gap-1 rounded-full border border-cyan-400/15 bg-[#020c1e]/85 px-2 py-0.5 font-mono text-[9.5px] text-slate-300 backdrop-blur"
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: STATUS_COLORS[st].hex }} />
              {st}
            </span>
          ))}
        </div>

        {/* Camera & mode controls */}
        <div className="absolute right-3 top-3 z-20 flex items-center gap-1.5">
          <button
            onClick={() => {
              props.onSelectNode(0);
              setResetToken((v) => v + 1);
            }}
            className="rounded-lg border border-cyan-400/30 bg-[#020c1e]/85 px-2.5 py-1 font-mono text-[10px] text-cyan-200 backdrop-blur transition hover:border-cyan-400/70 hover:bg-cyan-500/20"
          >
            Reset View
          </button>
          <button
            onClick={() => setForce2D(true)}
            className="rounded-lg border border-cyan-400/30 bg-[#020c1e]/85 px-2.5 py-1 font-mono text-[10px] text-cyan-300 backdrop-blur transition hover:border-cyan-400/70 hover:bg-cyan-500/20"
          >
            2D View
          </button>
        </div>
      </div>
    </WebGLErrorBoundary>
  );
};
