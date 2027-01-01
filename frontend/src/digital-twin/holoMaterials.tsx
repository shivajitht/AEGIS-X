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
    float fresnel = pow(1.0 - clamp(ndv, 0.0, 1.0), 2.35);

    // Subtle illuminated curtain-wall window bands for architectural depth
    float isWall = 1.0 - smoothstep(0.45, 0.72, abs(n.y));
    float floorBand = smoothstep(0.84, 0.97, abs(sin(vWorldPos.y * 6.8)));
    float windowCol = smoothstep(0.86, 0.98, abs(sin((vWorldPos.x + vWorldPos.z) * 5.8)));
    float windowPane = step(0.18, abs(sin(vWorldPos.y * 3.4))) * step(0.24, abs(sin((vWorldPos.x + vWorldPos.z) * 3.1)));
    float windowLit = isWall * windowPane * (0.28 + 0.16 * sin(floor(vWorldPos.y * 2.2) * 3.7 + floor((vWorldPos.x - vWorldPos.z) * 2.1) * 5.1));
    float facadeGrid = isWall * (floorBand * 0.34 + windowCol * 0.22);

    // Controlled traveling holographic scan band (prominent on selected / warning / critical)
    float scanWave = sin(vWorldPos.y * 1.3 - uTime * uScanSpeed + uPhase);
    float scanBand = smoothstep(0.86, 1.0, scanWave) * (0.35 + uSelected * 0.65 + uAlertIntensity * 0.7);

    float strobe = 1.0 + uAlertIntensity * (0.24 * sin(uTime * 6.8 + uPhase));

    float energy = (0.1 + uSelected * 0.16) + fresnel * 0.58 + facadeGrid + windowLit * 0.42 + scanBand * 0.62;
    vec3 col = mix(uColor, uRimColor, clamp(fresnel * 0.72 + facadeGrid * 0.55 + scanBand * 0.72, 0.0, 1.0)) * strobe;
    col += uRimColor * (windowLit * 0.42 + scanBand * 0.5 + uSelected * 0.24);

    float alpha = clamp(energy * uOpacity, 0.05, 0.92);
    gl_FragColor = vec4(col, alpha);
  }
