import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';

interface RoadEdge {
  from: { x: number; z: number };
  to: { x: number; z: number };
  critical?: boolean;
}

/**
 * Clean, clutter-free holographic architectural ground plane:
 * - Zero random wireframe cubes
 * - Glowing metropolitan road corridors directly linking real infrastructure assets
 * - Sleek cyan river channel flowing beneath TRN-02 Skyway Bridge
 * - Concentric projection table rings & rotating radar sweep
 * - Subtle atmospheric dust motes
 */
export const HoloCityEnvironment: React.FC<{
  roads: RoadEdge[];
  reducedMotion: boolean;
}> = ({ roads, reducedMotion }) => {
  const sweepRef = useRef<THREE.Mesh>(null);
  const motesRef = useRef<THREE.Points>(null);

  // Subtle holographic river flowing diagonally east-west past water plants & under bridge
  const riverGeo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = -32; i <= 32; i += 3) {
      pts.push(new THREE.Vector3(i, 0.02, Math.sin(i * 0.14) * 2.6 + 0.5));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    return new THREE.TubeGeometry(curve, 72, 1.35, 8, false);
  }, []);
  useEffect(() => () => riverGeo.dispose(), [riverGeo]);

  // Subtle floating dust motes (very sparse for clean look)
  const motePositions = useMemo(() => {
    const count = 220;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = (i * 2.39996) % (Math.PI * 2);
      const r = 4 + ((i * 7.13) % 24);
      arr[i * 3] = Math.cos(a) * r;
      arr[i * 3 + 1] = ((i * 3.17) % 10) + 0.6;
      arr[i * 3 + 2] = Math.sin(a) * r;
    }
    return arr;
  }, []);

  useFrame((state) => {
    if (reducedMotion) return;
    const t = state.clock.getElapsedTime();
    if (sweepRef.current) sweepRef.current.rotation.z = -t * 0.18;
    if (motesRef.current) motesRef.current.rotation.y = t * 0.018;
  });

  return (
    <group>
      {/* Sleek deep-navy holographic ground disc */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <circleGeometry args={[32, 96]} />
        <meshBasicMaterial color="#020b1e" transparent opacity={0.9} />
      </mesh>

      {/* Concentric architectural blueprint rings */}
      {[9.5, 16.5, 23.5, 30.2].map((r, idx) => (
        <mesh key={idx} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
          <ringGeometry args={[r, r + (idx === 3 ? 0.18 : 0.09), 128]} />
          <meshBasicMaterial
            color={idx === 3 ? '#22d3ee' : '#0ea5e9'}
            transparent
            opacity={idx === 3 ? 0.42 : 0.22}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* Holographic river channel */}
      <mesh geometry={riverGeo} scale={[1, 0.03, 1]}>
        <meshBasicMaterial
          color="#06b6d4"
          transparent
          opacity={0.22}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Ground-plane Holographic Road Network connecting real infrastructure locations */}
      {roads.map((road, idx) => {
        const dx = road.to.x - road.from.x;
        const dz = road.to.z - road.from.z;
        const len = Math.hypot(dx, dz);
        if (len < 0.5) return null;
        const midX = (road.from.x + road.to.x) / 2;
        const midZ = (road.from.z + road.to.z) / 2;
        const angle = -Math.atan2(dz, dx);
        const roadCol = road.critical ? '#f43f5e' : '#0ea5e9';
        return (
          <group key={idx} position={[midX, 0.04, midZ]} rotation={[0, angle, 0]}>
            {/* Translucent roadbed */}
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[len, 0.62]} />
              <meshBasicMaterial
                color={roadCol}
                transparent
                opacity={road.critical ? 0.2 : 0.12}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </mesh>
            {/* Glowing lane edge lines */}
            <Line
              points={[[-len / 2, 0.01, 0.28], [len / 2, 0.01, 0.28]]}
              color={road.critical ? '#fb7185' : '#22d3ee'}
              lineWidth={0.85}
              transparent
              opacity={road.critical ? 0.65 : 0.35}
            />
            <Line
              points={[[-len / 2, 0.01, -0.28], [len / 2, 0.01, -0.28]]}
              color={road.critical ? '#fb7185' : '#22d3ee'}
              lineWidth={0.85}
              transparent
              opacity={road.critical ? 0.65 : 0.35}
            />
          </group>
        );
      })}

      {/* Rotating radial holographic radar sweep */}
      <mesh ref={sweepRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
        <ringGeometry args={[1.2, 30.0, 64, 1, 0, Math.PI / 9]} />
        <meshBasicMaterial
          color="#22d3ee"
          transparent
          opacity={0.06}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Sparse atmospheric projection dust motes */}
      <points ref={motesRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            array={motePositions}
            count={motePositions.length / 3}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial
          color="#67e8f9"
          size={0.12}
          transparent
          opacity={0.35}
          sizeAttenuation
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </points>
    </group>
  );
};
