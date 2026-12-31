import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';

export type AIEntityState = 'IDLE' | 'LISTENING' | 'THINKING' | 'SPEAKING' | 'ALERT';

const STATE_PALETTE: Record<AIEntityState, { base: string; rim: string; glow: string }> = {
  IDLE: { base: '#0369a1', rim: '#22d3ee', glow: '#67e8f9' },
  LISTENING: { base: '#0e7490', rim: '#2dd4bf', glow: '#99f6e4' },
  THINKING: { base: '#1d4ed8', rim: '#60a5fa', glow: '#bae6fd' },
  SPEAKING: { base: '#0284c7', rim: '#7dd3fc', glow: '#ffffff' },
  ALERT: { base: '#991b1b', rim: '#fb7185', glow: '#fecdd3' },
};

const HOLO_VERT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorld;
  varying vec3 vView;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    vView = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const HOLO_FRAG = /* glsl */ `
  uniform vec3 uBase;
  uniform vec3 uRim;
  uniform float uTime;
  uniform float uScanSpeed;
  uniform float uIntensity;
  uniform float uOpacity;
  varying vec3 vNormal;
  varying vec3 vWorld;
  varying vec3 vView;

  void main() {
    float ndv = abs(dot(normalize(vNormal), normalize(vView)));
    float fresnel = pow(1.0 - clamp(ndv, 0.0, 1.0), 2.15);

    // Fine internal circuit / scanline lattice
    float scanLine = smoothstep(0.84, 0.99, abs(sin(vWorld.y * 28.0)));
    float circuitGrid = smoothstep(0.92, 0.995, abs(sin(vWorld.x * 16.0 + vWorld.y * 10.0))) * 0.35;

    // Traveling holographic projection sweep
    float wave = smoothstep(0.78, 1.0, sin(vWorld.y * 3.1 - uTime * uScanSpeed));

    float energy = (0.18 + fresnel * 0.85 + scanLine * 0.25 + circuitGrid + wave * 0.6) * uIntensity;
    vec3 col = mix(uBase, uRim, clamp(fresnel * 0.85 + wave * 0.7, 0.0, 1.0));
    col += uRim * (wave * 0.45 + scanLine * 0.18);

    float alpha = clamp(energy * uOpacity, 0.05, 0.95);
    gl_FragColor = vec4(col, alpha);
  }
`;

/** Safe reusable geometry hook */
function useGeo<T extends THREE.BufferGeometry>(factory: () => T, deps: any[] = []): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const geo = useMemo(factory, deps);
  useEffect(() => () => geo.dispose(), [geo]);
  return geo;
}

const HoloMesh: React.FC<{
  geometry: THREE.BufferGeometry;
  holoMat: THREE.ShaderMaterial;
  edgeMat: THREE.LineBasicMaterial;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
  edgeAngle?: number;
}> = ({ geometry, holoMat, edgeMat, position, rotation, scale, edgeAngle = 22 }) => {
  const edgeGeo = useMemo(() => new THREE.EdgesGeometry(geometry, edgeAngle), [geometry, edgeAngle]);
  useEffect(() => () => edgeGeo.dispose(), [edgeGeo]);
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh geometry={geometry} material={holoMat} />
      <lineSegments geometry={edgeGeo} material={edgeMat} />
    </group>
  );
};

