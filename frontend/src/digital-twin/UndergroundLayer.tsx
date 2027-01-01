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

      {/* Deep Metro Subway Bore + 2 Moving Glowing Trains */}
      <mesh geometry={subwayGeo}>
        <meshBasicMaterial color="#8b5cf6" wireframe transparent opacity={0.46} />
      </mesh>
      <mesh ref={trainARef}>
        <sphereGeometry args={[0.52, 10, 10]} />
        <meshBasicMaterial color="#f3e8ff" blending={THREE.AdditiveBlending} />
      </mesh>
      <mesh ref={trainBRef}>
        <sphereGeometry args={[0.52, 10, 10]} />
        <meshBasicMaterial color="#67e8f9" blending={THREE.AdditiveBlending} />
      </mesh>

      {/* Orthogonal Subterranean Utility Conduits */}
      {conduits.map((c, i) => {
        const dimmed =
          (overlayMode === 'power' && c.cat !== 'power') ||
          (overlayMode === 'water' && c.cat !== 'water') ||
          (overlayMode === 'transport' && c.cat !== 'transport') ||
          (overlayMode === 'emergency' && c.cat !== 'emergency');
        return (
          <React.Fragment key={c.id}>
            <mesh geometry={c.geo}>
              <meshBasicMaterial
                color={c.color}
                transparent
                opacity={dimmed ? 0.08 : 0.65}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
              />
            </mesh>
            {!dimmed && !reducedMotion && i % 2 === 0 && (
              <mesh
                ref={(el) => {
                  pulseRefs.current[i] = el;
                }}
              >
                <sphereGeometry args={[0.24, 8, 8]} />
                <meshBasicMaterial color="#ffffff" blending={THREE.AdditiveBlending} />
              </mesh>
            )}
          </React.Fragment>
        );
      })}
    </group>
  );
};
