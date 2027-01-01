import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getRiverZ } from './metroLayout';
import type { CityPBRTextures } from './pbrTextures';

/**
 * Upgraded PBR Metropolitan Terrain Foundation & Animated Reflective Nighttime River.
 */
export const HoloCityEnvironment: React.FC<{
  pbr: CityPBRTextures;
  reducedMotion: boolean;
  groundOpacity?: number;
}> = ({ pbr, reducedMotion, groundOpacity = 0.96 }) => {
  const sweepRef = useRef<THREE.Mesh>(null);
  const motesRef = useRef<THREE.Points>(null);

  const { riverGeo, bankNorthGeo, bankSouthGeo } = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const northPts: THREE.Vector3[] = [];
    const southPts: THREE.Vector3[] = [];
    for (let x = -84; x <= 84; x += 4) {
      const rz = getRiverZ(x);
      pts.push(new THREE.Vector3(x, 0.04, rz));
      northPts.push(new THREE.Vector3(x, 0.14, rz - 3.35));
      southPts.push(new THREE.Vector3(x, 0.14, rz + 3.35));
    }
    return {
      riverGeo: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 96, 3.1, 10, false),
      bankNorthGeo: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(northPts), 96, 0.34, 6, false),
      bankSouthGeo: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(southPts), 96, 0.34, 6, false),
    };
  }, []);
  useEffect(
    () => () => {
      riverGeo.dispose();
      bankNorthGeo.dispose();
      bankSouthGeo.dispose();
    },
    [riverGeo, bankNorthGeo, bankSouthGeo]
  );

  const motePositions = useMemo(() => {
    const count = 240;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = (i * 2.39996) % (Math.PI * 2);
      const r = 8 + ((i * 11.13) % 72);
      arr[i * 3] = Math.cos(a) * r;
      arr[i * 3 + 1] = ((i * 3.17) % 14) + 1.4;
      arr[i * 3 + 2] = Math.sin(a) * r * 0.8;
    }
    return arr;
  }, []);

  useFrame((state, delta) => {
    if (reducedMotion) return;
    const t = state.clock.getElapsedTime();
    if (sweepRef.current) sweepRef.current.rotation.z = -t * 0.1;
    if (motesRef.current) motesRef.current.rotation.y = t * 0.008;
    // Animate realistic river surface flow
    pbr.waterRipple.offset.x = (pbr.waterRipple.offset.x + delta * 0.04) % 1;
  });

  return (
    <group>
      {/* Textured concrete metropolitan ground slab receiving real building shadows */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]} receiveShadow>
        <planeGeometry args={[176, 144]} />
        <meshStandardMaterial
          map={pbr.concrete}
          color="#1e293b"
          roughness={0.92}
          metalness={0.08}
          transparent
          opacity={groundOpacity}
          depthWrite={groundOpacity > 0.5}
        />
      </mesh>

      {/* Engineered Concrete Riverbank Seawall Embankments */}
      <mesh geometry={bankNorthGeo} scale={[1, 0.65, 1]} receiveShadow>
        <meshStandardMaterial
          map={pbr.concrete}
          color="#475569"
          roughness={0.84}
          metalness={0.18}
          transparent
          opacity={0.9 * Math.max(0.28, groundOpacity)}
        />
      </mesh>
      <mesh geometry={bankSouthGeo} scale={[1, 0.65, 1]} receiveShadow>
        <meshStandardMaterial
          map={pbr.concrete}
          color="#475569"
          roughness={0.84}
          metalness={0.18}
          transparent
          opacity={0.9 * Math.max(0.28, groundOpacity)}
        />
      </mesh>

      {/* Reflective Animated Nighttime River Channel */}
      <mesh geometry={riverGeo} scale={[1, 0.035, 1]} receiveShadow>
        <meshStandardMaterial
          map={pbr.waterRipple}
          color="#0284c7"
          emissive="#042c47"
          emissiveIntensity={0.34}
          metalness={0.9}
          roughness={0.12}
          transparent
          opacity={0.94 * Math.max(0.28, groundOpacity)}
        />
      </mesh>

      {/* Subtle holographic radar sweep */}
      <mesh ref={sweepRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.1, 0]}>
        <ringGeometry args={[3, 74, 64, 1, 0, Math.PI / 14]} />
        <meshBasicMaterial
          color="#22d3ee"
          transparent
          opacity={0.028 * groundOpacity}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Very sparse ambient projection dust motes */}
      <points ref={motesRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" array={motePositions} count={motePositions.length / 3} itemSize={3} />
        </bufferGeometry>
        <pointsMaterial
          color="#67e8f9"
          size={0.16}
          transparent
          opacity={0.22}
          sizeAttenuation
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </points>
    </group>
  );
};