/** Articulated 3D Holographic Robotic Head, Shoulders, Internal Circuits & Rings */
const RoboticEntityRig: React.FC<{
  state: AIEntityState;
  speechPulse: number;
  reducedMotion: boolean;
}> = ({ state, speechPulse, reducedMotion }) => {
  const rootRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const jawRef = useRef<THREE.Group>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  const ring3Ref = useRef<THREE.Mesh>(null);
  const coreRef = useRef<THREE.Mesh>(null);
  const haloPtsRef = useRef<THREE.Points>(null);
  const visorBarRefs = useRef<(THREE.Mesh | null)[]>([]);

  const holoMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: HOLO_VERT,
        fragmentShader: HOLO_FRAG,
        uniforms: {
          uBase: { value: new THREE.Color(STATE_PALETTE.IDLE.base) },
          uRim: { value: new THREE.Color(STATE_PALETTE.IDLE.rim) },
          uTime: { value: 0 },
          uScanSpeed: { value: 1.8 },
          uIntensity: { value: 1.0 },
          uOpacity: { value: 0.72 },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      }),
    []
  );

  const edgeMat = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: STATE_PALETTE.IDLE.rim,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    []
  );

  const glowMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: STATE_PALETTE.IDLE.glow,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    []
  );

  useEffect(() => {
    return () => {
      holoMat.dispose();
      edgeMat.dispose();
      glowMat.dispose();
    };
  }, [holoMat, edgeMat, glowMat]);

  // Sculpted robotic geometries
  const craniumGeo = useGeo(() => new THREE.IcosahedronGeometry(0.92, 1));
  const helmetGeo = useGeo(() => new THREE.CylinderGeometry(0.76, 0.62, 0.68, 8));
  const browGeo = useGeo(() => new THREE.BoxGeometry(1.16, 0.16, 0.62));
  const cheekGeo = useGeo(() => new THREE.BoxGeometry(0.28, 0.52, 0.62));
  const jawGeo = useGeo(() => new THREE.CylinderGeometry(0.46, 0.34, 0.42, 6));
  const earNodeGeo = useGeo(() => new THREE.CylinderGeometry(0.22, 0.22, 0.16, 12));
  const neckCoreGeo = useGeo(() => new THREE.CylinderGeometry(0.28, 0.38, 0.78, 10));
  const neckStrutGeo = useGeo(() => new THREE.CylinderGeometry(0.05, 0.05, 0.82, 6));
  const torsoGeo = useGeo(() => new THREE.CylinderGeometry(1.18, 0.74, 1.35, 8));
  const sternumGeo = useGeo(() => new THREE.BoxGeometry(0.95, 0.88, 0.38));
  const shoulderGeo = useGeo(() => new THREE.BoxGeometry(0.92, 0.52, 0.98));
  const clavicleGeo = useGeo(() => new THREE.BoxGeometry(2.55, 0.2, 0.52));

  // Orbital holographic data particles reacting to AI state
  const particleData = useMemo(() => {
    const count = 260;
    const base = new Float32Array(count * 3);
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = (i * 2.39996) % (Math.PI * 2);
      const r = 1.65 + (i % 13) * 0.12;
      const y = ((i / count) - 0.5) * 3.8;
      base[i * 3] = Math.cos(a) * r;
      base[i * 3 + 1] = y;
      base[i * 3 + 2] = Math.sin(a) * r;
      pos[i * 3] = base[i * 3];
      pos[i * 3 + 1] = base[i * 3 + 1];
      pos[i * 3 + 2] = base[i * 3 + 2];
    }
    return { count, base, pos };
  }, []);

  const targetBase = useRef(new THREE.Color(STATE_PALETTE.IDLE.base));
  const targetRim = useRef(new THREE.Color(STATE_PALETTE.IDLE.rim));
  const targetGlow = useRef(new THREE.Color(STATE_PALETTE.IDLE.glow));

  useEffect(() => {
    const p = STATE_PALETTE[state];
    targetBase.current.set(p.base);
    targetRim.current.set(p.rim);
    targetGlow.current.set(p.glow);
  }, [state]);

  useFrame((clockState, delta) => {
    const dt = Math.min(delta, 0.06);
    const lerp = dt * 4.5;
    const t = clockState.clock.getElapsedTime();

    holoMat.uniforms.uBase.value.lerp(targetBase.current, lerp);
    holoMat.uniforms.uRim.value.lerp(targetRim.current, lerp);
    edgeMat.color.lerp(targetRim.current, lerp);
    glowMat.color.lerp(targetGlow.current, lerp);

    const scanSpd =
      state === 'ALERT' ? 5.8 : state === 'THINKING' ? 4.4 : state === 'SPEAKING' ? 3.2 : state === 'LISTENING' ? 2.8 : 1.5;
    const targetInt =
      state === 'ALERT' ? 1.35 + Math.sin(t * 9) * 0.25 : state === 'SPEAKING' ? 1.2 + Math.sin(t * 14) * 0.14 : state === 'LISTENING' ? 1.22 : state === 'THINKING' ? 1.15 : 0.96;

    holoMat.uniforms.uScanSpeed.value = scanSpd;
    holoMat.uniforms.uIntensity.value += (targetInt - holoMat.uniforms.uIntensity.value) * lerp;
    if (!reducedMotion) {
      holoMat.uniforms.uTime.value = t;
    }

    // Floating + breathing mechanical animation
    if (rootRef.current && !reducedMotion) {
      rootRef.current.position.y = -0.35 + Math.sin(t * 1.4) * 0.09;
    }

    // Subtle expressive head pose per state
    if (headRef.current && !reducedMotion) {
      const targetYaw =
        state === 'LISTENING'
          ? Math.sin(t * 1.8) * 0.1
          : state === 'SPEAKING'
          ? Math.sin(t * 2.2) * 0.12
          : Math.sin(t * 0.65) * 0.14;
      const targetPitch =
        state === 'LISTENING' ? -0.06 : state === 'THINKING' ? 0.06 * Math.sin(t * 1.3) : Math.sin(t * 0.9) * 0.04;
      headRef.current.rotation.y += (targetYaw - headRef.current.rotation.y) * lerp;
      headRef.current.rotation.x += (targetPitch - headRef.current.rotation.x) * lerp;
    }

    // Articulated jaw & vocalizer bars synced to speech state
    const talkAmp =
      state === 'SPEAKING' && !reducedMotion
        ? 0.04 + Math.abs(Math.sin(t * 16.0)) * 0.08 + speechPulse * 0.06
        : 0;
    if (jawRef.current) {
      jawRef.current.position.y = -0.44 - talkAmp;
    }
    visorBarRefs.current.forEach((bar, idx) => {
      if (!bar) return;
      const scaleY =
        state === 'SPEAKING'
          ? 0.45 + Math.abs(Math.sin(t * 18 + idx * 1.25)) * 1.65
          : state === 'LISTENING'
          ? 0.45 + Math.abs(Math.sin(t * 8 + idx * 0.9)) * 0.9
          : 0.35;
      bar.scale.y += (scaleY - bar.scale.y) * Math.min(1, dt * 16);
    });

    // Gyroscopic holographic rings
    const ringMul = state === 'THINKING' ? 3.2 : state === 'ALERT' ? 4.0 : state === 'LISTENING' ? 1.8 : 0.7;
    if (!reducedMotion) {
      if (ring1Ref.current) ring1Ref.current.rotation.z = t * 0.55 * ringMul;
      if (ring2Ref.current) {
        ring2Ref.current.rotation.x = Math.PI * 0.38 + Math.sin(t * 0.5) * 0.25;
        ring2Ref.current.rotation.z = -t * 0.4 * ringMul;
      }
      if (ring3Ref.current) {
        ring3Ref.current.rotation.y = t * 0.65 * ringMul;
      }
      if (coreRef.current) {
        coreRef.current.rotation.y = -t * (state === 'THINKING' ? 3.2 : 1.1);
        const s = 1 + Math.sin(t * (state === 'SPEAKING' ? 14 : state === 'ALERT' ? 9 : 2.6)) * (state === 'SPEAKING' ? 0.18 : 0.08);
        coreRef.current.scale.set(s, s, s);
      }
    }

    // Converge particles on LISTENING, rapid orbit on THINKING, expand on ALERT
    if (haloPtsRef.current && !reducedMotion) {
      const attr = haloPtsRef.current.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const rScale = state === 'LISTENING' ? 0.68 : state === 'ALERT' ? 1.22 : state === 'THINKING' ? 0.85 : 1.0;
      const orbitSpd = state === 'THINKING' ? 1.9 : state === 'ALERT' ? 2.4 : state === 'LISTENING' ? 1.1 : 0.35;
      for (let i = 0; i < particleData.count; i++) {
        const bx = particleData.base[i * 3];
        const by = particleData.base[i * 3 + 1];
        const bz = particleData.base[i * 3 + 2];
        const ang = t * orbitSpd + (i % 7) * 0.05;
        const cos = Math.cos(ang);
        const sin = Math.sin(ang);
        arr[i * 3] = (bx * cos - bz * sin) * rScale;
        arr[i * 3 + 1] = by + Math.sin(t * 1.4 + i) * 0.08;
        arr[i * 3 + 2] = (bx * sin + bz * cos) * rScale;
      }
      attr.needsUpdate = true;
    }
  });

  return (
    <group ref={rootRef} position={[0, -0.35, 0]}>
      {/* === HEAD ASSEMBLY === */}
      <group ref={headRef} position={[0, 1.38, 0]}>
        {/* Faceted futuristic cranium + outer helmet shell */}
        <HoloMesh geometry={craniumGeo} holoMat={holoMat} edgeMat={edgeMat} scale={[0.92, 1.08, 1.0]} edgeAngle={12} />
        <HoloMesh geometry={helmetGeo} holoMat={holoMat} edgeMat={edgeMat} position={[0, 0.25, -0.05]} />
        {/* Brow visor ridge */}
        <HoloMesh geometry={browGeo} holoMat={holoMat} edgeMat={edgeMat} position={[0, 0.26, 0.54]} />
        {/* Armored cheek plates */}
        <HoloMesh geometry={cheekGeo} holoMat={holoMat} edgeMat={edgeMat} position={[-0.62, -0.1, 0.36]} rotation={[0, 0.28, -0.1]} />
        <HoloMesh geometry={cheekGeo} holoMat={holoMat} edgeMat={edgeMat} position={[0.62, -0.1, 0.36]} rotation={[0, -0.28, 0.1]} />
        {/* Auditory sensor pods */}
        <HoloMesh geometry={earNodeGeo} holoMat={holoMat} edgeMat={edgeMat} position={[-0.86, 0.04, 0.0]} rotation={[0, 0, Math.PI / 2]} />
        <HoloMesh geometry={earNodeGeo} holoMat={holoMat} edgeMat={edgeMat} position={[0.86, 0.04, 0.0]} rotation={[0, 0, Math.PI / 2]} />
        {/* Glowing Optic Visor Eyes */}
        <mesh position={[-0.28, 0.12, 0.82]} material={glowMat}>
          <boxGeometry args={[0.32, 0.08, 0.06]} />
        </mesh>
        <mesh position={[0.28, 0.12, 0.82]} material={glowMat}>
          <boxGeometry args={[0.32, 0.08, 0.06]} />
        </mesh>
        {/* Central optic bridge */}
        <mesh position={[0, 0.12, 0.84]} material={glowMat}>
          <octahedronGeometry args={[0.055, 0]} />
        </mesh>

        {/* Articulated Lower Jaw + Voice Equalizer Matrix */}
        <group ref={jawRef} position={[0, -0.44, 0.22]}>
          <HoloMesh geometry={jawGeo} holoMat={holoMat} edgeMat={edgeMat} scale={[1.05, 1, 1.1]} />
          <group position={[0, 0.04, 0.42]}>
            {[-0.2, -0.1, 0, 0.1, 0.2].map((vx, i) => (
              <mesh
                key={i}
                ref={(el) => {
                  visorBarRefs.current[i] = el;
                }}
                position={[vx, 0, 0]}
                material={glowMat}
              >
                <boxGeometry args={[0.05, 0.1, 0.04]} />
              </mesh>
            ))}
          </group>
        </group>
      </group>

      {/* === NECK HYDRAULICS === */}
      <group position={[0, 0.52, 0]}>
        <HoloMesh geometry={neckCoreGeo} holoMat={holoMat} edgeMat={edgeMat} />
        <HoloMesh geometry={neckStrutGeo} holoMat={holoMat} edgeMat={edgeMat} position={[-0.36, 0, 0.12]} rotation={[0, 0, 0.16]} />
        <HoloMesh geometry={neckStrutGeo} holoMat={holoMat} edgeMat={edgeMat} position={[0.36, 0, 0.12]} rotation={[0, 0, -0.16]} />
      </group>

      {/* === UPPER BODY / CHEST ARMOR & ARC INTELLIGENCE CORE === */}
      <group position={[0, -0.48, 0]}>
        <HoloMesh geometry={torsoGeo} holoMat={holoMat} edgeMat={edgeMat} scale={[1.15, 1, 0.72]} />
        <HoloMesh geometry={clavicleGeo} holoMat={holoMat} edgeMat={edgeMat} position={[0, 0.62, 0.08]} />
        <HoloMesh geometry={sternumGeo} holoMat={holoMat} edgeMat={edgeMat} position={[0, 0.15, 0.62]} />
        {/* Sculpted armored pauldrons */}
        <HoloMesh geometry={shoulderGeo} holoMat={holoMat} edgeMat={edgeMat} position={[-1.48, 0.45, 0]} rotation={[0, 0, 0.26]} />
        <HoloMesh geometry={shoulderGeo} holoMat={holoMat} edgeMat={edgeMat} position={[1.48, 0.45, 0]} rotation={[0, 0, -0.26]} />

        {/* Glowing Chest Intelligence Core */}
        <mesh position={[0, 0.15, 0.85]} rotation={[0, 0, 0]} material={glowMat}>
          <torusGeometry args={[0.26, 0.035, 12, 6]} />
        </mesh>
        <mesh ref={coreRef} position={[0, 0.15, 0.88]} material={glowMat}>
          <octahedronGeometry args={[0.16, 0]} />
        </mesh>
        {/* Internal glowing circuit lines */}
        {[-0.45, 0.45].map((cx, i) => (
          <mesh key={i} position={[cx, 0.15, 0.76]} rotation={[0, 0, i === 0 ? -0.45 : 0.45]} material={glowMat}>
            <boxGeometry args={[0.03, 0.58, 0.03]} />
          </mesh>
        ))}
      </group>

      {/* === TRIPLE GYROSCOPIC HOLOGRAPHIC PROJECTION RINGS === */}
      <mesh ref={ring1Ref} position={[0, 0.7, 0]} material={glowMat}>
        <torusGeometry args={[2.18, 0.022, 8, 96]} />
      </mesh>
      <mesh ref={ring2Ref} position={[0, 0.5, 0]} material={glowMat}>
        <torusGeometry args={[2.55, 0.015, 8, 96]} />
      </mesh>
      <mesh ref={ring3Ref} position={[0, -1.25, 0]} rotation={[Math.PI / 2, 0, 0]} material={glowMat}>
        <ringGeometry args={[1.65, 1.82, 48]} />
      </mesh>

      {/* === ORBITAL DATA PARTICLE HALO === */}
      <points ref={haloPtsRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            array={particleData.pos}
            count={particleData.count}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial
          color={STATE_PALETTE[state].rim}
          size={0.075}
          transparent
          opacity={0.78}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </points>
    </group>
  );
};

class HologramErrorBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

const SVGHologramFallback: React.FC<{ state: AIEntityState }> = ({ state }) => {
  const color = STATE_PALETTE[state].rim;
  return (
    <div className="flex h-full w-full items-center justify-center">
      <svg viewBox="0 0 220 220" className="h-52 w-52">
        <circle cx="110" cy="110" r="95" fill="none" stroke={color} strokeOpacity="0.35" strokeDasharray="10 8" />
        <circle cx="110" cy="110" r="70" fill="none" stroke={color} strokeOpacity="0.6" strokeWidth="2" />
        <polygon points="110,48 144,74 136,132 110,148 84,132 76,74" fill={color} fillOpacity="0.16" stroke={color} strokeWidth="2" />
        <rect x="86" y="88" width="18" height="6" rx="2" fill={color} />
        <rect x="116" y="88" width="18" height="6" rx="2" fill={color} />
        <circle cx="110" cy="176" r="14" fill="none" stroke={color} strokeWidth="2" />
      </svg>
    </div>
  );
};

export const AegisHologram: React.FC<{
  state?: AIEntityState;
  speechPulse?: number;
  reducedMotion?: boolean;
  className?: string;
  interactive?: boolean;
}> = ({
  state = 'IDLE',
  speechPulse = 0,
  reducedMotion = false,
  className = '',
  interactive = true,
}) => {
  const webglOk = useMemo(() => {
    try {
      const c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
    } catch {
      return false;
    }
  }, []);

  if (!webglOk) {
    return (
      <div className={`relative h-full w-full ${className}`}>
        <SVGHologramFallback state={state} />
      </div>
    );
  }

  return (
    <HologramErrorBoundary fallback={<SVGHologramFallback state={state} />}>
      <div className={`relative h-full w-full ${className}`}>
        <Canvas
          camera={{ position: [0, 0.55, 5.75], fov: 40 }}
          dpr={[1, 1.75]}
          gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
        >
          <ambientLight intensity={0.5} color="#38bdf8" />
          <pointLight position={[3, 4, 4]} intensity={1.8} color={STATE_PALETTE[state].rim} />
          <pointLight position={[-3, -2, 3]} intensity={1.0} color="#3b82f6" />
          <RoboticEntityRig state={state} speechPulse={speechPulse} reducedMotion={reducedMotion} />
          {interactive && (
            <OrbitControls enableZoom={false} enablePan={false} maxPolarAngle={Math.PI * 0.62} minPolarAngle={Math.PI * 0.34} />
          )}
        </Canvas>
      </div>
    </HologramErrorBoundary>
  );
};
