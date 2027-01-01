import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';

export const DataStreamArc: React.FC<{
  start: THREE.Vector3;
  end: THREE.Vector3;
  color: string;
  highlighted: boolean;
  dimmed: boolean;
  critical: boolean;
  warning: boolean;
  speed: number;
  reducedMotion: boolean;
}> = ({ start, end, color, highlighted, dimmed, critical, warning, speed, reducedMotion }) => {
  const pulseARef = useRef<THREE.Mesh>(null);
  const pulseBRef = useRef<THREE.Mesh>(null);

  const { curve, points } = useMemo(() => {
    const mid = start.clone().lerp(end, 0.5);
    const dist = start.distanceTo(end);
    mid.y = Math.max(start.y, end.y) + Math.min(8.5, dist * 0.14 + 2.2);
    const c = new THREE.QuadraticBezierCurve3(start, mid, end);
    return { curve: c, points: c.getPoints(32) };
  }, [start, end]);

  const effectiveColor = critical ? '#FB7185' : warning ? '#FBBF24' : color;

  useFrame((state) => {
    if (reducedMotion || dimmed) return;
    const t = state.clock.getElapsedTime();
    if (pulseARef.current) {
      const pA = curve.getPointAt((t * speed) % 1);
      pulseARef.current.position.copy(pA);
    }
    if (pulseBRef.current) {
      const pB = curve.getPointAt((t * speed + 0.5) % 1);
      pulseBRef.current.position.copy(pB);
    }
  });

  return (
    <group>
      <Line
        points={points}
        color={effectiveColor}
        lineWidth={highlighted ? 2.8 : critical ? 2.3 : 1.1}
        transparent
        opacity={dimmed ? 0.08 : highlighted ? 0.95 : critical ? 0.85 : 0.42}
      />
      {!reducedMotion && !dimmed && (
        <>
          <mesh ref={pulseARef}>
            <sphereGeometry args={[highlighted ? 0.16 : critical ? 0.15 : 0.11, 8, 8]} />
            <meshBasicMaterial color={effectiveColor} blending={THREE.AdditiveBlending} />
          </mesh>
          <mesh ref={pulseBRef}>
            <sphereGeometry args={[highlighted ? 0.12 : 0.08, 8, 8]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.85} blending={THREE.AdditiveBlending} />
          </mesh>
        </>
      )}
    </group>
  );
};
