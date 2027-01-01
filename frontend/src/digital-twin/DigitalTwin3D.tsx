import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Grid, Html, Lightformer, OrbitControls, Stars } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { DepEdge, InfraNode, NodeStatus } from '../types';
import { SECTOR_META, STATUS_COLORS } from '../components/UI';
import { Topology2DFallback, WebGLErrorBoundary } from './WebGLErrorBoundary';
import { useHoloTheme } from './holoMaterials';
import { SectorBuilding } from './SectorBuildings';
import { HoloCityEnvironment } from './HoloCityEnvironment';
import { CityDistricts } from './CityDistricts';
import { UndergroundLayer } from './UndergroundLayer';
import { DataStreamArc } from './DataStreams';
import { createCityPBRTextures } from './pbrTextures';
import {
  ASSET_FOOTPRINT_RADIUS,
  CAMERA_PRESETS,
  CITY_DISTRICTS,
  CONNECTION_COLORS,
  classifyConnectionCategory,
  getLabelHeight,
  getPlacedPos,
  type CameraPresetKey,
  type ConnectionLevel,
  type TwinLayerMode,
  type TwinOverlayMode,
} from './metroLayout';

export type { CameraPresetKey, ConnectionLevel, TwinLayerMode, TwinOverlayMode } from './metroLayout';

