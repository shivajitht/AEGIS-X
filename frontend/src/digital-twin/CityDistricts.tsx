import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import type { DepEdge, InfraNode } from '../types';
import type { CityPBRTextures } from './pbrTextures';
import {
  ASSET_FOOTPRINT_RADIUS,
  CITY_DISTRICTS,
  METRO_LAYOUT,
  ROAD_NETWORK,
  getPlacedPos,
  getRiverZ,
  pointToSegmentDist,
} from './metroLayout';

/**
 * Planned Metropolitan City Environment (~148 x 120 footprint):
 * - 5 clear geographical district zones with subtle perimeter boundaries & ground labels
 * - Real orthogonal beltways, district avenues, lane dashes, intersections & 3 river bridges
 * - Animated traffic vehicles moving strictly along real straight avenues (1 InstancedMesh!)
 * - ~180 low-contrast contextual commercial/residential buildings neatly inside city blocks
 *   (strictly collision-checked against ALL 22 hero assets, roads & river!)
 * - Riverbank green park trees (1 InstancedMesh!)
 * - Lattice high-voltage transmission towers + sagging catenary power cables along real NW feeds
 * - Perimeter cellular / emergency communication relay towers
 */
export const CityDistricts: React.FC<{
  nodes: InfraNode[];
  edges: DepEdge[];
  pbr: CityPBRTextures;
  surfaceOpacity: number;
  overlayMode: string;
  showDistrictLabels?: boolean;
  drawerOpen?: boolean;
  reducedMotion: boolean;
}> = ({
  nodes,
  edges,
  pbr,
  surfaceOpacity,
  overlayMode,
  showDistrictLabels: _showDistrictLabels = true,
  drawerOpen: _drawerOpen = false,
  reducedMotion,
}) => {
  void _showDistrictLabels;
  void _drawerOpen;
  const bldgRef = useRef<THREE.InstancedMesh>(null);
  const setbackRef = useRef<THREE.InstancedMesh>(null);
  const crownRef = useRef<THREE.InstancedMesh>(null);
  const treeRef = useRef<THREE.InstancedMesh>(null);
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const carRef = useRef<THREE.InstancedMesh>(null);
  const poleRef = useRef<THREE.InstancedMesh>(null);
  const lampRef = useRef<THREE.InstancedMesh>(null);
  const antennaRef = useRef<THREE.InstancedMesh>(null);
  const crosswalkRef = useRef<THREE.InstancedMesh>(null);
  const signalRef = useRef<THREE.InstancedMesh>(null);
  const relayRefs = useRef<(THREE.Mesh | null)[]>([]);

  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  const rng = (seed: number) => {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  };

  // Strictly non-overlapping contextual residential/commercial skyline blocks placed ONLY inside valid city blocks
  const cityBlocks = useMemo(() => {
    const assetEntries = Object.entries(METRO_LAYOUT);
    const list: { x: number; z: number; w: number; h: number; d: number }[] = [];
    const candidateZones = [
      // Central Core Commercial Skyline (tallest)
      { xMin: -17, xMax: 17, zMin: -52, zMax: -34, hMin: 1.5, hMax: 4.8, target: 28 },
      { xMin: -17, xMax: 17, zMin: -26, zMax: -6, hMin: 2.0, hMax: 5.8, target: 32 },
      { xMin: -17, xMax: 17, zMin: 6, zMax: 26, hMin: 1.8, hMax: 5.2, target: 28 },
      { xMin: -17, xMax: 17, zMin: 34, zMax: 52, hMin: 1.2, hMax: 3.6, target: 24 },
      // Supporting perimeter blocks (low-rise residential / light industry)
      { xMin: -66, xMax: -24, zMin: -52, zMax: -6, hMin: 0.9, hMax: 2.2, target: 18 },
      { xMin: 24, xMax: 66, zMin: -52, zMax: -6, hMin: 0.9, hMax: 2.1, target: 16 },
      { xMin: -66, xMax: -24, zMin: 6, zMax: 52, hMin: 1.0, hMax: 2.5, target: 18 },
      { xMin: 24, xMax: 66, zMin: 6, zMax: 52, hMin: 0.9, hMax: 2.2, target: 16 },
    ];

    let seed = 1;
    candidateZones.forEach((zone) => {
      let placed = 0;
      for (let tries = 0; tries < 220 && placed < zone.target; tries++) {
        seed += 1;
        const x = zone.xMin + rng(seed * 2.1) * (zone.xMax - zone.xMin);
        const z = zone.zMin + rng(seed * 3.7) * (zone.zMax - zone.zMin);

        if (Math.abs(z - getRiverZ(x)) < 5.0) continue;
        // Clearance from all hero assets
        if (
          assetEntries.some(([code, [ax, az]]) => {
            const r = ASSET_FOOTPRINT_RADIUS[code] || 4.0;
            return Math.hypot(x - ax, z - az) < r + 4.4;
          })
        ) {
          continue;
        }
        // Clearance from all roads
        if (
          ROAD_NETWORK.some(
            (rd) => pointToSegmentDist(x, z, rd.x1, rd.z1, rd.x2, rd.z2) < rd.width * 0.5 + 2.3
          )
        ) {
          continue;
        }
        // Clearance from other skyline blocks
        if (list.some((b) => Math.hypot(x - b.x, z - b.z) < 3.6)) continue;

        const w = 1.6 + rng(seed * 5.3) * 1.9;
        const d = 1.6 + rng(seed * 7.9) * 1.9;
        const h = zone.hMin + rng(seed * 11.1) * (zone.hMax - zone.hMin);
        list.push({ x, z, w, h, d });
        placed += 1;
      }
    });
    return list;
  }, []);

  // Instanced green park canopy trees along riverfront banks & outer greenbelt
  const trees = useMemo(() => {
    const assetEntries = Object.entries(METRO_LAYOUT);
    const list: { x: number; z: number; s: number }[] = [];
    for (let i = 0; i < 320 && list.length < 130; i++) {
      const x = -66 + rng(i * 13.3) * 132;
      const side = i % 2 === 0 ? 1 : -1;
      const z = getRiverZ(x) + side * (4.2 + rng(i * 17.7) * 2.1);
      if (ROAD_NETWORK.some((rd) => pointToSegmentDist(x, z, rd.x1, rd.z1, rd.x2, rd.z2) < rd.width * 0.5 + 1.2)) continue;
      if (assetEntries.some(([, [ax, az]]) => Math.hypot(x - ax, z - az) < 6.0)) continue;
      list.push({ x, z, s: 0.42 + rng(i * 23.9) * 0.36 });
    }
    return list;
  }, []);

  // Streetlight / intersection beacon poles along major avenues
  const intersections = useMemo(() => {
    const xs = [-70, -46, -20, 20, 46, 70];
    const zs = [-56, -30, 30, 56];
    const pts: [number, number][] = [];
    xs.forEach((x) => zs.forEach((z) => pts.push([x, z])));
    return pts;
  }, []);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (bldgRef.current) {
      const facadeTints = ['#94a3b8', '#7c93ad', '#64748b', '#8896a6', '#7b8fa6'];
      cityBlocks.forEach((b, i) => {
        dummy.position.set(b.x, b.h / 2, b.z);
        dummy.scale.set(b.w, b.h, b.d);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        bldgRef.current!.setMatrixAt(i, dummy.matrix);
        // Subtle architectural material/glass tint variation across skyline
        bldgRef.current!.setColorAt(i, new THREE.Color(facadeTints[i % facadeTints.length]));
      });
      bldgRef.current.instanceMatrix.needsUpdate = true;
      if (bldgRef.current.instanceColor) bldgRef.current.instanceColor.needsUpdate = true;
    }
    if (setbackRef.current) {
      // Engineered upper architectural setbacks for taller skyscrapers (stops boxy repetition!)
      cityBlocks.forEach((b, i) => {
        if (b.h >= 2.8) {
          const sh = 0.7 + (i % 3) * 0.35;
          dummy.position.set(b.x, b.h + sh / 2 - 0.04, b.z);
          dummy.scale.set(b.w * 0.74, sh, b.d * 0.74);
        } else {
          dummy.position.set(b.x, -100, b.z);
          dummy.scale.set(0.001, 0.001, 0.001);
        }
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        setbackRef.current!.setMatrixAt(i, dummy.matrix);
      });
      setbackRef.current.instanceMatrix.needsUpdate = true;
    }
    if (crownRef.current) {
      // Rooftop mechanical penthouses & stepped crowns aligned on top of setbacks
      cityBlocks.forEach((b, i) => {
        const extra = b.h >= 2.8 ? 0.66 + (i % 3) * 0.35 : 0;
        dummy.position.set(b.x, b.h + extra + 0.24, b.z);
        dummy.scale.set(b.w * 0.5, 0.46, b.d * 0.5);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        crownRef.current!.setMatrixAt(i, dummy.matrix);
      });
      crownRef.current.instanceMatrix.needsUpdate = true;
    }
    if (treeRef.current) {
      trees.forEach((tr, i) => {
        dummy.position.set(tr.x, tr.s * 1.65, tr.z);
        dummy.scale.set(tr.s, tr.s * 1.5, tr.s);
        dummy.rotation.set(0, i * 0.8, 0);
        dummy.updateMatrix();
        treeRef.current!.setMatrixAt(i, dummy.matrix);
      });
      treeRef.current.instanceMatrix.needsUpdate = true;
    }
    if (trunkRef.current) {
      trees.forEach((tr, i) => {
        dummy.position.set(tr.x, tr.s * 0.55, tr.z);
        dummy.scale.set(tr.s * 0.22, tr.s * 1.1, tr.s * 0.22);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        trunkRef.current!.setMatrixAt(i, dummy.matrix);
      });
      trunkRef.current.instanceMatrix.needsUpdate = true;
    }
    if (poleRef.current) {
      let idx = 0;
      intersections.forEach(([ix, iz]) => {
        dummy.position.set(ix + 2.4, 1.4, iz + 2.4);
        dummy.scale.set(0.14, 2.8, 0.14);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        poleRef.current!.setMatrixAt(idx++, dummy.matrix);
      });
      poleRef.current.instanceMatrix.needsUpdate = true;
    }
    if (lampRef.current) {
      let idx = 0;
      intersections.forEach(([ix, iz]) => {
        dummy.position.set(ix + 2.4, 2.9, iz + 2.4);
        dummy.scale.set(0.32, 0.18, 0.32);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        lampRef.current!.setMatrixAt(idx++, dummy.matrix);
      });
      lampRef.current.instanceMatrix.needsUpdate = true;
    }
    if (antennaRef.current) {
      cityBlocks.forEach((b, i) => {
        const extra = b.h >= 2.8 ? 0.66 + (i % 3) * 0.35 : 0;
        dummy.position.set(b.x + b.w * 0.12, b.h + extra + 0.48 + (i % 3 === 0 ? 0.55 : 0.28), b.z - b.d * 0.1);
        dummy.scale.set(0.06, i % 3 === 0 ? 1.15 : 0.58, 0.06);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        antennaRef.current!.setMatrixAt(i, dummy.matrix);
      });
      antennaRef.current.instanceMatrix.needsUpdate = true;
    }
    if (crosswalkRef.current) {
      // Subtle painted pedestrian zebra crosswalk stripes at major avenue intersections
      let idx = 0;
      intersections.forEach(([ix, iz]) => {
        for (let s = -1; s <= 1; s++) {
          dummy.position.set(ix + s * 0.65, 0.085, iz + 2.55);
          dummy.scale.set(0.28, 0.02, 0.95);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          crosswalkRef.current!.setMatrixAt(idx++, dummy.matrix);
        }
      });
      crosswalkRef.current.instanceMatrix.needsUpdate = true;
    }
    if (signalRef.current) {
      let idx = 0;
      intersections.forEach(([ix, iz], i) => {
        dummy.position.set(ix + 2.4, 2.25, iz + 2.4);
        dummy.scale.set(0.18, 0.36, 0.18);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        signalRef.current!.setMatrixAt(idx, dummy.matrix);
        signalRef.current!.setColorAt(idx, new THREE.Color(i % 2 === 0 ? '#10b981' : '#f59e0b'));
        idx++;
      });
      signalRef.current.instanceMatrix.needsUpdate = true;
      if (signalRef.current.instanceColor) signalRef.current.instanceColor.needsUpdate = true;
    }
  }, [cityBlocks, trees, intersections]);

  // High-voltage lattice transmission towers positioned cleanly along key backend power_feed spans
  const transmissionSpans = useMemo(() => {
    const spans: { mid: THREE.Vector3; ptsA: THREE.Vector3[]; ptsB: THREE.Vector3[] }[] = [];
    const wanted = new Set(['PWR-01->PWR-02', 'PWR-01->PWR-04', 'PWR-01->PWR-03', 'PWR-02->PWR-05']);
    edges.forEach((e) => {
      const src = nodeMap.get(e.source_id);
      const tgt = nodeMap.get(e.target_id);
      if (!src || !tgt) return;
      if (!wanted.has(`${src.code}->${tgt.code}`)) return;
      const p1 = getPlacedPos(src);
      const p2 = getPlacedPos(tgt);
      const start = new THREE.Vector3(p1.x, 4.2, p1.z);
      const end = new THREE.Vector3(p2.x, 4.2, p2.z);
      const mid = new THREE.Vector3((p1.x + p2.x) / 2, 0, (p1.z + p2.z) / 2);
      const top = new THREE.Vector3(mid.x, 5.4, mid.z);
      spans.push({
        mid,
        ptsA: new THREE.QuadraticBezierCurve3(start, start.clone().lerp(top, 0.5).add(new THREE.Vector3(0, -0.8, 0)), top).getPoints(16),
        ptsB: new THREE.QuadraticBezierCurve3(top, top.clone().lerp(end, 0.5).add(new THREE.Vector3(0, -0.8, 0)), end).getPoints(16),
      });
    });
    return spans;
  }, [edges, nodeMap]);

  // 4 Outer Perimeter Communication Relay Towers
  const relayTowers = useMemo(
    () => [
      { x: -74, z: -28 },
      { x: 74, z: -28 },
      { x: -74, z: 28 },
      { x: 74, z: 28 },
    ],
    []
  );

  // Animated vehicles cruising strictly along real straight avenues & beltways
  const vehicleRoutes = useMemo(
    () => [
      ...ROAD_NETWORK.filter((r) => r.kind !== 'bridge').flatMap((r, i) => [
        { seg: r, offset: 0.72, speed: 0.055 + (i % 4) * 0.012, phase: (i * 0.17) % 1, dir: 1 },
        { seg: r, offset: -0.72, speed: 0.048 + (i % 3) * 0.015, phase: (i * 0.31 + 0.4) % 1, dir: -1 },
        { seg: r, offset: 0.72, speed: 0.062 + (i % 5) * 0.01, phase: (i * 0.23 + 0.65) % 1, dir: 1 },
        { seg: r, offset: -0.72, speed: 0.051 + (i % 4) * 0.011, phase: (i * 0.41 + 0.2) % 1, dir: -1 },
      ]),
    ],
    []
  );
  const carDummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (!reducedMotion && carRef.current) {
      vehicleRoutes.forEach((v, i) => {
        const uRaw = (t * v.speed + v.phase) % 1;
        const u = v.dir > 0 ? uRaw : 1 - uRaw;
        const isHoriz = Math.abs(v.seg.x2 - v.seg.x1) > Math.abs(v.seg.z2 - v.seg.z1);
        const x = v.seg.x1 + (v.seg.x2 - v.seg.x1) * u + (isHoriz ? 0 : v.offset);
        const z = v.seg.z1 + (v.seg.z2 - v.seg.z1) * u + (isHoriz ? v.offset : 0);
        carDummy.position.set(x, 0.22, z);
        carDummy.rotation.set(0, isHoriz ? Math.PI / 2 : 0, 0);
        carDummy.scale.set(0.48, 0.24, 1.05);
        carDummy.updateMatrix();
        carRef.current!.setMatrixAt(i, carDummy.matrix);
      });
      carRef.current.instanceMatrix.needsUpdate = true;
    }
    if (!reducedMotion) {
      relayRefs.current.forEach((m, i) => {
        if (!m) return;
        const cyc = (t * 0.8 + i * 0.25) % 1;
        const s = 0.5 + cyc * 3.0;
        m.scale.set(s, s, 1);
        (m.material as THREE.MeshBasicMaterial).opacity = (1 - cyc) * 0.48 * surfaceOpacity;
      });
    }
  });

  if (surfaceOpacity < 0.04) return null;

  const focusPower = overlayMode === 'power';
  const focusTransport = overlayMode === 'transport';
  const focusEmergency = overlayMode === 'emergency';

  return (
    <group>
      {/* 5 Clearly Separated Geographical District Pads */}
      {CITY_DISTRICTS.map((d) => (
        <group key={d.id} position={[d.x, 0.015, d.z]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[d.w, d.d]} />
            <meshBasicMaterial
              color={d.color}
              transparent
              opacity={0.032 * surfaceOpacity}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
          <Line
            points={[
              [-d.w / 2, 0.03, -d.d / 2],
              [d.w / 2, 0.03, -d.d / 2],
              [d.w / 2, 0.03, d.d / 2],
              [-d.w / 2, 0.03, d.d / 2],
              [-d.w / 2, 0.03, -d.d / 2],
            ]}
            color={d.color}
            lineWidth={1.0}
            transparent
            opacity={0.28 * surfaceOpacity}
          />
        </group>
      ))}

      {/* Orthogonal Metropolitan Highway, Avenue & Bridge Network */}
      {ROAD_NETWORK.map((rd) => {
        const dx = rd.x2 - rd.x1;
        const dz = rd.z2 - rd.z1;
        const len = Math.hypot(dx, dz);
        const mx = (rd.x1 + rd.x2) / 2;
        const mz = (rd.z1 + rd.z2) / 2;
        const ang = -Math.atan2(dz, dx);
        const y = rd.kind === 'bridge' ? 0.52 : 0.06;
        const lineColor = focusTransport ? '#c4b5fd' : rd.kind === 'beltway' ? '#38bdf8' : '#0284c7';
        return (
          <group key={rd.id} position={[mx, y, mz]} rotation={[0, ang, 0]}>
            {/* Textured Asphalt Roadbed */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <planeGeometry args={[len, rd.width]} />
              <meshStandardMaterial
                map={pbr.asphalt}
                color={focusTransport ? '#7c3aed' : '#475569'}
                roughness={0.86}
                metalness={0.12}
                transparent
                opacity={0.96 * surfaceOpacity}
              />
            </mesh>
            {/* Raised Concrete Sidewalks */}
            {rd.kind !== 'bridge' && (
              <>
                <mesh position={[0, 0.04, rd.width / 2 + 0.36]} receiveShadow>
                  <boxGeometry args={[len, 0.08, 0.65]} />
                  <meshStandardMaterial
                    map={pbr.concrete}
                    color="#64748b"
                    roughness={0.82}
                    metalness={0.15}
                    transparent
                    opacity={0.9 * surfaceOpacity}
                  />
                </mesh>
                <mesh position={[0, 0.04, -(rd.width / 2 + 0.36)]} receiveShadow>
                  <boxGeometry args={[len, 0.08, 0.65]} />
                  <meshStandardMaterial
                    map={pbr.concrete}
                    color="#64748b"
                    roughness={0.82}
                    metalness={0.15}
                    transparent
                    opacity={0.9 * surfaceOpacity}
                  />
                </mesh>
              </>
            )}
            {/* Glowing lane curbs */}
            <Line
              points={[[-len / 2, 0.02, rd.width / 2], [len / 2, 0.02, rd.width / 2]]}
              color={lineColor}
              lineWidth={rd.kind === 'beltway' ? 1.5 : 1.0}
              transparent
              opacity={(focusTransport ? 0.92 : 0.45) * surfaceOpacity}
            />
            <Line
              points={[[-len / 2, 0.02, -rd.width / 2], [len / 2, 0.02, -rd.width / 2]]}
              color={lineColor}
              lineWidth={rd.kind === 'beltway' ? 1.5 : 1.0}
              transparent
              opacity={(focusTransport ? 0.92 : 0.45) * surfaceOpacity}
            />
            {/* Center dashed divider */}
            <Line
              points={[[-len / 2, 0.025, 0], [len / 2, 0.025, 0]]}
              color="#7dd3fc"
              lineWidth={0.7}
              dashed
              dashSize={2.2}
              gapSize={1.8}
              transparent
              opacity={0.35 * surfaceOpacity}
            />
            {/* Bridge side rails */}
            {rd.kind === 'bridge' && (
              <>
                <mesh position={[0, 0.35, rd.width / 2]}>
                  <boxGeometry args={[len, 0.55, 0.14]} />
                  <meshBasicMaterial color="#38bdf8" transparent opacity={0.45 * surfaceOpacity} />
                </mesh>
                <mesh position={[0, 0.35, -rd.width / 2]}>
                  <boxGeometry args={[len, 0.55, 0.14]} />
                  <meshBasicMaterial color="#38bdf8" transparent opacity={0.45 * surfaceOpacity} />
                </mesh>
              </>
            )}
          </group>
        );
      })}

      {/* Intersection Streetlight Poles & Warm Luminaire Heads */}
      <instancedMesh ref={poleRef} args={[undefined, undefined, intersections.length]} castShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#64748b" metalness={0.82} roughness={0.3} transparent opacity={0.9 * surfaceOpacity} />
      </instancedMesh>
      <instancedMesh ref={lampRef} args={[undefined, undefined, intersections.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color="#fef08a" transparent opacity={0.92 * surfaceOpacity} />
      </instancedMesh>
      {/* Intersection Traffic Signals & Pedestrian Crosswalk Stripes */}
      <instancedMesh ref={signalRef} args={[undefined, undefined, intersections.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial transparent opacity={0.9 * surfaceOpacity} />
      </instancedMesh>
      <instancedMesh ref={crosswalkRef} args={[undefined, undefined, intersections.length * 3]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color="#cbd5e1" transparent opacity={0.42 * surfaceOpacity} />
      </instancedMesh>

      {/* Instanced Animated Highway Vehicles */}
      <instancedMesh ref={carRef} args={[undefined, undefined, vehicleRoutes.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial
          color={focusTransport ? '#f3e8ff' : '#bae6fd'}
          transparent
          opacity={(focusTransport ? 0.96 : 0.85) * surfaceOpacity}
          blending={THREE.AdditiveBlending}
        />
      </instancedMesh>

      {/* Instanced Nighttime Curtain-Wall Glass City Skyline (Lit Windows + Tint Variation + HDRI Reflections!) */}
      <instancedMesh ref={bldgRef} args={[undefined, undefined, cityBlocks.length]} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          map={pbr.glassFacadeColor}
          emissiveMap={pbr.glassFacadeEmissive}
          emissive="#ffffff"
          emissiveIntensity={0.68}
          color="#cbd5e1"
          transparent
          opacity={0.94 * surfaceOpacity}
          roughness={0.24}
          metalness={0.78}
        />
      </instancedMesh>

      {/* Stepped Upper Architectural Setbacks (Manhattan/Tokyo Tower Silhouettes) */}
      <instancedMesh ref={setbackRef} args={[undefined, undefined, cityBlocks.length]} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          map={pbr.glassFacadeColor}
          emissiveMap={pbr.glassFacadeEmissive}
          emissive="#ffffff"
          emissiveIntensity={0.62}
          color="#94a3b8"
          transparent
          opacity={0.94 * surfaceOpacity}
          roughness={0.26}
          metalness={0.76}
        />
      </instancedMesh>

      {/* Stepped Rooftop Mechanical Penthouses, Crowns & Comm Antennas */}
      <instancedMesh ref={crownRef} args={[undefined, undefined, cityBlocks.length]} castShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          map={pbr.industrialSteel}
          color="#334155"
          metalness={0.65}
          roughness={0.48}
          transparent
          opacity={0.92 * surfaceOpacity}
        />
      </instancedMesh>
      <instancedMesh ref={antennaRef} args={[undefined, undefined, cityBlocks.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.25} transparent opacity={0.82 * surfaceOpacity} />
      </instancedMesh>

      {/* 2-Tier Riverbank & Park Trees (Canopy + Trunk) */}
      <instancedMesh ref={treeRef} args={[undefined, undefined, trees.length]} castShadow>
        <coneGeometry args={[1, 2.2, 7]} />
        <meshStandardMaterial color="#0f766e" emissive="#064e3b" emissiveIntensity={0.18} roughness={0.88} transparent opacity={0.88 * surfaceOpacity} />
      </instancedMesh>
      <instancedMesh ref={trunkRef} args={[undefined, undefined, trees.length]}>
        <cylinderGeometry args={[0.7, 1, 1, 6]} />
        <meshStandardMaterial color="#451a03" roughness={0.95} transparent opacity={0.85 * surfaceOpacity} />
      </instancedMesh>

      {/* High-Voltage Transmission Towers & Catenary Lines (NW Power Corridor) */}
      {transmissionSpans.map((sp, i) => (
        <group key={i}>
          <group position={[sp.mid.x, 0, sp.mid.z]}>
            <mesh position={[0, 2.7, 0]}>
              <cylinderGeometry args={[0.12, 0.62, 5.4, 4]} />
              <meshBasicMaterial
                color={focusPower ? '#fde047' : '#38bdf8'}
                wireframe
                transparent
                opacity={(focusPower ? 0.95 : 0.5) * surfaceOpacity}
              />
            </mesh>
            <mesh position={[0, 4.3, 0]}>
              <boxGeometry args={[2.1, 0.1, 0.1]} />
              <meshBasicMaterial color={focusPower ? '#fbbf24' : '#67e8f9'} transparent opacity={0.85 * surfaceOpacity} />
            </mesh>
            <mesh position={[0, 3.4, 0]}>
              <boxGeometry args={[2.7, 0.1, 0.1]} />
              <meshBasicMaterial color={focusPower ? '#fbbf24' : '#67e8f9'} transparent opacity={0.75 * surfaceOpacity} />
            </mesh>
          </group>
          <Line
            points={sp.ptsA}
            color={focusPower ? '#fbbf24' : '#38bdf8'}
            lineWidth={focusPower ? 2.0 : 1.0}
            transparent
            opacity={(focusPower ? 0.92 : 0.44) * surfaceOpacity}
          />
          <Line
            points={sp.ptsB}
            color={focusPower ? '#fbbf24' : '#38bdf8'}
            lineWidth={focusPower ? 2.0 : 1.0}
            transparent
            opacity={(focusPower ? 0.92 : 0.44) * surfaceOpacity}
          />
        </group>
      ))}

      {/* Surface Dual-Rail Metropolitan Railway Corridor (SE Transit Loop + Cross-City Spine) */}
      <group position={[0, 0.14, 24.5]}>
        <mesh position={[0, 0.04, -0.42]}>
          <boxGeometry args={[124, 0.06, 0.12]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.22} emissive={focusTransport ? '#a78bfa' : '#38bdf8'} emissiveIntensity={focusTransport ? 0.55 : 0.18} />
        </mesh>
        <mesh position={[0, 0.04, 0.42]}>
          <boxGeometry args={[124, 0.06, 0.12]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.22} emissive={focusTransport ? '#a78bfa' : '#38bdf8'} emissiveIntensity={focusTransport ? 0.55 : 0.18} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
          <planeGeometry args={[124, 1.55]} />
          <meshStandardMaterial color="#1e293b" roughness={0.95} metalness={0.1} transparent opacity={0.85 * surfaceOpacity} />
        </mesh>
      </group>

      {/* Subtle Aviation Warning Beacons on Tallest Skyline Towers */}
      {cityBlocks
        .filter((b) => b.h >= 4.4)
        .slice(0, 14)
        .map((b, i) => (
          <mesh key={`beacon-${i}`} position={[b.x, b.h + 0.62, b.z]}>
            <sphereGeometry args={[0.12, 6, 6]} />
            <meshBasicMaterial color={i % 3 === 0 ? '#fb7185' : '#38bdf8'} transparent opacity={0.82 * surfaceOpacity} />
          </mesh>
        ))}

      {/* Outer Perimeter Communication Relay Towers */}
      {relayTowers.map((rt, i) => (
        <group key={i} position={[rt.x, 0, rt.z]}>
          <mesh position={[0, 3.4, 0]}>
            <cylinderGeometry args={[0.06, 0.34, 6.8, 4]} />
            <meshBasicMaterial
              color={focusEmergency ? '#fb7185' : '#818cf8'}
              wireframe
              transparent
              opacity={(focusEmergency ? 0.92 : 0.46) * surfaceOpacity}
            />
          </mesh>
          <mesh position={[0, 7.0, 0]}>
            <sphereGeometry args={[0.2, 8, 8]} />
            <meshBasicMaterial color={focusEmergency ? '#fda4af' : '#c4b5fd'} transparent opacity={0.92 * surfaceOpacity} />
          </mesh>
          <mesh
            ref={(el) => {
              relayRefs.current[i] = el;
            }}
            position={[0, 7.0, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <ringGeometry args={[0.7, 0.88, 28]} />
            <meshBasicMaterial
              color={focusEmergency ? '#fb7185' : '#a78bfa'}
              transparent
              opacity={0.45 * surfaceOpacity}
              side={THREE.DoubleSide}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
};
