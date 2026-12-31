import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { QualityTier } from '../particles/ParticleField';

const VERT = /* glsl */ `
  attribute vec3 aOrigin;
  attribute float aSeed;
  attribute float aSize;

  uniform float uTime;
  uniform float uAssembly;    // 0 = dense energy core, 1 = full radiant holographic aura
  uniform float uAudioPulse;  // 0..1 speaking/listening reactivity
  uniform vec2 uPointer;      // normalized -1..1 pointer

  varying float vSeed;
  varying float vAlpha;

  void main() {
    vSeed = aSeed;

    // Cinematic 3-phase swirl: fast spiral condensation -> serene orbital glow
    float spinBoost = pow(1.0 - uAssembly, 1.6) * 8.5;
    float swirlAngle = spinBoost * (0.45 + aSeed) + uTime * (0.24 + aSeed * 0.28);
    float cs = cos(swirlAngle);
    float sn = sin(swirlAngle);

    // Core -> swirling cylinder formation -> wide serene halo
    vec3 corePos = aOrigin * 0.16;
    vec3 midPos = vec3(position.x * 0.72, position.y * 0.9, position.z * 0.72);
    float p1 = smoothstep(0.0, 0.55, uAssembly);
    float p2 = smoothstep(0.35, 1.0, uAssembly);
    vec3 p = mix(mix(corePos, midPos, p1), position, p2);

    float rx = p.x * cs - p.z * sn;
    float rz = p.x * sn + p.z * cs;
    p.x = rx;
    p.z = rz;

    // Ascending luminous holographic wave + audio-reactive breathing
    float wave = sin(p.y * 2.4 - uTime * 2.8 + aSeed * 14.0);
    float radialBoost = 1.0 + uAudioPulse * 0.2 * (0.5 + 0.5 * wave);
    p.xz *= radialBoost;
    p.y += sin(uTime * 1.5 + aSeed * 20.0) * 0.09 * uAssembly;

    // Subtle cursor-responsive parallax drift
    p.x += uPointer.x * 0.26 * (0.25 + aSeed * 0.55) * uAssembly;
    p.y += uPointer.y * 0.18 * (0.25 + aSeed * 0.55) * uAssembly;

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPos;
    float distScale = 200.0 / max(-mvPos.z, 1.0);
    gl_PointSize = clamp(aSize * distScale * (0.85 + uAudioPulse * 0.5), 1.0, 15.0);

    float shimmer = 0.42 + 0.58 * smoothstep(-0.35, 0.9, wave);
    vAlpha = shimmer * (0.28 + 0.72 * sin(clamp(uAssembly, 0.0, 1.0) * 1.5708));
  }
`;

const FRAG = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying float vSeed;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float soft = pow(1.0 - d * 2.0, 2.3);
    vec3 col = mix(uColorA, uColorB, vSeed);
    // Bright white-hot pinpoint center for cinematic bloom feel
    col = mix(col, vec3(0.92, 0.98, 1.0), smoothstep(0.18, 0.0, d) * 0.65);
    gl_FragColor = vec4(col, soft * vAlpha);
  }
`;

/**
 * GPU-accelerated holographic summoning & ambient aura particle engine.
 * Scales smoothly from 5,000 (Low) to 36,000 (Ultra) particles on the GPU.
 */
export const CompanionParticles: React.FC<{
  assembly: number;
  colorA: string;
  colorB: string;
  audioPulse: number;
  quality: QualityTier;
  reducedMotion: boolean;
}> = ({ assembly, colorA, colorB, audioPulse, quality, reducedMotion }) => {
  const count = useMemo(() => {
    if (reducedMotion) return 1500;
    switch (quality) {
      case 'ultra': return 36000;
      case 'high': return 22000;
      case 'medium': return 11000;
      default: return 5000;
    }
  }, [quality, reducedMotion]);

  const { geometry, material } = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const origins = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    const sizes = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const s = Math.random();
      seeds[i] = s;
      sizes[i] = Math.random() * 0.088 + 0.028;

      const theta0 = Math.random() * Math.PI * 2;
      const phi0 = Math.acos(2 * Math.random() - 1);
      const r0 = Math.pow(Math.random(), 0.55) * 0.85;
      origins[i * 3] = r0 * Math.sin(phi0) * Math.cos(theta0);
      origins[i * 3 + 1] = r0 * Math.cos(phi0);
      origins[i * 3 + 2] = r0 * Math.sin(phi0) * Math.sin(theta0);

      const band = Math.random();
      if (band < 0.45) {
        // Ascending double-helix energy ribbons framing the silhouette
        const strand = Math.random() < 0.5 ? 0 : Math.PI;
        const y = (Math.random() - 0.5) * 4.3;
        const twist = y * 1.45 + strand + (Math.random() - 0.5) * 0.9;
        const radius = 1.05 + Math.pow(Math.abs(y) / 2.2, 1.3) * 1.25 + Math.random() * 0.45;
        positions[i * 3] = Math.cos(twist) * radius;
        positions[i * 3 + 1] = y;
        positions[i * 3 + 2] = Math.sin(twist) * radius;
      } else if (band < 0.78) {
        // Glowing emitter pedestal swirl disc
        const ang = Math.random() * Math.PI * 2;
        const radius = 0.55 + Math.pow(Math.random(), 0.72) * 3.15;
        positions[i * 3] = Math.cos(ang) * radius;
        positions[i * 3 + 1] = -1.72 + (Math.random() - 0.5) * 0.22;
        positions[i * 3 + 2] = Math.sin(ang) * radius;
      } else {
        // Distant cinematic floating stardust
        const ang = Math.random() * Math.PI * 2;
        const radius = 2.0 + Math.random() * 3.0;
        positions[i * 3] = Math.cos(ang) * radius;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 5.2;
        positions[i * 3 + 2] = Math.sin(ang) * radius;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aOrigin', new THREE.BufferAttribute(origins, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        uTime: { value: 0 },
        uAssembly: { value: 0 },
        uAudioPulse: { value: 0 },
        uPointer: { value: new THREE.Vector2(0, 0) },
        uColorA: { value: new THREE.Color(colorA) },
        uColorB: { value: new THREE.Color(colorB) },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    return { geometry: geo, material: mat };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);

  const targetA = useRef(new THREE.Color(colorA));
  const targetB = useRef(new THREE.Color(colorB));
  useEffect(() => {
    targetA.current.set(colorA);
    targetB.current.set(colorB);
  }, [colorA, colorB]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.06);
    if (!reducedMotion) {
      material.uniforms.uTime.value = state.clock.getElapsedTime();
    }
    material.uniforms.uAssembly.value += (assembly - material.uniforms.uAssembly.value) * Math.min(1, dt * 5.0);
    material.uniforms.uAudioPulse.value += (audioPulse - material.uniforms.uAudioPulse.value) * Math.min(1, dt * 10.0);
    material.uniforms.uColorA.value.lerp(targetA.current, dt * 4.5);
    material.uniforms.uColorB.value.lerp(targetB.current, dt * 4.5);
    material.uniforms.uPointer.value.lerp(state.pointer, dt * 5.0);
  });

  return <points geometry={geometry} material={material} />;
};