interface DigitalTwin3DProps {
  nodes: InfraNode[];
  edges: DepEdge[];
  selectedNodeId: number | null;
  onSelectNode: (id: number) => void;
  statusOverrides?: Record<string, NodeStatus> | null;
  healthOverrides?: Record<string, number> | null;
  riskScores?: Record<string, number> | null;
  spofCodes?: Set<string> | null;
  overlayMode?: TwinOverlayMode;
  layerMode?: TwinLayerMode;
  connectionLevel?: ConnectionLevel;
  cameraPreset?: CameraPresetKey | null;
  cameraPresetToken?: number;
  compact?: boolean;
  reducedMotion?: boolean;
  showLabels?: boolean;
  drawerDocked?: boolean;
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

function riskColorForScore(score: number): { fill: string; rim: string; badge: string } {
  if (score >= 70) return { fill: '#7f1d1d', rim: '#fb7185', badge: '#fb7185' };
  if (score >= 50) return { fill: '#78350f', rim: '#fb923c', badge: '#fb923c' };
  if (score >= 30) return { fill: '#713f12', rim: '#facc15', badge: '#facc15' };
  return { fill: '#064e3b', rim: '#34d399', badge: '#34d399' };
}

const HoloAssetNode: React.FC<{
  node: InfraNode;
  pos: { x: number; z: number };
  effectiveStatus: NodeStatus;
  effectiveHealth: number;
  riskScore: number | null;
  isSpof: boolean;
  overlayMode: TwinOverlayMode;
  surfaceOpacity: number;
  selected: boolean;
  dimmed: boolean;
  drawerOpen: boolean;
  showLabels: boolean;
  reducedMotion: boolean;
  onSelect: () => void;
}> = ({
  node,
  pos,
  effectiveStatus,
  effectiveHealth,
  riskScore,
  isSpof,
  overlayMode,
  surfaceOpacity,
  selected,
  dimmed,
  drawerOpen,
  showLabels,
  reducedMotion,
  onSelect,
}) => {
  const [hovered, setHovered] = useState(false);
  const ringRef = useRef<THREE.Mesh>(null);
  const shockRef = useRef<THREE.Mesh>(null);
  const selRingRef = useRef<THREE.Mesh>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const labelProj = useMemo(() => new THREE.Vector3(), []);
  const worldVec = useMemo(() => new THREE.Vector3(), []);

  const sectorColor = SECTOR_META[node.sector].color;
  const statusHex = STATUS_COLORS[effectiveStatus]?.hex || '#10B981';
  const isCritical = effectiveStatus === 'CRITICAL' || (overlayMode === 'risk' && (riskScore ?? 0) >= 70);
  const isWarning = effectiveStatus === 'WARNING' || (overlayMode === 'risk' && (riskScore ?? 0) >= 50 && (riskScore ?? 0) < 70);
  const isRecovery = effectiveStatus === 'RECOVERY';

  const colorPair =
    overlayMode === 'risk' && riskScore !== null
      ? riskColorForScore(riskScore)
      : holoColorsForStatus(effectiveStatus, sectorColor);

  const padHex = overlayMode === 'risk' && riskScore !== null ? colorPair.rim : statusHex;

  const theme = useHoloTheme(
    colorPair.fill,
    hovered && !isCritical ? '#67e8f9' : colorPair.rim,
    0.64 * Math.max(0.18, surfaceOpacity),
    node.id * 0.73,
    selected || hovered,
    dimmed,
    isCritical,
    isWarning,
    isRecovery,
    reducedMotion
  );

  const labelHeight = getLabelHeight(node);
  const labelY = surfaceOpacity > 0.1 ? labelHeight * 1.18 : 1.4;
  const padR = (ASSET_FOOTPRINT_RADIUS[node.code] || 3.8) + 0.6;
  const shouldShowLabel = (showLabels && !dimmed) || hovered || selected || isCritical || isWarning;

  useFrame((state) => {
    const t = state.clock.getElapsedTime();

    if (!reducedMotion) {
      if (ringRef.current) {
        const speed = isCritical ? 5.0 : isWarning ? 2.6 : 1.1;
        const s = 1 + Math.sin(t * speed + node.id) * (isCritical ? 0.14 : 0.04);
        ringRef.current.scale.set(s, s, 1);
      }
      if (shockRef.current && (isCritical || isRecovery || (overlayMode === 'risk' && isSpof))) {
        const cycle = (t * (isCritical ? 0.85 : 0.52) + node.id * 0.2) % 1;
        const scale = 1.0 + cycle * 2.2;
        shockRef.current.scale.set(scale, scale, 1);
        (shockRef.current.material as THREE.MeshBasicMaterial).opacity =
          (1 - cycle) * (isCritical ? 0.72 : 0.45) * surfaceOpacity;
      }
      if (selRingRef.current && selected) {
        selRingRef.current.rotation.z = t * 0.85;
      }
    }

    // Zero-rerender HUD-exclusion & zoom-aware label fading
    const el = labelRef.current;
    if (el && shouldShowLabel) {
      if (selected || hovered) {
        if (el.style.opacity !== '1') el.style.opacity = '1';
      } else {
        worldVec.set(pos.x, labelY, pos.z);
        const camDist = state.camera.position.distanceTo(worldVec);
        labelProj.copy(worldVec).project(state.camera);
        const nx = labelProj.x;
        const ny = labelProj.y;
        const w = state.size.width || 1000;
        const drawerPx = window.innerWidth >= 1280 ? 384 : 344;
        const drawerCutoffNdc = drawerOpen ? 1 - (2 * drawerPx) / Math.max(w, 640) : 1.05;

        const offScreen = labelProj.z < -1 || labelProj.z > 1 || Math.abs(nx) > 0.94 || Math.abs(ny) > 0.88;
        const inTopLeftHud = nx < -0.14 && ny > 0.72;
        const inTopRightHud = nx > 0.54 && ny > 0.7;
        const inBottomLeftHud = nx < -0.12 && ny < -0.66;
        const inBottomRightHud = !drawerOpen && nx > 0.08 && ny < -0.68;
        const inDrawer = drawerOpen && nx > drawerCutoffNdc - 0.06;

        // Prioritize critical/warning labels; fade far-background normal labels at close range
        const farInCloseUp = !isCritical && !isWarning && drawerOpen && camDist > 64;
        let targetOp = '1';
        if (offScreen || inTopLeftHud || inTopRightHud || inBottomLeftHud || inBottomRightHud || inDrawer || farInCloseUp) {
          targetOp = '0';
        } else if (!isCritical && !isWarning && camDist > 118) {
          targetOp = '0.74';
        }
        if (el.style.opacity !== targetOp) el.style.opacity = targetOp;
      }
    }
  });

  return (
    <group position={[pos.x, 0, pos.z]}>
      {/* Perimeter status compound pad ring */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
        <ringGeometry args={[padR, isCritical ? padR + 0.75 : padR + 0.35, 48]} />
        <meshBasicMaterial
          color={padHex}
          transparent
          opacity={(dimmed ? 0.06 : isCritical ? 0.9 : isWarning ? 0.68 : 0.34) * Math.max(0.25, surfaceOpacity)}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Expanding alert / SPOF / recovery shockwave */}
      {(isCritical || isRecovery || (overlayMode === 'risk' && isSpof)) && !dimmed && surfaceOpacity > 0.2 && (
        <mesh ref={shockRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.07, 0]}>
          <ringGeometry args={[padR * 0.85, padR * 1.02, 48]} />
          <meshBasicMaterial
            color={padHex}
            transparent
            opacity={0.5}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Selection hex reticle + beacon */}
      {selected && (
        <>
          <mesh ref={selRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.09, 0]}>
            <ringGeometry args={[padR + 1.0, padR + 1.5, 6]} />
            <meshBasicMaterial color="#67e8f9" transparent opacity={0.95} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} />
          </mesh>
          <mesh position={[0, 7.2, 0]}>
            <cylinderGeometry args={[0.1, 0.42, 14.4, 12, 1, true]} />
            <meshBasicMaterial color="#22d3ee" transparent opacity={0.18} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} />
          </mesh>
        </>
      )}

      {/* Hero Architectural Hologram (larger compound scale on vast metro grid!) */}
      {surfaceOpacity > 0.08 && (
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
          scale={selected ? 1.4 : hovered ? 1.35 : 1.28}
        >
          <SectorBuilding
            node={node}
            theme={theme}
            reducedMotion={reducedMotion}
            isCritical={isCritical}
            isWarning={isWarning}
          />
        </group>
      )}

      {/* Intelligent Anti-Clutter Floating Identifier */}
      {shouldShowLabel && (
        <Html
          position={[0, labelY, 0]}
          center
          zIndexRange={selected || hovered ? [10, 8] : isCritical || isWarning ? [7, 5] : [4, 1]}
          style={{ pointerEvents: 'none' }}
        >
          <div
            ref={labelRef}
            className="flex flex-col items-center transition-opacity duration-200"
          >
            <div
              className={`whitespace-nowrap rounded border px-1.5 py-0.5 font-mono text-[9.5px] leading-tight tracking-wider backdrop-blur-md transition ${
                selected || hovered
                  ? 'border-cyan-300 bg-[#021226]/95 text-cyan-100 shadow-glow'
                  : isCritical
                  ? 'border-rose-400/90 bg-rose-950/90 text-rose-100'
                  : isWarning
                  ? 'border-amber-400/80 bg-amber-950/85 text-amber-100'
                  : 'border-cyan-400/35 bg-[#020c1b]/82 text-cyan-100/90'
              }`}
            >
              <span style={{ color: padHex }}>◆</span> {node.code}
              {overlayMode === 'risk' && riskScore !== null ? (
                <span className="ml-1 opacity-90">R:{riskScore.toFixed(0)}{isSpof ? '!' : ''}</span>
              ) : (
                (hovered || selected || isCritical) && (
                  <span className="ml-1 opacity-85">{effectiveHealth.toFixed(0)}%</span>
                )
              )}
            </div>
            {(hovered || selected) && (
              <div className="mt-1 whitespace-nowrap rounded border border-cyan-500/35 bg-[#020c1b]/95 px-2 py-0.5 text-center text-[10px] text-slate-200">
                {node.name} · <span style={{ color: sectorColor }}>{SECTOR_META[node.sector].short}</span>
                {isSpof && <span className="ml-1 text-rose-300">· SPOF</span>}
              </div>
            )}
          </div>
        </Html>
      )}
    </group>
  );
};

