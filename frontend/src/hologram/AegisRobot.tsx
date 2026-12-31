import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';

export type RobotRegion =
  | 'head'
  | 'left_shoulder'
  | 'right_shoulder'
  | 'left_arm'
  | 'right_arm'
  | 'core'
  | 'torso'
  | 'legs';

export type RobotMood = 'IDLE' | 'LISTENING' | 'THINKING' | 'SPEAKING' | 'ALERT';
export type RobotAction = 'idle' | 'activate' | 'wave' | 'present' | 'analyze' | 'scan' | 'alert' | 'shutdown';

const MOOD_COLORS: Record<RobotMood, { base: string; rim: string; eye: string }> = {
  IDLE: { base: '#0369a1', rim: '#22d3ee', eye: '#e0f2fe' },
  LISTENING: { base: '#0e7490', rim: '#38bdf8', eye: '#ffffff' },
  THINKING: { base: '#1d4ed8', rim: '#60a5fa', eye: '#bae6fd' },
  SPEAKING: { base: '#0284c7', rim: '#67e8f9', eye: '#ffffff' },
  ALERT: { base: '#991b1b', rim: '#fb7185', eye: '#fef08a' },
};

const HOLO_VERT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorld;
  varying vec3 vView;
  varying vec2 vUv;
  void main() {
    vUv = uv;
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
  uniform float uAssembly;
  uniform float uScanSpeed;
  uniform float uIntensity;
  uniform float uAudio;
  uniform float uGlowEnabled;

  varying vec3 vNormal;
  varying vec3 vWorld;
  varying vec3 vView;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  void main() {
    // Bottom-to-top materialization edge (-1.68 -> +1.72)
    float clipY = -1.72 + uAssembly * 3.55;
    float distEdge = clipY - vWorld.y;
    if (distEdge < 0.0) discard;

    // Bright cyan-white laser formation seam while materializing/shutting down
    float seam = smoothstep(0.18, 0.0, distEdge) * step(uAssembly, 0.992) * step(0.01, uAssembly);

    vec3 N = normalize(vNormal);
    vec3 V = normalize(vView);
    float ndv = abs(dot(N, V));
    float fresnel = pow(1.0 - clamp(ndv, 0.0, 1.0), 2.05);

    // Fine horizontal hologram scanlines
    float scanFine = smoothstep(0.75, 0.99, sin(vWorld.y * 58.0 + uTime * 2.2)) * 0.22;

    // Procedural circuit pathways / data traces embedded in robot plating
    vec2 g = vWorld.xy * 11.0 + vec2(vWorld.z * 5.0, 0.0);
    vec2 cell = floor(g);
    vec2 f = fract(g);
    float rnd = hash(cell);
    float hLine = step(0.42, rnd) * smoothstep(0.08, 0.0, abs(f.y - 0.5));
    float vLine = step(0.74, rnd) * smoothstep(0.08, 0.0, abs(f.x - 0.5));
    float circuitPulse = 0.55 + 0.45 * sin(uTime * 3.2 + rnd * 18.0 - vWorld.y * 2.0);
    float circuits = (hLine + vLine) * circuitPulse * 0.38;

    // Traveling volumetric scan sweep band
    float sweep = smoothstep(0.76, 1.0, sin(vWorld.y * 2.9 - uTime * uScanSpeed));

    float energy = (0.2 + fresnel * 0.95 + scanFine + circuits + sweep * 0.52 + uAudio * 0.16) * uIntensity;
    energy *= mix(0.65, 1.0, uGlowEnabled);

    vec3 col = mix(uBase, uRim, clamp(fresnel * 0.85 + sweep * 0.65 + circuits * 0.7, 0.0, 1.0));
    col += vec3(0.88, 0.98, 1.0) * (seam * 2.4 + fresnel * 0.28 + sweep * 0.22);

    float alpha = clamp(energy * (0.45 + uAssembly * 0.48) + seam * 0.95, 0.06, 0.96);
    gl_FragColor = vec4(col, alpha);
  }
`;

const PARTICLE_VERT = /* glsl */ `
  attribute vec3 aTarget;
  attribute vec3 aSwirl;
  attribute float aSeed;
  attribute float aSize;

  uniform float uTime;
  uniform float uAssembly;
  uniform float uAudio;
  uniform vec2 uPointer;

  varying float vSeed;
  varying float vAlpha;

  void main() {
    vSeed = aSeed;

    // Smooth vortex swirl convergence onto the exact humanoid robot silhouette
    float delay = aSeed * 0.28;
    float localA = clamp((uAssembly - delay * 0.55) / (1.0 - delay * 0.55), 0.0, 1.0);
    float ease = localA * localA * (3.0 - 2.0 * localA);

    float spin = (1.0 - ease) * 6.8 * (0.55 + aSeed * 0.6) + uTime * (0.08 * (1.0 - ease));
    float cs = cos(spin);
    float sn = sin(spin);

    vec3 p = mix(aSwirl, aTarget, ease);
    if (ease < 0.98) {
      float rx = p.x * cs - p.z * sn;
      float rz = p.x * sn + p.z * cs;
      p.x = rx;
      p.z = rz;
    }

    // Gentle living shimmer + audio breath once assembled
    float pulse = sin(uTime * 3.0 + aSeed * 25.0);
    p += normalize(p + vec3(0.001)) * (0.012 * pulse + uAudio * 0.045) * ease;

    // Interactive cursor attraction/repulsion for outer drifting particles
    float isAura = step(0.84, aSeed);
    p.x += uPointer.x * 0.35 * isAura;
    p.y += uPointer.y * 0.22 * isAura;
    if (isAura > 0.5) {
      float orb = uTime * (0.35 + aSeed * 0.25) + aSeed * 12.0;
      p.x += sin(orb) * 0.12;
      p.z += cos(orb) * 0.12;
    }

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPos;
    float distScale = 185.0 / max(-mvPos.z, 1.0);
    gl_PointSize = clamp(aSize * distScale * (0.8 + uAudio * 0.45), 1.0, 11.0);

    float activeAlpha = 0.28 + 0.72 * clamp(uAssembly * 1.4, 0.0, 1.0);
    vAlpha = activeAlpha * (0.32 + 0.68 * (0.5 + 0.5 * pulse)) * (ease > 0.95 ? 0.52 : 0.88);
  }
`;

const PARTICLE_FRAG = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying float vSeed;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float glow = pow(1.0 - d * 2.0, 2.1);
    vec3 col = mix(uColorA, uColorB, vSeed);
    col = mix(col, vec3(0.94, 0.99, 1.0), smoothstep(0.18, 0.0, d) * 0.7);
    gl_FragColor = vec4(col, glow * vAlpha);
  }
`;

/** Helper to sample anatomical humanoid points so thousands of particles genuinely assemble into the robot */
function sampleHumanoidTargets(count: number): {
  targets: Float32Array;
  swirls: Float32Array;
  seeds: Float32Array;
  sizes: Float32Array;
} {
  const targets = new Float32Array(count * 3);
  const swirls = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const sizes = new Float32Array(count);

  const rand = (min: number, max: number) => min + Math.random() * (max - min);
  const putCyl = (i: number, cx: number, cy: number, cz: number, rx: number, rz: number, h: number) => {
    const a = Math.random() * Math.PI * 2;
    const t = Math.random() - 0.5;
    targets[i * 3] = cx + Math.cos(a) * rx;
    targets[i * 3 + 1] = cy + t * h;
    targets[i * 3 + 2] = cz + Math.sin(a) * rz;
  };
  const putSphere = (i: number, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number) => {
    const u = Math.random() * Math.PI * 2;
    const v = Math.acos(2 * Math.random() - 1);
    targets[i * 3] = cx + Math.sin(v) * Math.cos(u) * rx;
    targets[i * 3 + 1] = cy + Math.cos(v) * ry;
    targets[i * 3 + 2] = cz + Math.sin(v) * Math.sin(u) * rz;
  };

  for (let i = 0; i < count; i++) {
    const s = Math.random();
    seeds[i] = s;
    sizes[i] = rand(0.024, 0.068);

    // Wide swirling vortex start position
    const ang = Math.random() * Math.PI * 2;
    const rad = rand(0.6, 3.2);
    swirls[i * 3] = Math.cos(ang) * rad;
    swirls[i * 3 + 1] = rand(-1.7, 1.9);
    swirls[i * 3 + 2] = Math.sin(ang) * rad;

    const r = Math.random();
    if (r < 0.14) {
      // Head & cranium
      putSphere(i, 0, 1.24, 0.02, 0.21, 0.27, 0.24);
    } else if (r < 0.18) {
      // Neck
      putCyl(i, 0, 0.94, 0, 0.09, 0.09, 0.22);
    } else if (r < 0.4) {
      // Sculpted torso & chest armor
      const yOff = rand(-0.22, 0.72);
      const widen = yOff > 0.2 ? 0.34 : 0.24;
      putCyl(i, 0, yOff, 0.02, widen + 0.06, 0.21, 0.14);
    } else if (r < 0.56) {
      // Arms & gauntlets
      const side = Math.random() < 0.5 ? -1 : 1;
      putCyl(i, side * rand(0.46, 0.6), rand(-0.18, 0.74), 0.02, 0.1, 0.1, 0.14);
    } else if (r < 0.84) {
      // Legs & greaves
      const side = Math.random() < 0.5 ? -1 : 1;
      putCyl(i, side * 0.2, rand(-1.62, -0.18), 0.0, 0.115, 0.12, 0.16);
    } else {
      // Ambient orbiting geometric aura particles
      const oa = Math.random() * Math.PI * 2;
      const or = rand(1.15, 2.75);
      targets[i * 3] = Math.cos(oa) * or;
      targets[i * 3 + 1] = rand(-1.65, 1.85);
      targets[i * 3 + 2] = Math.sin(oa) * or;
    }
  }

  return { targets, swirls, seeds, sizes };
}

/** Safe disposable geometry hook */
function useGeo<T extends THREE.BufferGeometry>(factory: () => T): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const geo = useMemo(factory, []);
  useEffect(() => () => geo.dispose(), [geo]);
  return geo;
}

