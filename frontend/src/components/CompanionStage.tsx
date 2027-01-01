import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { AnimatePresence, motion } from 'framer-motion';
import { Cpu, Mic, MicOff, Power, RotateCcw, Send, Square, Volume2, VolumeX, X } from 'lucide-react';
import * as THREE from 'three';
import { AegisRobot, type RobotAction, type RobotMood, type RobotRegion } from '../hologram/AegisRobot';
import { useAI } from '../contexts/AIContext';
import { useSystem } from '../contexts/SystemContext';

const ACTIONS: { key: RobotAction; label: string }[] = [
  { key: 'idle', label: 'Idle' },
  { key: 'activate', label: 'Activate' },
  { key: 'wave', label: 'Wave' },
  { key: 'present', label: 'Present' },
  { key: 'analyze', label: 'Analyze' },
  { key: 'scan', label: 'Scan' },
  { key: 'alert', label: 'Alert' },
];

const REGION_LABELS: Record<RobotRegion, string> = {
  head: 'Optic Cranium',
  left_shoulder: 'Left Pauldron',
  right_shoulder: 'Right Pauldron',
  left_arm: 'Left Actuator',
  right_arm: 'Right Actuator',
  core: 'Arc Neural Core',
  torso: 'Chassis Plate',
  legs: 'Stabilizer Legs',
};

const MOOD_ACCENT: Record<RobotMood, string> = {
  IDLE: '#22d3ee',
  LISTENING: '#38bdf8',
  THINKING: '#60a5fa',
  SPEAKING: '#67e8f9',
  ALERT: '#fb7185',
};

/**
 * Multi-ring futuristic holographic projection platform, volumetric cone beam & floating telemetry rings.
 */
const ProjectionPlatform: React.FC<{
  assembly: number;
  accent: string;
  glowEnabled: boolean;
  reducedMotion: boolean;
}> = ({ assembly, accent, glowEnabled, reducedMotion }) => {
  const ring1 = useRef<THREE.Mesh>(null);
  const ring2 = useRef<THREE.Mesh>(null);
  const ring3 = useRef<THREE.Mesh>(null);
  const haloTop = useRef<THREE.Mesh>(null);
  const beamRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (reducedMotion) return;
    const t = state.clock.getElapsedTime();
    if (ring1.current) ring1.current.rotation.z = t * 0.45;
    if (ring2.current) ring2.current.rotation.z = -t * 0.62;
    if (ring3.current) ring3.current.rotation.z = t * 0.24;
    if (haloTop.current) haloTop.current.rotation.z = -t * 0.35;
    if (beamRef.current) {
      const m = beamRef.current.material as THREE.MeshBasicMaterial;
      m.opacity = glowEnabled ? (0.09 + Math.sin(t * 2.5) * 0.025) * assembly : 0.015 * assembly;
    }
  });

  return (
    <group>
      {/* Floor holographic emitter pedestal */}
      <group position={[0, -1.42, 0]}>
        <mesh ref={beamRef} position={[0, 1.68, 0]}>
          <cylinderGeometry args={[1.55, 0.96, 3.45, 48, 1, true]} />
          <meshBasicMaterial
            color={accent}
            transparent
            opacity={glowEnabled ? 0.09 * assembly : 0.015 * assembly}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.0, 64]} />
          <meshBasicMaterial color={accent} transparent opacity={0.18 * assembly} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
        <mesh ref={ring1} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.98, 1.12, 64]} />
          <meshBasicMaterial color={accent} transparent opacity={0.78 * assembly} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
        <mesh ref={ring2} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
          <ringGeometry args={[1.32, 1.4, 36]} />
          <meshBasicMaterial color="#60a5fa" transparent opacity={0.58 * assembly} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
        <mesh ref={ring3} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 0]}>
          <ringGeometry args={[1.65, 1.7, 64]} />
          <meshBasicMaterial color="#e0f2fe" transparent opacity={0.4 * assembly} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
      </group>

      {/* Overhead subtle projection emitter ring */}
      <mesh ref={haloTop} position={[0, 1.85, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.25, 1.3, 48]} />
        <meshBasicMaterial color={accent} transparent opacity={0.28 * assembly} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
    </group>
  );
};