/** Smooth cubic-ease camera controller handling node focus, overview & presets */
const CameraRig: React.FC<{
  targetPos: THREE.Vector3 | null;
  goalCamPos: THREE.Vector3 | null;
  resetToken: number;
  cameraPreset: CameraPresetKey | null;
  cameraPresetToken: number;
  compact: boolean;
}> = ({ targetPos, goalCamPos, resetToken, cameraPreset, cameraPresetToken, compact }) => {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const animatingRef = useRef(false);
  const animProgress = useRef(1);
  const startCam = useRef(new THREE.Vector3(0, compact ? 96 : 76, compact ? 140 : 114));
  const startTarget = useRef(new THREE.Vector3(0, 0, -2));
  const desiredTarget = useRef(new THREE.Vector3(0, 0, -2));
  const desiredCam = useRef(new THREE.Vector3(0, compact ? 96 : 76, compact ? 140 : 114));

  const beginTransition = (camGoal: THREE.Vector3, tgtGoal: THREE.Vector3) => {
    startCam.current.copy(camera.position);
    if (controlsRef.current) startTarget.current.copy(controlsRef.current.target);
    desiredCam.current.copy(camGoal);
    desiredTarget.current.copy(tgtGoal);
    animProgress.current = 0;
    animatingRef.current = true;
  };

  useEffect(() => {
    if (targetPos && goalCamPos) {
      beginTransition(goalCamPos, targetPos);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetPos, goalCamPos]);

  useEffect(() => {
    if (cameraPreset && cameraPresetToken > 0) {
      const p = CAMERA_PRESETS[cameraPreset];
      beginTransition(
        new THREE.Vector3(p.pos[0], p.pos[1], p.pos[2]),
        new THREE.Vector3(p.target[0], p.target[1], p.target[2])
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraPreset, cameraPresetToken]);

  useEffect(() => {
    if (resetToken > 0) {
      beginTransition(
        new THREE.Vector3(0, compact ? 96 : 76, compact ? 140 : 114),
        new THREE.Vector3(0, 0, -2)
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetToken, compact]);

  useFrame((_state, delta) => {
    if (!animatingRef.current || !controlsRef.current) return;
    animProgress.current = Math.min(1, animProgress.current + Math.min(delta, 0.05) / 0.85);
    const t = animProgress.current;
    // Professional cubic ease-out curve
    const ease = 1 - Math.pow(1 - t, 3);
    camera.position.lerpVectors(startCam.current, desiredCam.current, ease);
    controlsRef.current.target.lerpVectors(startTarget.current, desiredTarget.current, ease);
    controlsRef.current.update();
    if (t >= 1) {
      animatingRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.065}
      minDistance={12}
      maxDistance={210}
      maxPolarAngle={Math.PI / 1.92}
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
  riskScores,
  spofCodes,
  overlayMode = 'health',
  layerMode = 'surface',
  connectionLevel = 'standard',
  cameraPreset = null,
  cameraPresetToken = 0,
  compact = false,
  reducedMotion = false,
  showLabels = true,
  drawerDocked = false,
  resetToken,
}) => {
  const pbr = useMemo(() => createCityPBRTextures(), []);
  useEffect(() => () => pbr.dispose(), [pbr]);

  const placedMap = useMemo(() => {
    const m = new Map<number, { x: number; z: number }>();
    nodes.forEach((n) => m.set(n.id, getPlacedPos(n)));
    return m;
  }, [nodes]);

  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  // Connected-node highlight set (selection OR focused network overlay mode)
  const focusSet = useMemo(() => {
    if (selectedNodeId) {
      const s = new Set<number>([selectedNodeId]);
      edges.forEach((e) => {
        if (e.source_id === selectedNodeId) s.add(e.target_id);
        if (e.target_id === selectedNodeId) s.add(e.source_id);
      });
      return s;
    }
    if (overlayMode === 'power' || overlayMode === 'water' || overlayMode === 'transport' || overlayMode === 'emergency') {
      const s = new Set<number>();
      nodes.forEach((n) => {
        if (n.sector === overlayMode) s.add(n.id);
      });
      edges.forEach((e) => {
        const cat = classifyConnectionCategory(e.relationship_type);
        if (cat === overlayMode) {
          s.add(e.source_id);
          s.add(e.target_id);
        }
      });
      return s;
    }
    return null;
  }, [selectedNodeId, edges, nodes, overlayMode]);

  const { size } = useThree();
  const drawerOpen = Boolean(selectedNodeId) && !compact;
  // When DigitalTwinPage reserves padding for the docked drawer on desktop (>=1024px),
  // the canvas already excludes the drawer so we center cleanly without extra shift.
  const drawerOverlaysCanvas = drawerOpen && (!drawerDocked || window.innerWidth < 1024);

  const { focusTarget, focusCam } = useMemo(() => {
    if (!selectedNodeId) return { focusTarget: null, focusCam: null };
    const pos = placedMap.get(selectedNodeId);
    const n = nodeMap.get(selectedNodeId);
    if (!pos || !n) return { focusTarget: null, focusCam: null };

    // Balanced metropolitan hero framing (no jarring extreme close-up zoom!):
    // keeps the selected complex, connected arcs, and surrounding skyline readable.
    const isEastSide = pos.x > 20;
    const camOffset = isEastSide
      ? new THREE.Vector3(-20, 34, 54)
      : new THREE.Vector3(22, 34, 52);

    const targetBase = new THREE.Vector3(pos.x, 2.5, pos.z);
    if (!drawerOverlaysCanvas) {
      return {
        focusTarget: targetBase,
        focusCam: targetBase.clone().add(camOffset),
      };
    }

    // Fallback shift along camera-right when drawer overlays the canvas
    const dist = camOffset.length();
    const fovRad = THREE.MathUtils.degToRad(44);
    const aspect = size.width / Math.max(size.height, 1);
    const halfWidthWorld = dist * Math.tan(fovRad / 2) * aspect;
    const drawerPx = window.innerWidth >= 1536 ? 384 : 344;
    const overlapFrac = Math.min(0.46, drawerPx / Math.max(size.width, 640));

    const forward = camOffset.clone().negate().normalize();
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
    const focusTarget = targetBase.clone().addScaledVector(right, halfWidthWorld * overlapFrac);
    const focusCam = focusTarget.clone().add(camOffset);
    return { focusTarget, focusCam };
  }, [selectedNodeId, placedMap, nodeMap, drawerOverlaysCanvas, size.width, size.height]);

  const surfaceOpacity = layerMode === 'underground' ? 0.14 : layerMode === 'combined' ? 0.72 : 1.0;
  const groundOpacity = layerMode === 'underground' ? 0.12 : layerMode === 'combined' ? 0.4 : 0.92;
  const showUnderground = layerMode === 'underground' || layerMode === 'combined';

  return (
    <>
      <color attach="background" args={['#020816']} />
      <fogExp2 attach="fog" args={['#030b1c', 0.0029]} />

      {/* Procedural GPU HDRI Reflections (cool dusk zenith + warm sodium city bounce) */}
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={1.75}
          position={[0, 42, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[130, 130, 1]}
          color="#cfeafe"
        />
        <Lightformer
          form="ring"
          intensity={1.15}
          position={[0, 14, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={115}
          color="#38bdf8"
        />
        <Lightformer
          form="rect"
          intensity={1.15}
          position={[68, 14, 48]}
          rotation={[0, -Math.PI * 0.72, 0]}
          scale={[50, 16, 1]}
          color="#fde68a"
        />
        <Lightformer
          form="rect"
          intensity={0.95}
          position={[-68, 16, -48]}
          rotation={[0, Math.PI * 0.25, 0]}
          scale={[52, 18, 1]}
          color="#67e8f9"
        />
      </Environment>

      {/* Cinematic Nighttime Lighting Rig with Soft Directional Shadows */}
      <hemisphereLight args={['#93c5fd', '#0f172a', 0.78]} />
      <directionalLight
        position={[56, 88, 52]}
        intensity={1.72}
        color="#e0f2fe"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-radius={3}
        shadow-camera-left={-88}
        shadow-camera-right={88}
        shadow-camera-top={88}
        shadow-camera-bottom={-88}
        shadow-camera-near={10}
        shadow-camera-far={250}
        shadow-bias={-0.00035}
        shadow-normalBias={0.04}
      />
      {/* Warm amber urban fill balancing cool cyan architectural glass */}
      <directionalLight position={[-62, 36, 44]} intensity={0.44} color="#fcd34d" />
      <pointLight position={[0, 42, 0]} intensity={2.2} color="#06b6d4" distance={165} />
      <pointLight position={[-56, 26, -38]} intensity={1.25} color="#0ea5e9" distance={105} />
      <pointLight position={[56, 26, 38]} intensity={1.2} color="#3b82f6" distance={105} />

      <Stars radius={190} depth={70} count={900} factor={2.6} saturation={0.35} fade speed={reducedMotion ? 0 : 0.14} />

      {/* Clean Blueprint Coordinate Grid */}
      <Grid
        position={[0, -0.01, 0]}
        args={[184, 152]}
        cellSize={4.0}
        cellThickness={0.36}
        cellColor="#0c4a6e"
        sectionSize={20}
        sectionThickness={0.95}
        sectionColor="#0891b2"
        fadeDistance={165}
        fadeStrength={1.3}
      />

      {/* Base Terrain & Central River */}
      <HoloCityEnvironment pbr={pbr} reducedMotion={reducedMotion} groundOpacity={groundOpacity} />

      {/* Planned Metropolitan Districts, Orthogonal Highways, Bridges, Skyline, Railway & Utility Towers (shared across Digital Twin & Simulation!) */}
      <CityDistricts
        nodes={nodes}
        edges={edges}
        pbr={pbr}
        surfaceOpacity={surfaceOpacity}
        overlayMode={overlayMode}
        showDistrictLabels={showLabels && !compact && layerMode !== 'underground'}
        drawerOpen={drawerOverlaysCanvas}
        reducedMotion={reducedMotion}
      />

      {/* Aligned Subterranean Water Mains, HV Cable Ducts, Comms Fiber & Metro Subway Tunnel */}
      <UndergroundLayer
        nodes={nodes}
        edges={edges}
        visible={showUnderground}
        overlayMode={overlayMode}
        reducedMotion={reducedMotion}
      />

      {/* Clean, Filtered Infrastructure Dependency Arcs (Zero Clutter Default!) */}
      {layerMode !== 'underground' &&
        edges.map((e) => {
          const src = nodeMap.get(e.source_id);
          const tgt = nodeMap.get(e.target_id);
          const srcPos = placedMap.get(e.source_id);
          const tgtPos = placedMap.get(e.target_id);
          if (!src || !tgt || !srcPos || !tgtPos) return null;
          const srcStatus = statusOverrides?.[src.code] || src.status;
          const tgtStatus = statusOverrides?.[tgt.code] || tgt.status;
          const critical = srcStatus === 'CRITICAL' || tgtStatus === 'CRITICAL';
          const warning = !critical && (srcStatus === 'WARNING' || tgtStatus === 'WARNING');
          const cat = classifyConnectionCategory(e.relationship_type);
          const connectedToSelected = selectedNodeId === src.id || selectedNodeId === tgt.id;

          // Respect Connection Visibility Level (`minimal` / `standard` / `detailed`)
          const forceShowAll = overlayMode === 'dependency' || connectionLevel === 'detailed';
          const matchesOverlaySector =
            overlayMode === 'power' || overlayMode === 'water' || overlayMode === 'transport' || overlayMode === 'emergency'
              ? cat === overlayMode
              : true;

          if (!forceShowAll && !connectedToSelected && !critical) {
            if (connectionLevel === 'minimal') return null;
            if (connectionLevel === 'standard' && overlayMode !== 'simulation' && !matchesOverlaySector) return null;
            if (connectionLevel === 'standard' && e.criticality !== 'CRITICAL' && !warning) return null;
          }

          if (selectedNodeId !== null && !connectedToSelected) return null;
          if (!matchesOverlaySector && !connectedToSelected && !critical) return null;

          const highlighted =
            connectedToSelected || (overlayMode === 'dependency' && e.criticality === 'CRITICAL');
          return (
            <DataStreamArc
              key={e.id}
              start={new THREE.Vector3(srcPos.x, 3.6, srcPos.z)}
              end={new THREE.Vector3(tgtPos.x, 3.6, tgtPos.z)}
              color={overlayMode === 'dependency' || overlayMode === cat ? CONNECTION_COLORS[cat] : SECTOR_META[src.sector].color}
              highlighted={highlighted}
              dimmed={false}
              critical={critical}
              warning={warning}
              speed={critical ? 0.45 : warning ? 0.28 : 0.16 + (e.id % 5) * 0.025}
              reducedMotion={reducedMotion}
            />
          );
        })}

      {/* 22 Towering Architectural Hologram Complexes */}
      {nodes.map((node) => {
        const pos = placedMap.get(node.id) || { x: node.x, z: node.z };
        const effectiveStatus = statusOverrides?.[node.code] || node.status;
        const effectiveHealth = healthOverrides?.[node.code] ?? node.health_score;
        const riskVal = riskScores?.[node.code] ?? null;
        const isSpof = spofCodes?.has(node.code) ?? false;
        const selected = selectedNodeId === node.id;
        const dimmed = focusSet !== null && !focusSet.has(node.id);
        return (
          <HoloAssetNode
            key={node.id}
            node={node}
            pos={pos}
            effectiveStatus={effectiveStatus}
            effectiveHealth={effectiveHealth}
            riskScore={riskVal}
            isSpof={isSpof}
            overlayMode={overlayMode}
            surfaceOpacity={surfaceOpacity}
            selected={selected}
            dimmed={dimmed}
            drawerOpen={drawerOverlaysCanvas}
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
        cameraPreset={cameraPreset}
        cameraPresetToken={cameraPresetToken}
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
      <div className="relative h-full w-full overflow-hidden rounded-xl bg-[#020816]" style={{ isolation: 'isolate' }}>
        <div className="absolute inset-0 z-0">
          <Canvas
            shadows
            camera={{ position: props.compact ? [0, 96, 140] : [0, 76, 114], fov: 44, far: 560 }}
            dpr={[1, 1.75]}
            gl={{
              antialias: true,
              powerPreference: 'high-performance',
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.18,
            }}
            onPointerMissed={() => props.onSelectNode(0)}
          >
            <SceneContent {...props} resetToken={resetToken} />
          </Canvas>
        </div>

        {/* Holographic HUD corner readout (strictly above 3D Html labels) */}
        <div className="pointer-events-none absolute left-3 top-3 z-30 flex items-center gap-2 rounded-lg border border-cyan-400/30 bg-[#020c1e]/90 px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.16em] text-cyan-300 backdrop-blur">
          <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-glow" />
          City Digital Twin · {props.nodes.length} Assets · {props.edges.length} Links · {(props.layerMode || 'surface').toUpperCase()}
        </div>

        {/* Dynamic Legend (strictly above 3D Html labels) */}
        <div className="pointer-events-none absolute bottom-3 left-3 z-30 flex flex-wrap items-center gap-1.5">
          {props.overlayMode === 'dependency' || props.layerMode === 'underground' ? (
            (['power', 'water', 'transport', 'emergency'] as const).map((cat) => (
              <span
                key={cat}
                className="flex items-center gap-1 rounded-full border border-cyan-400/15 bg-[#020c1e]/85 px-2 py-0.5 font-mono text-[9.5px] uppercase text-slate-300 backdrop-blur"
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: CONNECTION_COLORS[cat] }} />
                {cat}
              </span>
            ))
          ) : props.overlayMode === 'risk' ? (
            [
              { label: 'CRITICAL 70+', col: '#fb7185' },
              { label: 'HIGH 50-69', col: '#fb923c' },
              { label: 'MOD 30-49', col: '#facc15' },
              { label: 'LOW <30', col: '#34d399' },
            ].map((item) => (
              <span
                key={item.label}
                className="flex items-center gap-1 rounded-full border border-cyan-400/15 bg-[#020c1e]/85 px-2 py-0.5 font-mono text-[9.5px] text-slate-300 backdrop-blur"
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: item.col }} />
                {item.label}
              </span>
            ))
          ) : (
            (['NORMAL', 'WARNING', 'CRITICAL', 'RECOVERY'] as NodeStatus[]).map((st) => (
              <span
                key={st}
                className="flex items-center gap-1 rounded-full border border-cyan-400/15 bg-[#020c1e]/85 px-2 py-0.5 font-mono text-[9.5px] text-slate-300 backdrop-blur"
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: STATUS_COLORS[st].hex }} />
                {st}
              </span>
            ))
          )}
        </div>

        {/* Crisp Zero-Overlap District Zone Legend (strictly clear of 3D labels & buildings) */}
        {!props.compact && props.showLabels !== false && !props.selectedNodeId && props.layerMode !== 'underground' && (
          <div className="pointer-events-none absolute bottom-3 right-3 z-30 hidden flex-wrap items-center justify-end gap-1.5 lg:flex">
            {CITY_DISTRICTS.map((d) => {
              const shortLabel =
                d.id === 'nw-power'
                  ? 'NW · Power'
                  : d.id === 'ne-water'
                  ? 'NE · Water'
                  : d.id === 'central-civic'
                  ? 'Central · Civic'
                  : d.id === 'sw-health'
                  ? 'SW · Health'
                  : 'SE · Transit';
              return (
                <span
                  key={d.id}
                  className="flex items-center gap-1 rounded-full border border-slate-700/70 bg-[#020c1e]/88 px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-slate-200 backdrop-blur"
                >
                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: d.color }} />
                  {shortLabel}
                </span>
              );
            })}
          </div>
        )}

        {/* Camera & mode controls (strictly above 3D Html labels) */}
        <div className="absolute right-3 top-3 z-30 flex items-center gap-1.5">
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