const HoloPart: React.FC<{
  geometry: THREE.BufferGeometry;
  holoMat: THREE.ShaderMaterial;
  edgeMat: THREE.LineBasicMaterial;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
  edgeAngle?: number;
  region: RobotRegion;
  onHit: (region: RobotRegion, point: THREE.Vector3) => void;
}> = ({ geometry, holoMat, edgeMat, position, rotation, scale, edgeAngle = 22, region, onHit }) => {
  const edgeGeo = useMemo(() => new THREE.EdgesGeometry(geometry, edgeAngle), [geometry, edgeAngle]);
  useEffect(() => () => edgeGeo.dispose(), [edgeGeo]);
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh
        geometry={geometry}
        material={holoMat}
        onPointerDown={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          onHit(region, e.point.clone());
        }}
        onPointerOver={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      />
      <lineSegments geometry={edgeGeo} material={edgeMat} />
    </group>
  );
};

interface RippleData {
  id: number;
  pos: THREE.Vector3;
  color: string;
}

const TouchRipple: React.FC<{ pos: THREE.Vector3; color: string; onDone: () => void }> = ({ pos, color, onDone }) => {
  const ref = useRef<THREE.Mesh>(null);
  const ageRef = useRef(0);
  const doneRef = useRef(false);
  useFrame((_, delta) => {
    ageRef.current += Math.min(delta, 0.05);
    const p = Math.min(1, ageRef.current / 0.75);
    if (ref.current) {
      const s = 0.08 + p * 0.65;
      ref.current.scale.set(s, s, s);
      (ref.current.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.9;
    }
    if (p >= 1 && !doneRef.current) {
      doneRef.current = true;
      onDone();
    }
  });
  return (
    <mesh ref={ref} position={[pos.x, pos.y, pos.z + 0.06]}>
      <ringGeometry args={[0.74, 0.9, 40]} />
      <meshBasicMaterial color={color} transparent opacity={0.9} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} />
    </mesh>
  );
};