const AudioWaveform: React.FC<{ speaking: boolean; listening: boolean; pulse: number }> = ({
  speaking,
  listening,
  pulse,
}) => (
  <div className="hidden h-6 items-center gap-[3px] px-1 sm:flex">
    {Array.from({ length: 16 }, (_, i) => {
      const env = Math.sin((i / 16) * Math.PI);
      const active = speaking || listening;
      const pct = active
        ? Math.max(18, Math.min(100, (0.28 + env * 0.72) * (38 + pulse * 62 + ((i * 19) % 21))))
        : 16 + ((i * 7) % 12);
      return (
        <div
          key={i}
          className={`w-[3px] rounded-full transition-all duration-100 ${
            listening ? 'bg-sky-300' : speaking ? 'bg-cyan-300' : 'bg-cyan-500/40'
          }`}
          style={{ height: `${pct}%` }}
        />
      );
    })}
  </div>
);

const ToggleRow: React.FC<{ label: string; active: boolean; onToggle: () => void }> = ({
  label,
  active,
  onToggle,
}) => (
  <button
    onClick={onToggle}
    className="flex w-full items-center justify-between rounded-md border border-cyan-500/20 bg-cyan-950/30 px-2.5 py-1.5 text-[10.5px] transition hover:border-cyan-400/50"
  >
    <span className="text-cyan-100">{label}</span>
    <span className={`h-3.5 w-7 rounded-full p-0.5 transition ${active ? 'bg-cyan-400/85' : 'bg-slate-700'}`}>
      <span className={`block h-2.5 w-2.5 rounded-full bg-white transition ${active ? 'translate-x-3.5' : 'translate-x-0'}`} />
    </span>
  </button>
);