`;

export interface HoloTheme {
  material: THREE.Material;
  edgeMaterial: THREE.LineBasicMaterial;
  solidGlowMaterial: THREE.MeshBasicMaterial;
  pbrMaterial: THREE.MeshStandardMaterial;
  color: THREE.Color;
}

/**
 * Dual-Layer AAA Architectural + Holographic Material Hook:
 * - Inner solid PBR architectural mass (`pbrMaterial`) receives real directional light,
 *   HDRI reflections, metallic sheen & cast/receive shadows (stops flat wireframe look!).
 * - Subtle outer holographic curtain-wall Fresnel & scan overlay (`material` + `edgeMaterial`)
 *   preserves AEGIS-X's futuristic identity and intensifies on hover/select/alert.
 */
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
    () =>
      new THREE.ShaderMaterial({
        vertexShader: HOLO_VERTEX,
        fragmentShader: HOLO_FRAGMENT,
        uniforms: {
          uColor: { value: new THREE.Color(targetColorHex) },
          uRimColor: { value: new THREE.Color(rimColorHex) },
          uTime: { value: 0 },
          uOpacity: { value: opacity * 0.65 },
          uScanSpeed: { value: 1.5 },
          uAlertIntensity: { value: 0 },
          uSelected: { value: 0 },
          uPhase: { value: phase },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.FrontSide,
        blending: THREE.AdditiveBlending,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  // Realistic PBR Architectural Solid Mass receiving real HDRI reflections & shadows!
  const pbrMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#2a3b52',
        metalness: 0.62,
        roughness: 0.34,
        emissive: targetColorHex,
        emissiveIntensity: 0.14,
        transparent: true,
        opacity: 0.92,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const edgeMat = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: rimColorHex,
        transparent: true,
        opacity: 0.56,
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
  const baseArchCol = useRef(new THREE.Color('#2a3b52'));

  useEffect(() => {
    targetCol.current.set(targetColorHex);
    targetRim.current.set(rimColorHex);
    // Give each status/sector realistic physical base material hue + tint
    if (isCritical) baseArchCol.current.set('#4c1d24');
    else if (isWarning) baseArchCol.current.set('#4a3519');
    else if (isRecovery) baseArchCol.current.set('#16384d');
    else baseArchCol.current.set('#2c3e55').lerp(new THREE.Color(targetColorHex), 0.28);
  }, [targetColorHex, rimColorHex, isCritical, isWarning, isRecovery]);

  useEffect(() => {
    return () => {
      mat.dispose();
      pbrMaterial.dispose();
      edgeMat.dispose();
      solidGlowMat.dispose();
    };
  }, [mat, pbrMaterial, edgeMat, solidGlowMat]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.08);
    const lerpRate = dt * 5.0;
    const t = state.clock.getElapsedTime();

    mat.uniforms.uColor.value.lerp(targetCol.current, lerpRate);
    mat.uniforms.uRimColor.value.lerp(targetRim.current, lerpRate);
    if (!reducedMotion) mat.uniforms.uTime.value = t;

    const goalHoloOp = dimmed ? 0.08 : selected ? 0.72 : isCritical ? 0.78 : opacity * 0.44;
    mat.uniforms.uOpacity.value += (goalHoloOp - mat.uniforms.uOpacity.value) * lerpRate;
    mat.uniforms.uScanSpeed.value = isCritical ? 4.8 : isWarning ? 2.9 : isRecovery ? 2.4 : 1.45;
    mat.uniforms.uAlertIntensity.value = isCritical ? 1.0 : isWarning ? 0.55 : isRecovery ? 0.35 : 0.0;
    mat.uniforms.uSelected.value += ((selected ? 1.0 : 0.0) - mat.uniforms.uSelected.value) * lerpRate;

    pbrMaterial.color.lerp(baseArchCol.current, lerpRate);
    pbrMaterial.emissive.lerp(targetRim.current, lerpRate);
    const goalEmissive = dimmed ? 0.04 : selected ? 0.32 : isCritical ? 0.45 : isWarning ? 0.24 : 0.12;
    pbrMaterial.emissiveIntensity += (goalEmissive - pbrMaterial.emissiveIntensity) * lerpRate;
    const goalSolidOp = dimmed ? 0.28 : Math.min(0.96, opacity + 0.3);
    pbrMaterial.opacity += (goalSolidOp - pbrMaterial.opacity) * lerpRate;

    edgeMat.color.lerp(targetRim.current, lerpRate);
    const pulse = isCritical && !reducedMotion ? 0.7 + Math.sin(t * 7.2 + phase) * 0.3 : 1.0;
    const goalEdgeOp = dimmed ? 0.09 : (selected ? 0.92 : isCritical ? 0.95 : 0.46) * pulse;
    edgeMat.opacity += (goalEdgeOp - edgeMat.opacity) * lerpRate;

    solidGlowMat.color.lerp(targetRim.current, lerpRate);
    solidGlowMat.opacity = dimmed ? 0.16 : 0.95 * pulse;
  });

  return {
    material: mat,
    edgeMaterial: edgeMat,
    solidGlowMaterial: solidGlowMat,
    pbrMaterial,
    color: targetCol.current,
  };
}

/**
 * Dual-Layer Architectural Mesh:
 * 1. Solid PBR metallic/concrete mass (casts & receives real shadows + HDRI reflections!)
 * 2. Subtle outer holographic Fresnel/scanline skin
 * 3. Crisp blueprint structural edge lines (toned down on unselected assets)
 */
export const HoloPart: React.FC<{
  geometry: THREE.BufferGeometry;
  theme: HoloTheme;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
  edgeThreshold?: number;
}> = ({ geometry, theme, position, rotation, scale, edgeThreshold = 18 }) => {
  const edgesGeo = useMemo(() => new THREE.EdgesGeometry(geometry, edgeThreshold), [geometry, edgeThreshold]);
  useEffect(() => () => edgesGeo.dispose(), [edgesGeo]);

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh geometry={geometry} material={theme.pbrMaterial} castShadow receiveShadow />
      <mesh geometry={geometry} material={theme.material} scale={[1.006, 1.006, 1.006]} />
      <lineSegments geometry={edgesGeo} material={theme.edgeMaterial} />
    </group>
  );
};
