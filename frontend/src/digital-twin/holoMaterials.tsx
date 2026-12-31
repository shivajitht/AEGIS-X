import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const HOLO_VERTEX = /* glsl */ `
  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying vec3 vViewDir;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const HOLO_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uRimColor;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uScanSpeed;
  uniform float uAlertIntensity;
  uniform float uSelected;
  uniform float uPhase;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying vec3 vViewDir;

  void main() {
    vec3 n = normalize(vNormalWorld);
    float ndv = abs(dot(n, normalize(vViewDir)));
    float fresnel = pow(1.0 - clamp(ndv, 0.0, 1.0), 2.1);

    // Architectural curtain-wall window grid on vertical facades
    float isWall = 1.0 - smoothstep(0.45, 0.72, abs(n.y));
    float floorBand = smoothstep(0.82, 0.96, abs(sin(vWorldPos.y * 8.2)));
    float windowCol = smoothstep(0.84, 0.97, abs(sin((vWorldPos.x + vWorldPos.z) * 7.8)));
    float windowPane = step(0.18, abs(sin(vWorldPos.y * 4.1))) * step(0.22, abs(sin((vWorldPos.x + vWorldPos.z) * 3.9)));
    float windowLit = isWall * windowPane * (0.28 + 0.14 * sin(floor(vWorldPos.y * 2.6) * 3.7 + floor((vWorldPos.x - vWorldPos.z) * 2.3) * 5.1));
    float facadeGrid = isWall * (floorBand * 0.42 + windowCol * 0.28);

    // Crisp blueprint grid on rooftops / horizontal slabs
    float isRoof = smoothstep(0.65, 0.92, abs(n.y));
    float roofGrid = isRoof * (
      smoothstep(0.90, 0.99, abs(sin(vWorldPos.x * 5.2))) +
      smoothstep(0.90, 0.99, abs(sin(vWorldPos.z * 5.2)))
    ) * 0.26;

    // Traveling vertical holographic scan laser sweeping up buildings
    float scanWave = sin(vWorldPos.y * 1.45 - uTime * uScanSpeed + uPhase);
    float scanBand = smoothstep(0.84, 1.0, scanWave);

    // Alert pulse for CRITICAL / WARNING states
    float strobe = 1.0 + uAlertIntensity * (0.28 * sin(uTime * 7.0 + uPhase));

    float energy = (0.14 + uSelected * 0.18) + fresnel * 0.72 + facadeGrid + windowLit * 0.35 + roofGrid + scanBand * 0.58;
    vec3 col = mix(uColor, uRimColor, clamp(fresnel * 0.8 + facadeGrid * 0.65 + scanBand * 0.75, 0.0, 1.0)) * strobe;
    col += uRimColor * (windowLit * 0.38 + scanBand * 0.55 + uSelected * 0.25);

    float alpha = clamp(energy * uOpacity, 0.06, 0.94);
    gl_FragColor = vec4(col, alpha);
  }
`;

export function createHoloMaterial(
  colorHex: string,
  rimHex: string,
  opacity = 0.62,
  phase = 0
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: HOLO_VERTEX,
    fragmentShader: HOLO_FRAGMENT,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uRimColor: { value: new THREE.Color(rimHex) },
      uTime: { value: 0 },
      uOpacity: { value: opacity },
      uScanSpeed: { value: 1.65 },
      uAlertIntensity: { value: 0 },
      uSelected: { value: 0 },
      uPhase: { value: phase },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

export interface HoloTheme {
  material: THREE.ShaderMaterial;
  edgeMaterial: THREE.LineBasicMaterial;
  solidGlowMaterial: THREE.MeshBasicMaterial;
  color: THREE.Color;
}

export function useHoloTheme(
  targetColorHex: string,
  rimColorHex: string,
  opacity: number,
  phase: number,
  selected: boolean,
  dimmed: boolean,
  isCritical: boolean,
  isWarning: boolean,
  isRecovery: boolean,
  reducedMotion: boolean
): HoloTheme {
  const mat = useMemo(
    () => createHoloMaterial(targetColorHex, rimColorHex, opacity, phase),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const edgeMat = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: rimColorHex,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const solidGlowMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: rimColorHex,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const targetCol = useRef(new THREE.Color(targetColorHex));
  const targetRim = useRef(new THREE.Color(rimColorHex));

  useEffect(() => {
    targetCol.current.set(targetColorHex);
    targetRim.current.set(rimColorHex);
  }, [targetColorHex, rimColorHex]);

  useEffect(() => {
    return () => {
      mat.dispose();
      edgeMat.dispose();
      solidGlowMat.dispose();
    };
  }, [mat, edgeMat, solidGlowMat]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.08);
    const lerpRate = dt * 5.0;
    const t = state.clock.getElapsedTime();

    mat.uniforms.uColor.value.lerp(targetCol.current, lerpRate);
    mat.uniforms.uRimColor.value.lerp(targetRim.current, lerpRate);
    if (!reducedMotion) {
      mat.uniforms.uTime.value = t;
    }

    const goalOp = dimmed ? 0.14 : selected ? 0.92 : isCritical ? 0.88 : opacity;
    mat.uniforms.uOpacity.value += (goalOp - mat.uniforms.uOpacity.value) * lerpRate;
    mat.uniforms.uScanSpeed.value = isCritical ? 4.8 : isWarning ? 3.0 : isRecovery ? 2.5 : 1.55;
    mat.uniforms.uAlertIntensity.value = isCritical ? 1.0 : isWarning ? 0.55 : isRecovery ? 0.35 : 0.0;
    mat.uniforms.uSelected.value += ((selected ? 1.0 : 0.0) - mat.uniforms.uSelected.value) * lerpRate;

    edgeMat.color.lerp(targetRim.current, lerpRate);
    const pulse = isCritical && !reducedMotion ? 0.7 + Math.sin(t * 7.2 + phase) * 0.3 : 1.0;
    const goalEdgeOp = dimmed ? 0.12 : (selected ? 1.0 : isCritical ? 0.98 : 0.82) * pulse;
    edgeMat.opacity += (goalEdgeOp - edgeMat.opacity) * lerpRate;

    solidGlowMat.color.lerp(targetRim.current, lerpRate);
    solidGlowMat.opacity = dimmed ? 0.18 : 0.95 * pulse;
  });

  return { material: mat, edgeMaterial: edgeMat, solidGlowMaterial: solidGlowMat, color: targetCol.current };
}

/** Architectural mesh wrapped in BOTH holographic curtain-wall glass AND blueprint wireframe edges */
export const HoloPart: React.FC<{
  geometry: THREE.BufferGeometry;
  theme: HoloTheme;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
  edgeThreshold?: number;
}> = ({ geometry, theme, position, rotation, scale, edgeThreshold = 16 }) => {
  const edgesGeo = useMemo(() => new THREE.EdgesGeometry(geometry, edgeThreshold), [geometry, edgeThreshold]);
  useEffect(() => () => edgesGeo.dispose(), [edgesGeo]);

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh geometry={geometry} material={theme.material} />
      <lineSegments geometry={edgesGeo} material={theme.edgeMaterial} />
    </group>
  );
};