export const CompanionStage: React.FC = () => {
  const {
    companionPhase,
    summonCompanion,
    dismissCompanion,
    entityState,
    handleCompanionTouch,
    speechPulse,
    messages,
    listening,
    speaking,
    voiceMuted,
    setVoiceMuted,
    sendCommand,
    startListening,
    stopListening,
    stopSpeaking,
  } = useAI();
  const { particleQuality, reducedMotion, selectedNodeId, activePage } = useSystem();

  const [input, setInput] = useState('');
  const [actionOverride, setActionOverride] = useState<RobotAction | null>(null);
  const [lastTouched, setLastTouched] = useState<RobotRegion | null>(null);
  const [particlesEnabled, setParticlesEnabled] = useState(true);
  const [glowEnabled, setGlowEnabled] = useState(true);
  const [assembly, setAssembly] = useState(0);
  const [onlineBanner, setOnlineBanner] = useState(false);
  const logRef = useRef<HTMLDivElement | null>(null);

  const particleCount = useMemo(() => {
    if (reducedMotion) return 3000;
    if (particleQuality === 'ultra') return 26000;
    if (particleQuality === 'high') return 18000;
    if (particleQuality === 'medium') return 11000;
    return 5500;
  }, [particleQuality, reducedMotion]);

  // Cinematic materialisation & shutdown timeline
  useEffect(() => {
    if (companionPhase === 'HIDDEN') {
      setAssembly(0);
      setOnlineBanner(false);
      return;
    }
    if (companionPhase === 'SUMMONING') {
      setActionOverride('activate');
      setOnlineBanner(false);
      const t1 = window.setTimeout(() => setOnlineBanner(true), 2100);
      const t2 = window.setTimeout(() => setActionOverride(null), 3200);
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }
    if (companionPhase === 'DISMISSING') {
      setOnlineBanner(false);
      setActionOverride('shutdown');
    }
  }, [companionPhase]);

  useEffect(() => {
    if (companionPhase === 'HIDDEN') {
      setAssembly(0);
      return;
    }
    if (reducedMotion) {
      setAssembly(companionPhase === 'DISMISSING' ? 0 : 1);
      return;
    }
    let raf = 0;
    const startVal = companionPhase === 'DISMISSING' ? 1 : assembly;
    const targetVal = companionPhase === 'DISMISSING' ? 0 : 1;
    const dur = companionPhase === 'SUMMONING' ? 2400 : companionPhase === 'DISMISSING' ? 1300 : 350;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / dur);
      const eased = targetVal > startVal ? 1 - Math.pow(1 - p, 3) : Math.pow(p, 2);
      setAssembly(Math.max(0, Math.min(1, startVal + (targetVal - startVal) * eased)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companionPhase, reducedMotion]);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [messages]);

  const onTouch = (region: RobotRegion) => {
    setLastTouched(region);
    // Map RobotRegion cleanly to existing AIContext touch handler
    const mapped = region === 'core' ? 'torso' : region === 'legs' ? 'skirt' : region;
    handleCompanionTouch(mapped as any);
    window.setTimeout(() => setLastTouched((cur) => (cur === region ? null : cur)), 2000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    const text = input;
    setInput('');
    setActionOverride(null);
    await sendCommand(text);
  };

  const mood: RobotMood = entityState === 'IDLE' ? 'IDLE' : entityState;
  const accent = MOOD_ACCENT[mood];
  const currentAction: RobotAction =
    actionOverride || (mood === 'ALERT' ? 'alert' : mood === 'THINKING' ? 'analyze' : mood === 'SPEAKING' ? 'present' : 'idle');

  if (companionPhase === 'HIDDEN') {
    if (selectedNodeId) return null;
    const compactPill = activePage === 'twin';
    return (
      <button
        onClick={() => summonCompanion(true)}
        className={`group fixed z-40 flex items-center gap-2 rounded-full border border-cyan-400/60 bg-[#021120]/92 font-bold uppercase tracking-wider text-cyan-100 shadow-glow backdrop-blur-xl transition hover:border-cyan-200 hover:bg-cyan-950/75 ${
          compactPill
            ? 'bottom-3 right-4 px-3.5 py-1.5 text-[10px]'
            : 'bottom-5 right-5 px-4 py-2.5 text-xs'
        }`}
        title='Activate AEGIS-X Holographic Robot (or say "Hey Aegis")'
      >
        <Cpu className={`${compactPill ? 'h-3.5 w-3.5' : 'h-4 w-4'} text-cyan-300 transition group-hover:scale-110`} />
        <span>Activate AEGIS-X</span>
      </button>
    );
  }

  return (
    <AnimatePresence>
      <motion.div
        key="aegis-robot-stage"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.4 }}
        className="fixed inset-0 z-50 flex flex-col items-center justify-end bg-[radial-gradient(ellipse_at_center,rgba(8,145,178,0.28),rgba(2,10,24,0.94)_58%,rgba(1,4,10,0.99))] backdrop-blur-sm"
      >
        <div className="scanline-overlay pointer-events-none fixed inset-0 z-[1] opacity-45" />

        {/* Top Bar */}
        <div className="fixed left-4 right-4 top-4 z-20 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 rounded-full border border-cyan-400/50 bg-[#021224]/90 px-3.5 py-1.5 backdrop-blur">
            <span className={`h-2 w-2 rounded-full bg-cyan-300 ${mood === 'ALERT' || speaking || companionPhase === 'SUMMONING' ? 'animate-ping' : ''}`} />
            <span className="font-mono text-[10.5px] font-bold uppercase tracking-[0.2em] text-cyan-100">
              {companionPhase === 'SUMMONING'
                ? 'AEGIS-X · Materializing...'
                : companionPhase === 'DISMISSING'
                ? 'AEGIS-X · Shutting Down...'
                : 'AEGIS-X ONLINE'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {lastTouched && (
              <span className="hidden rounded-full border border-cyan-400/55 bg-cyan-500/15 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-cyan-100 sm:inline">
                Sensor: {REGION_LABELS[lastTouched]}
              </span>
            )}
            <button
              onClick={() => summonCompanion(false)}
              className="flex items-center gap-1.5 rounded-full border border-cyan-400/45 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/25"
              title="Re-materialize hologram"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Re-Materialize</span>
            </button>
            <button
              onClick={() => setVoiceMuted(!voiceMuted)}
              className="rounded-full border border-cyan-500/40 bg-[#021224]/85 p-2 text-cyan-100 hover:bg-cyan-900/60"
              title={voiceMuted ? 'Unmute AI Voice' : 'Mute AI Voice'}
            >
              {voiceMuted ? <VolumeX className="h-4 w-4 text-slate-400" /> : <Volume2 className="h-4 w-4 text-cyan-300" />}
            </button>
            <button
              onClick={() => dismissCompanion()}
              className="flex items-center gap-1.5 rounded-full border border-cyan-400/50 bg-slate-950/75 px-3.5 py-1.5 text-xs font-semibold text-cyan-100 hover:bg-rose-950/60 hover:border-rose-400/50"
            >
              <Power className="h-3.5 w-3.5" />
              Shutdown
            </button>
          </div>
        </div>

        {/* Center "AEGIS-X ONLINE" brief activation flash (above head, clear of robot) */}
        <AnimatePresence>
          {onlineBanner && companionPhase === 'SUMMONING' && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 1.04 }}
              className="pointer-events-none fixed top-16 z-30 rounded-full border border-cyan-300/70 bg-cyan-500/20 px-5 py-1 font-display text-xs font-bold tracking-[0.26em] text-white shadow-glow backdrop-blur"
            >
              AEGIS-X ONLINE
            </motion.div>
          )}
        </AnimatePresence>

        {/* LEFT PANEL — Robot Actions & Display Controls */}
        <div className="fixed left-4 top-20 z-20 hidden w-48 space-y-3 rounded-xl border border-cyan-400/30 bg-[#021022]/84 p-3 shadow-glow backdrop-blur-xl md:block">
          <div>
            <div className="mb-1.5 font-mono text-[9.5px] font-bold uppercase tracking-[0.18em] text-cyan-300">
              Gesture &amp; State
            </div>
            <div className="grid grid-cols-2 gap-1">
              {ACTIONS.map((a) => (
                <button
                  key={a.key}
                  onClick={() => setActionOverride(actionOverride === a.key ? null : a.key)}
                  className={`rounded border px-1.5 py-1 text-[10px] font-medium transition ${
                    actionOverride === a.key
                      ? 'border-cyan-300 bg-cyan-500/30 text-white'
                      : 'border-cyan-900/80 bg-black/45 text-cyan-100/80 hover:border-cyan-400/60'
                  }`}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="font-mono text-[9.5px] font-bold uppercase tracking-[0.18em] text-cyan-300">
              Hologram Controls
            </div>
            <ToggleRow label="Particles" active={particlesEnabled} onToggle={() => setParticlesEnabled(!particlesEnabled)} />
            <ToggleRow label="Holo Glow" active={glowEnabled} onToggle={() => setGlowEnabled(!glowEnabled)} />
            <ToggleRow label="Voice Output" active={!voiceMuted} onToggle={() => setVoiceMuted(!voiceMuted)} />
          </div>
        </div>

        {/* RIGHT PANEL — Live Robot Telemetry */}
        <div className="fixed right-4 top-20 z-20 hidden w-52 space-y-2 rounded-xl border border-cyan-400/30 bg-[#021022]/84 p-3 shadow-glow backdrop-blur-xl lg:block">
          <div className="font-mono text-[9.5px] font-bold uppercase tracking-[0.18em] text-cyan-300">
            Core Diagnostics
          </div>
          <div className="space-y-1.5 rounded-lg border border-cyan-500/20 bg-black/45 p-2.5 text-[10.5px]">
            <div className="flex justify-between">
              <span className="text-slate-400">Status</span>
              <span className="font-mono font-semibold text-emerald-300">
                {companionPhase === 'ACTIVE' ? 'ONLINE' : companionPhase}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Unit</span>
              <span className="font-mono text-cyan-100">AEGIS-X MK.IV</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Active Mood</span>
              <span className="font-mono text-cyan-200">{mood}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Gesture</span>
              <span className="font-mono capitalize text-cyan-100">{currentAction}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Particles</span>
              <span className="font-mono text-sky-200">{particlesEnabled ? particleCount.toLocaleString() : 'OFF'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Voice</span>
              <span className={`font-mono ${speaking ? 'text-cyan-300' : listening ? 'text-sky-300' : 'text-emerald-300'}`}>
                {voiceMuted ? 'Muted' : speaking ? 'Speaking' : listening ? 'Listening' : 'Standby'}
              </span>
            </div>
          </div>
        </div>

        {/* 3D Full-Body Holographic Humanoid Robot Viewport */}
        <div className="absolute inset-0">
          <Canvas
            camera={{ position: [0, 0.08, 6.6], fov: 40 }}
            dpr={[1, 1.75]}
            gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
          >
            <ambientLight intensity={0.48} color="#7dd3fc" />
            <pointLight position={[3, 4, 4]} intensity={2.2} color={accent} />
            <pointLight position={[-3, 1, 3]} intensity={1.4} color="#3b82f6" />
            <pointLight position={[0, -1.6, 2.5]} intensity={1.8} color="#06b6d4" />

            <ProjectionPlatform
              assembly={assembly}
              accent={accent}
              glowEnabled={glowEnabled}
              reducedMotion={reducedMotion}
            />

            <AegisRobot
              mood={mood}
              action={currentAction}
              assembly={assembly}
              speechPulse={speechPulse}
              particlesEnabled={particlesEnabled}
              glowEnabled={glowEnabled}
              particleCount={particleCount}
              onTouchRegion={onTouch}
              reducedMotion={reducedMotion}
            />

            <OrbitControls
              enableZoom
              enablePan={false}
              target={[0, -0.58, 0]}
              minDistance={2.2}
              maxDistance={9.5}
              maxPolarAngle={Math.PI * 0.62}
              minPolarAngle={Math.PI * 0.24}
            />
          </Canvas>
        </div>

        {/* BOTTOM VOICE & COMMAND CONSOLE */}
        <motion.div
          initial={{ y: 24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="relative z-20 mb-4 w-[min(94vw,690px)] rounded-2xl border border-cyan-400/45 bg-[#021022]/88 p-3 shadow-[0_0_32px_rgba(34,211,238,0.22)] backdrop-blur-xl"
        >
          <div ref={logRef} className="mb-2 max-h-20 space-y-1 overflow-y-auto pr-1 text-xs">
            {messages.slice(-3).map((m) => (
              <div key={m.id} className={m.role === 'user' ? 'text-right text-slate-200' : m.alert ? 'text-rose-300' : 'text-cyan-50'}>
                <span className="mr-1.5 font-mono text-[9.5px] uppercase text-cyan-400">
                  {m.role === 'user' ? 'Operator:' : 'AEGIS-X:'}
                </span>
                {m.text}
              </div>
            ))}
          </div>

          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            {[
              { label: 'Analyse Grid', cmd: 'Analyse the infrastructure' },
              { label: 'Scan Threats', cmd: 'Any threats detected?' },
              { label: 'Run Sim', cmd: 'Run a simulation' },
              { label: 'Vuln Audit', cmd: 'Check vulnerabilities' },
              { label: 'PDF Report', cmd: 'Generate an incident report' },
            ].map((b) => (
              <button
                key={b.label}
                onClick={() => sendCommand(b.cmd)}
                className="rounded-full border border-cyan-400/35 bg-cyan-950/45 px-2.5 py-0.5 text-[10.5px] text-cyan-100 transition hover:border-cyan-300 hover:bg-cyan-800/50"
              >
                {b.label}
              </button>
            ))}
            <button
              onClick={() => dismissCompanion()}
              className="flex items-center gap-1 rounded-full border border-slate-600/60 bg-black/40 px-2.5 py-0.5 text-[10.5px] text-slate-200 transition hover:border-rose-400/60 hover:text-rose-200"
            >
              <X className="h-3 w-3" /> Shutdown
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <button
              type="button"
              onClick={listening ? stopListening : startListening}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition ${
                listening
                  ? 'animate-pulse border-sky-300 bg-sky-500/35 text-white'
                  : 'border-cyan-400/50 bg-cyan-950/55 text-cyan-100 hover:bg-cyan-800/55'
              }`}
              title={listening ? 'Stop Listening' : 'Voice Input'}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <AudioWaveform speaking={speaking} listening={listening} pulse={speechPulse} />
            {speaking && (
              <button
                type="button"
                onClick={stopSpeaking}
                className="flex h-9 items-center gap-1 rounded-lg border border-amber-400/45 bg-amber-500/15 px-2 text-[10.5px] font-semibold text-amber-200"
              >
                <Square className="h-3 w-3" /> Stop
              </button>
            )}
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder='Issue command or speak to AEGIS-X...'
              className="h-9 min-w-0 flex-1 rounded-lg border border-cyan-500/35 bg-black/75 px-3 text-xs text-white placeholder-slate-500 outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 px-3.5 text-xs font-semibold text-white shadow-glow"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
