import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getRiverZ } from './metroLayout';

/**
 * Vast clean deep-navy holographic terrain foundation spanning the 148 x 120 metropolitan grid
 * with a gently winding central river channel flowing west-east beneath the 4 highway bridges.
 */
export const HoloCityEnvironment: React.FC<{
  reducedMotion: boolean;
  groundOpacity?: number;
}> = ({ reducedMotion, groundOpacity = 0.92 }) => {
  const sweepRef = useRef<THREE.Mesh>(null);
  const motesRef = useRef<THREE.Points>(null);

  const riverGeo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let x = -84; x <= 84; x += 4) {
      pts.push(new THREE.Vector3(x, 0.03, getRiverZ(x)));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    return new THREE.TubeGeometry(curve, 96, 3.0, 8, false);
  }, []);
  useEffect(() => () => riverGeo.dispose(), [riverGeo]);

  const motePositions = useMemo(() => {
    const count = 260;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = (i * 2.39996) % (Math.PI * 2);
      const r = 8 + ((i * 11.13) % 72);
      arr[i * 3] = Math.cos(a) * r;
      arr[i * 3 + 1] = ((i * 3.17) % 14) + 1.2;
      arr[i * 3 + 2] = Math.sin(a) * r * 0.8;
    }
    return arr;
  }, []);

  useFrame((state) => {
    if (reducedMotion) return;
    const t = state.clock.getElapsedTime();
    if (sweepRef.current) sweepRef.current.rotation.z = -t * 0.1;
    if (motesRef.current) motesRef.current.rotation.y = t * 0.008;
  });

  return (
    <group>
      {/* Expansive metropolitan terrain plane (fades cleanly for Underground cutaway) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]}>
        <planeGeometry args={[176, 144]} />
        <meshBasicMaterial color="#020b1c" transparent opacity={groundOpacity} depthWrite={groundOpacity > 0.5} />
      </mesh>

      {/* Outer city boundary framing rectangle */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[76, 76.4, 4]} />
        <meshBasicMaterial color="#0ea5e9" transparent opacity={0.14 * groundOpacity} side={THREE.DoubleSide} />
      </mesh>

      {/* Central holographic river channel flowing under TRN-02 & 3 arterial bridges */}
      <mesh geometry={riverGeo} scale={[1, 0.03, 1]}>
        <meshBasicMaterial
          color="#0284c7"
          transparent
          opacity={0.34 * Math.max(0.25, groundOpacity)}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Subtle large-scale radar sweep */}
      <mesh ref={sweepRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.08, 0]}>
        <ringGeometry args={[3, 74, 64, 1, 0, Math.PI / 12]} />
        <meshBasicMaterial
          color="#22d3ee"
          transparent
          opacity={0.035 * groundOpacity}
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
          size={0.18}
          transparent
          opacity={0.28}
          sizeAttenuation
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </points>
    </group>
  );
};
