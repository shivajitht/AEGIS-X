import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { DepEdge, InfraNode } from '../types';
import { classifyConnectionCategory, getPlacedPos } from './metroLayout';

/**
 * Scaled Subterranean Utility Cutaway aligned 1:1 with the 148 x 120 metropolitan grid:
 * - Water mains (y = -2.2) along real `water_supply` / `hydrant_pressure` edges
 * - HV electric cable ducts (y = -3.8) along real `power_feed` / `backup_feed` edges
 * - Fiber-optic comms trunks (y = -1.4) along real `dispatch_coord` / `capacity_pressure` edges
 * - Deep Metro Subway Tunnel (y = -5.4) connecting TRN-01, TRN-03, TRN-04 & TRN-05 with live trains!
 * - Vertical utility risers connecting every surface facility straight down to its buried conduit.
 */
export const UndergroundLayer: React.FC<{
  nodes: InfraNode[];
  edges: DepEdge[];
  visible: boolean;
  overlayMode: string;
  reducedMotion: boolean;
}> = ({ nodes, edges, visible, overlayMode, reducedMotion }) => {
  const trainARef = useRef<THREE.Mesh>(null);
  const trainBRef = useRef<THREE.Mesh>(null);
  const pulseRefs = useRef<(THREE.Mesh | null)[]>([]);

  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const placedMap = useMemo(() => {
    const m = new Map<number, { x: number; z: number }>();
    nodes.forEach((n) => m.set(n.id, getPlacedPos(n)));
    return m;
  }, [nodes]);

  const conduits = useMemo(() => {
    return edges
      .map((e) => {
        const src = nodeMap.get(e.source_id);
        const tgt = nodeMap.get(e.target_id);
        const p1 = placedMap.get(e.source_id);
        const p2 = placedMap.get(e.target_id);
        if (!src || !tgt || !p1 || !p2) return null;
        const cat = classifyConnectionCategory(e.relationship_type);
        const y = cat === 'water' ? -2.2 : cat === 'power' ? -3.8 : cat === 'transport' ? -5.4 : -1.4;
        const radius = cat === 'water' ? 0.24 : cat === 'power' ? 0.16 : cat === 'transport' ? 0.34 : 0.11;
        const color = cat === 'water' ? '#06b6d4' : cat === 'power' ? '#fbbf24' : cat === 'transport' ? '#a78bfa' : '#fb7185';
        // Orthogonal utility-corridor routing (clean 90-degree city mains, never diagonal spaghetti!)
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(p1.x, y, p1.z),
          new THREE.Vector3((p1.x + p2.x) / 2, y, p1.z),
          new THREE.Vector3((p1.x + p2.x) / 2, y, p2.z),
          new THREE.Vector3(p2.x, y, p2.z),
        ]);
        const geo = new THREE.TubeGeometry(curve, 24, radius, 8, false);
        return { id: e.id, cat, color, curve, geo };
      })
      .filter(Boolean) as {
      id: number;
      cat: 'power' | 'water' | 'transport' | 'emergency';
      color: string;
      curve: THREE.CatmullRomCurve3;
      geo: THREE.TubeGeometry;
    }[];
  }, [edges, nodeMap, placedMap]);

  // Deep East-West & South Metro Subway Loop linking TRN hubs & Civic Core
  const subwayCurve = useMemo(() => {
    return new THREE.CatmullRomCurve3([
      new THREE.Vector3(-64, -5.4, 16),
      new THREE.Vector3(-33, -5.4, 16),
      new THREE.Vector3(0, -5.4, 16),
      new THREE.Vector3(33, -5.4, 16),
      new THREE.Vector3(58, -5.4, 16),
      new THREE.Vector3(58, -5.4, 43),
      new THREE.Vector3(33, -5.4, 43),
      new THREE.Vector3(-33, -5.4, 43),
    ]);
  }, []);
  const subwayGeo = useMemo(() => new THREE.TubeGeometry(subwayCurve, 96, 0.58, 12, false), [subwayCurve]);

  useEffect(() => {
    return () => {
      conduits.forEach((c) => c.geo.dispose());
      subwayGeo.dispose();
    };
  }, [conduits, subwayGeo]);

  useFrame((state) => {
    if (!visible || reducedMotion) return;
    const t = state.clock.getElapsedTime();
    if (trainARef.current) trainARef.current.position.copy(subwayCurve.getPointAt((t * 0.08) % 1));
    if (trainBRef.current) trainBRef.current.position.copy(subwayCurve.getPointAt((t * 0.08 + 0.5) % 1));
    pulseRefs.current.forEach((m, i) => {
      const c = conduits[i];
      if (!m || !c) return;
      m.position.copy(c.curve.getPointAt((t * 0.2 + i * 0.13) % 1));
    });
  });

  if (!visible) return null;

  return (
    <group>
      {/* Subterranean chamber floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -6.4, 0]}>
        <planeGeometry args={[168, 134]} />
        <meshBasicMaterial color="#020a18" transparent opacity={0.85} />
      </mesh>

      {/* Vertical utility risers dropping straight from every asset to its conduit layer */}
      {nodes.map((n) => {
        const p = placedMap.get(n.id);
        if (!p) return null;
        const depth = n.sector === 'transport' ? 5.4 : n.sector === 'power' ? 3.8 : n.sector === 'water' ? 2.2 : 2.2;
        const col = n.sector === 'power' ? '#fbbf24' : n.sector === 'water' ? '#06b6d4' : n.sector === 'transport' ? '#a78bfa' : '#34d399';
        return (
          <mesh key={n.id} position={[p.x, -depth / 2, p.z]}>
            <cylinderGeometry args={[0.16, 0.16, depth, 8]} />
            <meshBasicMaterial color={col} transparent opacity={0.58} />
          </mesh>
        );
      })}

      {/* Deep Metro Subway Bore + Ribbed Concrete Liner Rings + 2 Underground Stations + 2 Trains */}
      <mesh geometry={subwayGeo}>
        <meshStandardMaterial color="#4c1d95" emissive="#6d28d9" emissiveIntensity={0.32} roughness={0.62} metalness={0.35} transparent opacity={0.52} />
      </mesh>
      {/* Underground Station Platforms below TRN-01 & HLT-01 */}
      {[
        { x: 33, z: 16, col: '#c4b5fd' },
        { x: -33, z: 16, col: '#67e8f9' },
        { x: 0, z: 16, col: '#93c5fd' },
      ].map((st, idx) => (
        <group key={idx} position={[st.x, -5.9, st.z]}>
          <mesh>
            <boxGeometry args={[6.4, 0.5, 3.2]} />
            <meshStandardMaterial color="#334155" emissive={st.col} emissiveIntensity={0.28} metalness={0.55} roughness={0.4} />
          </mesh>
          <mesh position={[0, 1.35, 0]}>
            <boxGeometry args={[5.8, 0.14, 2.4]} />
            <meshBasicMaterial color={st.col} transparent opacity={0.65} />
          </mesh>
        </group>
      ))}
      <mesh ref={trainARef}>
        <boxGeometry args={[2.4, 0.58, 0.65]} />
        <meshBasicMaterial color="#f3e8ff" blending={THREE.AdditiveBlending} />
      </mesh>
      <mesh ref={trainBRef}>
        <boxGeometry args={[2.4, 0.58, 0.65]} />
        <meshBasicMaterial color="#67e8f9" blending={THREE.AdditiveBlending} />
      </mesh>

      {/* Deep Sewage Interceptor Trunk Pipelines (y = -2.95) */}
      {[
        { pos: [0, -2.95, -24] as [number, number, number], size: [116, 0.34, 0.34] as [number, number, number] },
        { pos: [0, -2.95, 29] as [number, number, number], size: [116, 0.34, 0.34] as [number, number, number] },
      ].map((sw, idx) => (
        <mesh key={`sewage-${idx}`} position={sw.pos}>
          <boxGeometry args={sw.size} />
          <meshStandardMaterial
            color="#0f766e"
            emissive="#14b8a6"
            emissiveIntensity={overlayMode === 'water' ? 0.42 : 0.16}
            metalness={0.72}
            roughness={0.35}
            transparent
            opacity={0.72}
          />
        </mesh>
      ))}

      {/* Ribbed Concrete Underground Maintenance Chambers at Major Corridor Intersections */}
      {[
        [-46, -24],
        [-20, -24],
        [20, -24],
        [46, 29],
        [-20, 29],
      ].map(([cx, cz], idx) => (
        <group key={`chamber-${idx}`} position={[cx, -2.95, cz]}>
          <mesh>
            <cylinderGeometry args={[1.35, 1.45, 2.2, 16]} />
            <meshStandardMaterial color="#334155" metalness={0.55} roughness={0.5} emissive="#22d3ee" emissiveIntensity={0.14} transparent opacity={0.84} />
          </mesh>
          <mesh position={[0, 1.16, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.8, 1.28, 16]} />
            <meshBasicMaterial color="#14b8a6" transparent opacity={0.55} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}

      {/* Subterranean Water Booster Pumping Stations beneath WTR-01 & WTR-03 */}
      {[
        [58, -43],
        [33, -16],
      ].map(([px, pz], idx) => (
        <group key={`pump-${idx}`} position={[px, -2.2, pz]}>
          <mesh>
            <boxGeometry args={[3.4, 1.4, 2.8]} />
            <meshStandardMaterial color="#0e7490" emissive="#06b6d4" emissiveIntensity={0.35} metalness={0.75} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0.78, 0]}>
            <boxGeometry args={[2.2, 0.16, 1.8]} />
            <meshBasicMaterial color="#67e8f9" transparent opacity={0.7} />
          </mesh>
        </group>
      ))}

      {/* Orthogonal Subterranean Utility Conduits with Pipe Junction Collars */}
      {conduits.map((c, i) => {
        const dimmed =
          (overlayMode === 'power' && c.cat !== 'power') ||
          (overlayMode === 'water' && c.cat !== 'water') ||
          (overlayMode === 'transport' && c.cat !== 'transport') ||
          (overlayMode === 'emergency' && c.cat !== 'emergency');
        const midPt = c.curve.getPointAt(0.5);
        return (
          <React.Fragment key={c.id}>
            <mesh geometry={c.geo}>
              <meshStandardMaterial
                color={c.color}
                emissive={c.color}
                emissiveIntensity={dimmed ? 0.08 : 0.36}
                metalness={0.78}
                roughness={0.28}
                transparent
                opacity={dimmed ? 0.12 : 0.88}
              />
            </mesh>
            {/* Flanged maintenance junction collar */}
            {!dimmed && (
              <mesh position={[midPt.x, midPt.y, midPt.z]}>
                <sphereGeometry args={[c.cat === 'water' ? 0.42 : 0.28, 10, 10]} />
                <meshStandardMaterial color="#64748b" metalness={0.85} roughness={0.25} emissive={c.color} emissiveIntensity={0.22} />
              </mesh>
            )}
            {!dimmed && !reducedMotion && i % 2 === 0 && (
              <mesh
                ref={(el) => {
                  pulseRefs.current[i] = el;
                }}
              >
                <sphereGeometry args={[0.26, 8, 8]} />
                <meshBasicMaterial color="#ffffff" blending={THREE.AdditiveBlending} />
              </mesh>
            )}
          </React.Fragment>
        );
      })}
    </group>
  );
};