/**
 * Full-Body Sculpted Procedural Holographic Humanoid AI Robot (AEGIS-X).
 * - Sculpted LatheGeometry cranium, articulated jaw, glowing optical eyes,
 *   voice-reactive mouth waveform, hydraulic neck pistons, curved chest armor,
 *   recessed Arc-Core intelligence reactor, TubeGeometry energy pathways,
 *   segmented spine & ribs, layered pauldrons, 5-fingered robotic hands,
 *   armored thighs/shins/knees, and stabilizer feet.
 * - Custom GLSL circuitry/scanline/Fresnel materialization shader.
 * - Thousands of GPU particles converging onto the exact humanoid silhouette.
 */
export const AegisRobot: React.FC<{
  mood: RobotMood;
  action?: RobotAction;
  assembly: number; // 0 = dispersed particles, 1 = fully materialized
  speechPulse: number;
  particlesEnabled?: boolean;
  glowEnabled?: boolean;
  particleCount?: number;
  onTouchRegion: (region: RobotRegion) => void;
  reducedMotion: boolean;
}> = ({
  mood,
  action = 'idle',
  assembly,
  speechPulse,
  particlesEnabled = true,
  glowEnabled = true,
  particleCount = 18000,
  onTouchRegion,
  reducedMotion,
}) => {
  const rootRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const eyeLeftRef = useRef<THREE.Mesh>(null);
  const eyeRightRef = useRef<THREE.Mesh>(null);
  const jawRef = useRef<THREE.Group>(null);
  const upperTorsoRef = useRef<THREE.Group>(null);
  const coreSpinRef = useRef<THREE.Mesh>(null);
  const lArmRef = useRef<THREE.Group>(null);
  const rArmRef = useRef<THREE.Group>(null);
  const lForeRef = useRef<THREE.Group>(null);
  const rForeRef = useRef<THREE.Group>(null);
  const lLegRef = useRef<THREE.Group>(null);
  const rLegRef = useRef<THREE.Group>(null);
  const mouthBarRefs = useRef<(THREE.Mesh | null)[]>([]);
  const scanRingRef = useRef<THREE.Mesh>(null);
  const [ripples, setRipples] = useState<RippleData[]>([]);
  const rippleSeq = useRef(0);

  const holoMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: HOLO_VERT,
        fragmentShader: HOLO_FRAG,
        uniforms: {
          uBase: { value: new THREE.Color(MOOD_COLORS.IDLE.base) },
          uRim: { value: new THREE.Color(MOOD_COLORS.IDLE.rim) },
          uTime: { value: 0 },
          uAssembly: { value: 0 },
          uScanSpeed: { value: 2.2 },
          uIntensity: { value: 1.05 },
          uAudio: { value: 0 },
          uGlowEnabled: { value: 1.0 },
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
        color: MOOD_COLORS.IDLE.rim,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    []
  );

  const eyeMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: MOOD_COLORS.IDLE.eye,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    []
  );

  const tubeMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#67e8f9',
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    []
  );

  const { particleGeo, particleMat } = useMemo(() => {
    const data = sampleHumanoidTargets(particleCount);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(data.targets, 3));
    geo.setAttribute('aTarget', new THREE.BufferAttribute(data.targets, 3));
    geo.setAttribute('aSwirl', new THREE.BufferAttribute(data.swirls, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(data.seeds, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(data.sizes, 1));
    const mat = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERT,
      fragmentShader: PARTICLE_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uAssembly: { value: 0 },
        uAudio: { value: 0 },
        uPointer: { value: new THREE.Vector2(0, 0) },
        uColorA: { value: new THREE.Color('#0ea5e9') },
        uColorB: { value: new THREE.Color('#e0f2fe') },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    return { particleGeo: geo, particleMat: mat };
  }, [particleCount]);

  useEffect(() => {
    return () => {
      holoMat.dispose();
      edgeMat.dispose();
      eyeMat.dispose();
      tubeMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
    };
  }, [holoMat, edgeMat, eyeMat, tubeMat, particleGeo, particleMat]);

  // Sculpted humanoid Lathe/Tube/Armour geometries
  const craniumGeo = useGeo(() => {
    const pts = [
      new THREE.Vector2(0.0, -0.22),
      new THREE.Vector2(0.095, -0.2),
      new THREE.Vector2(0.145, -0.1),
      new THREE.Vector2(0.165, 0.0),
      new THREE.Vector2(0.195, 0.1),
      new THREE.Vector2(0.205, 0.2),
      new THREE.Vector2(0.17, 0.29),
      new THREE.Vector2(0.09, 0.34),
      new THREE.Vector2(0.0, 0.35),
    ];
    return new THREE.LatheGeometry(pts, 20);
  });

  const visorCowlGeo = useGeo(() => new THREE.CylinderGeometry(0.19, 0.175, 0.1, 16, 1, false, -Math.PI * 0.48, Math.PI * 0.96));
  const jawGeo = useGeo(() => new THREE.CylinderGeometry(0.125, 0.088, 0.15, 8));
  const earPodGeo = useGeo(() => new THREE.CylinderGeometry(0.068, 0.068, 0.045, 12));
  const neckCoreGeo = useGeo(() => new THREE.CylinderGeometry(0.075, 0.095, 0.26, 12));
  const neckPistonGeo = useGeo(() => new THREE.CylinderGeometry(0.018, 0.018, 0.26, 8));

  const chestGeo = useGeo(() => {
    const pts = [
      new THREE.Vector2(0.0, -0.34),
      new THREE.Vector2(0.2, -0.32),
      new THREE.Vector2(0.23, -0.14),
      new THREE.Vector2(0.28, 0.08),
      new THREE.Vector2(0.36, 0.28),
      new THREE.Vector2(0.38, 0.42),
      new THREE.Vector2(0.22, 0.48),
      new THREE.Vector2(0.0, 0.49),
    ];
    return new THREE.LatheGeometry(pts, 18);
  });

  const pecPlateGeo = useGeo(() => new THREE.BoxGeometry(0.24, 0.22, 0.1));
  const clavicleGeo = useGeo(() => new THREE.CylinderGeometry(0.048, 0.048, 0.84, 10));
  const waistGeo = useGeo(() => new THREE.CylinderGeometry(0.21, 0.24, 0.28, 12));
  const pelvisGeo = useGeo(() => new THREE.CylinderGeometry(0.24, 0.19, 0.22, 10));
  const pauldronGeo = useGeo(() => new THREE.SphereGeometry(0.18, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.6));
  const upperArmGeo = useGeo(() => new THREE.CylinderGeometry(0.088, 0.074, 0.48, 12));
  const forearmGeo = useGeo(() => new THREE.CylinderGeometry(0.078, 0.056, 0.46, 12));
  const palmGeo = useGeo(() => new THREE.BoxGeometry(0.09, 0.11, 0.042));
  const fingerGeo = useGeo(() => new THREE.CylinderGeometry(0.011, 0.008, 0.095, 6));
  const thighGeo = useGeo(() => new THREE.CylinderGeometry(0.125, 0.096, 0.64, 12));
  const kneeGeo = useGeo(() => new THREE.SphereGeometry(0.092, 12, 10));
  const shinGeo = useGeo(() => new THREE.CylinderGeometry(0.098, 0.072, 0.66, 12));
  const footGeo = useGeo(() => new THREE.BoxGeometry(0.15, 0.09, 0.3));

  // Glowing internal energy conduit tubes (CatmullRomCurve3)
  const conduitLGeo = useGeo(
    () =>
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.08, 0.14, 0.17),
          new THREE.Vector3(-0.22, 0.26, 0.15),
          new THREE.Vector3(-0.36, 0.35, 0.04),
        ]),
        16,
        0.012,
        8,
        false
      )
  );
  const conduitRGeo = useGeo(
    () =>
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.08, 0.14, 0.17),
          new THREE.Vector3(0.22, 0.26, 0.15),
          new THREE.Vector3(0.36, 0.35, 0.04),
        ]),
        16,
        0.012,
        8,
        false
      )
  );
  const spineTubeGeo = useGeo(
    () =>
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0.72, -0.14),
          new THREE.Vector3(0, 0.3, -0.17),
          new THREE.Vector3(0, -0.15, -0.13),
        ]),
        16,
        0.016,
        8,
        false
      )
  );

  const targetBase = useRef(new THREE.Color(MOOD_COLORS.IDLE.base));
  const targetRim = useRef(new THREE.Color(MOOD_COLORS.IDLE.rim));
  const targetEye = useRef(new THREE.Color(MOOD_COLORS.IDLE.eye));

  useEffect(() => {
    const p = MOOD_COLORS[mood];
    targetBase.current.set(p.base);
    targetRim.current.set(p.rim);
    targetEye.current.set(p.eye);
  }, [mood]);

  const handleHit = (region: RobotRegion, pt: THREE.Vector3) => {
    const id = ++rippleSeq.current;
    setRipples((prev) => [...prev.slice(-3), { id, pos: pt, color: MOOD_COLORS[mood].rim }]);
    onTouchRegion(region);
  };

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.getElapsedTime();
    const k = Math.min(1, dt * 5.0);

    holoMat.uniforms.uBase.value.lerp(targetBase.current, k);
    holoMat.uniforms.uRim.value.lerp(targetRim.current, k);
    holoMat.uniforms.uAssembly.value = assembly;
    holoMat.uniforms.uAudio.value = speechPulse;
    holoMat.uniforms.uGlowEnabled.value = glowEnabled ? 1.0 : 0.0;
    holoMat.uniforms.uScanSpeed.value =
      mood === 'ALERT' ? 6.0 : mood === 'THINKING' ? 4.4 : mood === 'SPEAKING' ? 3.2 : 1.9;
    holoMat.uniforms.uIntensity.value =
      mood === 'ALERT' ? 1.32 + Math.sin(t * 9) * 0.2 : mood === 'SPEAKING' ? 1.2 + speechPulse * 0.22 : 1.04;

    edgeMat.color.lerp(targetRim.current, k);
    edgeMat.opacity = Math.max(0, (assembly - 0.12) * 0.82) * (glowEnabled ? 1 : 0.55);

    // Eyes illuminate dramatically right after the head materializes (assembly > 0.78)
    const eyeFade = THREE.MathUtils.clamp((assembly - 0.76) / 0.22, 0, 1);
    eyeMat.color.lerp(targetEye.current, k);
    eyeMat.opacity = eyeFade * (0.88 + Math.sin(t * (mood === 'ALERT' ? 10 : 3)) * 0.12);
    tubeMat.color.lerp(targetRim.current, k);
    tubeMat.opacity = Math.max(0, (assembly - 0.35) * 0.75) * (glowEnabled ? 1 : 0.35);

    if (!reducedMotion) {
      holoMat.uniforms.uTime.value = t;
      particleMat.uniforms.uTime.value = t;
    }
    particleMat.uniforms.uAssembly.value = assembly;
    particleMat.uniforms.uAudio.value = speechPulse;
    particleMat.uniforms.uPointer.value.lerp(state.pointer, k);
    particleMat.uniforms.uColorA.value.lerp(targetRim.current, k);
    particleMat.uniforms.uColorB.value.lerp(targetEye.current, k);

    // Subtle floating hover + breathing
    if (rootRef.current && !reducedMotion) {
      rootRef.current.position.y = Math.sin(t * 1.45) * 0.032 * assembly;
    }
    if (upperTorsoRef.current && !reducedMotion) {
      upperTorsoRef.current.position.y = 0.24 + Math.sin(t * 1.7) * 0.014;
      upperTorsoRef.current.rotation.y = Math.sin(t * 0.55) * 0.035;
    }
    if (coreSpinRef.current && !reducedMotion) {
      coreSpinRef.current.rotation.z = t * (mood === 'THINKING' ? 3.4 : mood === 'ALERT' ? 4.8 : 1.3);
      const s = 1 + speechPulse * 0.18 + Math.sin(t * 3.2) * 0.06;
      coreSpinRef.current.scale.setScalar(s);
    }

    // Cursor head & eye gaze tracking
    if (headRef.current) {
      const targetYaw = state.pointer.x * 0.38;
      const targetPitch = -state.pointer.y * 0.22 + (action === 'analyze' ? 0.08 : 0);
      const targetRoll = action === 'analyze' ? 0.08 : Math.sin(t * 0.65) * 0.02;
      headRef.current.rotation.y += (targetYaw - headRef.current.rotation.y) * k;
      headRef.current.rotation.x += (targetPitch - headRef.current.rotation.x) * k;
      headRef.current.rotation.z += (targetRoll - headRef.current.rotation.z) * k;
    }
    if (eyeLeftRef.current && eyeRightRef.current) {
      const ex = state.pointer.x * 0.014;
      const ey = state.pointer.y * 0.01;
      eyeLeftRef.current.position.x = -0.072 + ex;
      eyeLeftRef.current.position.y = 0.06 + ey;
      eyeRightRef.current.position.x = 0.072 + ex;
      eyeRightRef.current.position.y = 0.06 + ey;
    }

    // Voice-synchronized mouth aperture & equalizer bars
    const isTalking = mood === 'SPEAKING' || speechPulse > 0.05;
    if (jawRef.current) {
      const open = isTalking ? Math.abs(Math.sin(t * 16.0)) * 0.028 + speechPulse * 0.02 : 0;
      jawRef.current.position.y = -0.105 - open;
    }
    mouthBarRefs.current.forEach((bar, i) => {
      if (!bar) return;
      const sy = isTalking ? 0.35 + Math.abs(Math.sin(t * 18 + i * 1.15)) * 1.9 + speechPulse * 0.8 : mood === 'LISTENING' ? 0.4 + Math.abs(Math.sin(t * 7 + i)) * 0.6 : 0.25;
      bar.scale.y += (sy - bar.scale.y) * Math.min(1, dt * 16);
    });

    // Articulated arm/hand gestures smoothly blended per action
    let lArmZ = -0.14, lArmX = 0.05, lForeX = -0.22;
    let rArmZ = 0.14, rArmX = 0.05, rForeX = -0.22;

    if (action === 'activate' || action === 'wave') {
      rArmZ = 0.82; rArmX = -0.42; rForeX = -1.25 + Math.sin(t * 6.5) * 0.22;
    } else if (action === 'present' || mood === 'SPEAKING') {
      lArmZ = -0.34; lArmX = -0.38; lForeX = -0.68 + Math.sin(t * 2.4) * 0.1;
      rArmZ = 0.34; rArmX = -0.38; rForeX = -0.68 - Math.sin(t * 2.4) * 0.1;
    } else if (action === 'analyze' || mood === 'THINKING') {
      rArmZ = 0.22; rArmX = -0.78; rForeX = -1.38;
      lArmZ = -0.24; lArmX = -0.28; lForeX = -0.82;
    } else if (action === 'scan') {
      lArmZ = -0.62; lArmX = -0.55; lForeX = -0.45;
      rArmZ = 0.62; rArmX = -0.55; rForeX = -0.45;
    } else if (action === 'alert' || mood === 'ALERT') {
      lArmZ = -0.26; lArmX = -0.32; lForeX = -0.95;
      rArmZ = 0.26; rArmX = -0.32; rForeX = -0.95;
    } else if (action === 'shutdown') {
      lArmZ = -0.06; rArmZ = 0.06; lForeX = -0.08; rForeX = -0.08;
    }

    const blendRot = (obj: THREE.Object3D | null, x: number, y: number, z: number) => {
      if (!obj) return;
      obj.rotation.x += (x - obj.rotation.x) * k;
      obj.rotation.y += (y - obj.rotation.y) * k;
      obj.rotation.z += (z - obj.rotation.z) * k;
    };
    blendRot(lArmRef.current, lArmX, 0, lArmZ);
    blendRot(rArmRef.current, rArmX, 0, rArmZ);
    blendRot(lForeRef.current, lForeX, 0, 0);
    blendRot(rForeRef.current, rForeX, 0, 0);

    // Subtle leg stance micro-balance
    blendRot(lLegRef.current, 0, 0, -0.025);
    blendRot(rLegRef.current, 0, 0, 0.025);

    // Scanning ring along materialization beam
    if (scanRingRef.current) {
      const isTrans = assembly > 0.02 && assembly < 0.99;
      const y = isTrans ? -1.72 + assembly * 3.55 : ((t * 0.6) % 3.4) - 1.68;
      scanRingRef.current.position.y = y;
      const sm = scanRingRef.current.material as THREE.MeshBasicMaterial;
      sm.color.copy(holoMat.uniforms.uRim.value);
      sm.opacity = isTrans ? 0.95 : assembly > 0.85 ? 0.32 : 0;
    }
  });

  return (
    <group>
      {/* Thousands of GPU particles converging onto the exact humanoid robot silhouette */}
      {particlesEnabled && <points geometry={particleGeo} material={particleMat} />}

      {/* Horizontal active laser scan beam */}
      <mesh ref={scanRingRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.72, 0.88, 64]} />
        <meshBasicMaterial color="#67e8f9" transparent opacity={0.4} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>

      <group ref={rootRef}>
        {/* === UPPER TORSO, HEAD & ARMS === */}
        <group ref={upperTorsoRef} position={[0, 0.24, 0]}>
          {/* Sculpted chest armor & clavicle */}
          <HoloPart geometry={chestGeo} holoMat={holoMat} edgeMat={edgeMat} scale={[1.08, 1.0, 0.72]} region="torso" onHit={handleHit} />
          <HoloPart geometry={pecPlateGeo} holoMat={holoMat} edgeMat={edgeMat} position={[-0.145, 0.22, 0.2]} rotation={[0.08, 0.22, -0.06]} region="torso" onHit={handleHit} />
          <HoloPart geometry={pecPlateGeo} holoMat={holoMat} edgeMat={edgeMat} position={[0.145, 0.22, 0.2]} rotation={[0.08, -0.22, 0.06]} region="torso" onHit={handleHit} />
          <HoloPart geometry={clavicleGeo} holoMat={holoMat} edgeMat={edgeMat} position={[0, 0.44, 0]} rotation={[0, 0, Math.PI / 2]} region="torso" onHit={handleHit} />

          {/* Glowing internal Arc-Core reactor & energy conduits */}
          <group position={[0, 0.16, 0.25]}>
            <mesh ref={coreSpinRef} material={eyeMat}>
              <torusGeometry args={[0.115, 0.016, 10, 6]} />
            </mesh>
            <mesh
              onPointerDown={(e: ThreeEvent<PointerEvent>) => {
                e.stopPropagation();
                handleHit('core', e.point.clone());
              }}
              material={eyeMat}
            >
              <octahedronGeometry args={[0.072, 1]} />
            </mesh>
          </group>
          <mesh geometry={conduitLGeo} material={tubeMat} />
          <mesh geometry={conduitRGeo} material={tubeMat} />
          <mesh geometry={spineTubeGeo} material={tubeMat} />

          {/* === HEAD ASSEMBLY === */}
          <group ref={headRef} position={[0, 0.92, 0.02]}>
            <HoloPart geometry={craniumGeo} holoMat={holoMat} edgeMat={edgeMat} region="head" onHit={handleHit} edgeAngle={16} />
            <HoloPart geometry={visorCowlGeo} holoMat={holoMat} edgeMat={edgeMat} position={[0, 0.1, 0.02]} region="head" onHit={handleHit} />
            <HoloPart geometry={earPodGeo} holoMat={holoMat} edgeMat={edgeMat} position={[-0.21, 0.05, 0]} rotation={[0, 0, Math.PI / 2]} region="head" onHit={handleHit} />
            <HoloPart geometry={earPodGeo} holoMat={holoMat} edgeMat={edgeMat} position={[0.21, 0.05, 0]} rotation={[0, 0, Math.PI / 2]} region="head" onHit={handleHit} />

            {/* Illuminated Optical Eyes (gaze tracks mouse cursor!) */}
            <mesh ref={eyeLeftRef} position={[-0.072, 0.06, 0.195]} material={eyeMat}>
              <capsuleGeometry args={[0.018, 0.042, 6, 8]} />
            </mesh>
            <mesh ref={eyeRightRef} position={[0.072, 0.06, 0.195]} material={eyeMat}>
              <capsuleGeometry args={[0.018, 0.042, 6, 8]} />
            </mesh>

            {/* Articulated Jaw + Audio-Synced Holographic Mouth Aperture */}
            <group ref={jawRef} position={[0, -0.105, 0.045]}>
              <HoloPart geometry={jawGeo} holoMat={holoMat} edgeMat={edgeMat} scale={[1.0, 0.85, 1.05]} region="head" onHit={handleHit} />
              <group position={[0, 0.01, 0.115]}>
                {[-0.052, -0.026, 0, 0.026, 0.052].map((mx, i) => (
                  <mesh
                    key={i}
                    ref={(el) => {
                      mouthBarRefs.current[i] = el;
                    }}
                    position={[mx, 0, 0]}
                    material={eyeMat}
                  >
                    <boxGeometry args={[0.016, 0.028, 0.012]} />
                  </mesh>
                ))}
              </group>
            </group>
          </group>

          {/* === HYDRAULIC NECK === */}
          <group position={[0, 0.62, 0]}>
            <HoloPart geometry={neckCoreGeo} holoMat={holoMat} edgeMat={edgeMat} region="head" onHit={handleHit} />
            <HoloPart geometry={neckPistonGeo} holoMat={holoMat} edgeMat={edgeMat} position={[-0.09, 0, 0.04]} rotation={[0, 0, 0.14]} region="head" onHit={handleHit} />
            <HoloPart geometry={neckPistonGeo} holoMat={holoMat} edgeMat={edgeMat} position={[0.09, 0, 0.04]} rotation={[0, 0, -0.14]} region="head" onHit={handleHit} />
          </group>

          {/* === LEFT ARM + 5-FINGERED HAND === */}
          <group ref={lArmRef} position={[-0.49, 0.36, 0]}>
            <HoloPart geometry={pauldronGeo} holoMat={holoMat} edgeMat={edgeMat} position={[0, 0.02, 0]} rotation={[0, 0, 0.35]} region="left_shoulder" onHit={handleHit} />
            <HoloPart geometry={upperArmGeo} holoMat={holoMat} edgeMat={edgeMat} position={[-0.02, -0.26, 0]} region="left_arm" onHit={handleHit} />
            <group ref={lForeRef} position={[-0.02, -0.52, 0]}>
              <HoloPart geometry={forearmGeo} holoMat={holoMat} edgeMat={edgeMat} position={[0, -0.24, 0]} region="left_arm" onHit={handleHit} />
              <group position={[0, -0.52, 0.01]}>
                <HoloPart geometry={palmGeo} holoMat={holoMat} edgeMat={edgeMat} region="left_arm" onHit={handleHit} />
                {[-0.032, -0.011, 0.011, 0.032].map((fx, i) => (
                  <HoloPart key={i} geometry={fingerGeo} holoMat={holoMat} edgeMat={edgeMat} position={[fx, -0.095, 0]} region="left_arm" onHit={handleHit} />
                ))}
                <HoloPart geometry={fingerGeo} holoMat={holoMat} edgeMat={edgeMat} position={[0.056, -0.035, 0.015]} rotation={[0, 0, -0.55]} scale={[1.1, 0.78, 1.1]} region="left_arm" onHit={handleHit} />
              </group>
            </group>
          </group>

          {/* === RIGHT ARM + 5-FINGERED HAND === */}
          <group ref={rArmRef} position={[0.49, 0.36, 0]}>
            <HoloPart geometry={pauldronGeo} holoMat={holoMat} edgeMat={edgeMat} position={[0, 0.02, 0]} rotation={[0, 0, -0.35]} region="right_shoulder" onHit={handleHit} />
            <HoloPart geometry={upperArmGeo} holoMat={holoMat} edgeMat={edgeMat} position={[0.02, -0.26, 0]} region="right_arm" onHit={handleHit} />
            <group ref={rForeRef} position={[0.02, -0.52, 0]}>
              <HoloPart geometry={forearmGeo} holoMat={holoMat} edgeMat={edgeMat} position={[0, -0.24, 0]} region="right_arm" onHit={handleHit} />
              <group position={[0, -0.52, 0.01]}>
                <HoloPart geometry={palmGeo} holoMat={holoMat} edgeMat={edgeMat} region="right_arm" onHit={handleHit} />
                {[-0.032, -0.011, 0.011, 0.032].map((fx, i) => (
                  <HoloPart key={i} geometry={fingerGeo} holoMat={holoMat} edgeMat={edgeMat} position={[fx, -0.095, 0]} region="right_arm" onHit={handleHit} />
                ))}
                <HoloPart geometry={fingerGeo} holoMat={holoMat} edgeMat={edgeMat} position={[-0.056, -0.035, 0.015]} rotation={[0, 0, 0.55]} scale={[1.1, 0.78, 1.1]} region="right_arm" onHit={handleHit} />
              </group>
            </group>
          </group>
        </group>

        {/* === WAIST & PELVIC CHASSIS === */}
        <HoloPart geometry={waistGeo} holoMat={holoMat} edgeMat={edgeMat} position={[0, -0.02, 0]} scale={[1.06, 1, 0.76]} region="torso" onHit={handleHit} />
        <HoloPart geometry={pelvisGeo} holoMat={holoMat} edgeMat={edgeMat} position={[0, -0.24, 0]} scale={[1.08, 1, 0.78]} region="legs" onHit={handleHit} />

        {/* === LEFT LEG & STABILIZER FOOT === */}
        <group ref={lLegRef} position={[-0.18, -0.32, 0]}>
          <HoloPart geometry={thighGeo} holoMat={holoMat} edgeMat={edgeMat} position={[0, -0.32, 0]} region="legs" onHit={handleHit} />
          <HoloPart geometry={kneeGeo} holoMat={holoMat} edgeMat={edgeMat} position={[0, -0.66, 0.02]} region="legs" onHit={handleHit} />
          <HoloPart geometry={shinGeo} holoMat={holoMat} edgeMat={edgeMat} position={[0, -1.0, 0]} region="legs" onHit={handleHit} />
          <HoloPart geometry={footGeo} holoMat={holoMat} edgeMat={edgeMat} position={[0, -1.32, 0.07]} region="legs" onHit={handleHit} />
        </group>

        {/* === RIGHT LEG & STABILIZER FOOT === */}
        <group ref={rLegRef} position={[0.18, -0.32, 0]}>
          <HoloPart geometry={thighGeo} holoMat={holoMat} edgeMat={edgeMat} position={[0, -0.32, 0]} region="legs" onHit={handleHit} />
          <HoloPart geometry={kneeGeo} holoMat={holoMat} edgeMat={edgeMat} position={[0, -0.66, 0.02]} region="legs" onHit={handleHit} />
          <HoloPart geometry={shinGeo} holoMat={holoMat} edgeMat={edgeMat} position={[0, -1.0, 0]} region="legs" onHit={handleHit} />
          <HoloPart geometry={footGeo} holoMat={holoMat} edgeMat={edgeMat} position={[0, -1.32, 0.07]} region="legs" onHit={handleHit} />
        </group>
      </group>

      {ripples.map((r) => (
        <TouchRipple key={r.id} pos={r.pos} color={r.color} onDone={() => setRipples((prev) => prev.filter((x) => x.id !== r.id))} />
      ))}
    </group>
  );
};
