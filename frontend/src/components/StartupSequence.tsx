import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Shield, SkipForward, Volume2 } from 'lucide-react';
import { AegisHologram } from '../hologram/AegisHologram';
import { ParticleField } from '../particles/ParticleField';
import { soundEngine } from '../audio/soundEngine';
import { browserVoiceProvider } from '../ai/voiceAgent';

const BOOT_PHASES = [
  'Initializing quantum telemetry matrix...',
  'Assembling holographic projection lattice...',
  'Materializing AEGIS neural presence...',
  'Synchronizing five infrastructure sectors...',
  'Running baseline diagnostics & anomaly guard...',
  'AEGIS-X ONLINE. All primary systems operational.',
];

export const StartupSequence: React.FC<{ onComplete: () => void; reducedMotion?: boolean }> = ({
  onComplete,
  reducedMotion = false,
}) => {
  const [activated, setActivated] = useState(false);
  const [phaseIdx, setPhaseIdx] = useState(0);

  const finish = () => {
    browserVoiceProvider.stop();
    sessionStorage.setItem('aegis_boot_done', '1');
    onComplete();
  };

  useEffect(() => {
    if (!activated) return;
    if (reducedMotion) {
      finish();
      return;
    }

    soundEngine.play('activation');
    const timers: number[] = [];
    timers.push(window.setTimeout(() => { setPhaseIdx(1); }, 650));
    timers.push(window.setTimeout(() => { setPhaseIdx(2); soundEngine.play('init'); }, 1350));
    timers.push(window.setTimeout(() => { setPhaseIdx(3); soundEngine.play('scan'); }, 2250));
    timers.push(window.setTimeout(() => { setPhaseIdx(4); }, 3100));
    timers.push(
      window.setTimeout(() => {
        setPhaseIdx(5);
        browserVoiceProvider.speak(BOOT_PHASES[5], { emotion: 'warm' });
      }, 3850)
    );
    timers.push(window.setTimeout(finish, 6600));

    return () => timers.forEach((id) => window.clearTimeout(id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activated, reducedMotion]);

  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#020612]">
      <div className="pointer-events-none absolute inset-0 opacity-80">
        <ParticleField quality="high" formation={activated && phaseIdx >= 1 ? 'vortex' : 'wave'} reducedMotion={reducedMotion} />
      </div>

      {/* Skip button always accessible */}
      <button
        onClick={finish}
        className="fixed right-6 top-6 z-20 flex items-center gap-1.5 rounded-lg border border-cyan-400/35 bg-slate-950/70 px-3 py-1.5 font-mono text-xs text-cyan-200 backdrop-blur transition hover:border-cyan-300 hover:bg-cyan-500/20"
      >
        <SkipForward className="h-3.5 w-3.5" />
        Skip Intro
      </button>

      {!activated ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          className="relative z-10 flex flex-col items-center text-center px-6"
        >
          <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-400/50 bg-cyan-500/15 shadow-glow">
            <Shield className="h-8 w-8 text-cyan-300" />
          </div>
          <h1 className="font-display text-4xl font-bold tracking-[0.2em] text-white sm:text-5xl">
            AEGIS<span className="text-cyan-400">-X</span>
          </h1>
          <p className="mt-2 font-mono text-xs uppercase tracking-[0.24em] text-cyan-300/80">
            Autonomous Infrastructure Intelligence
          </p>
          <button
            onClick={() => {
              soundEngine.unlock();
              setActivated(true);
            }}
            className="mt-8 flex items-center gap-2 rounded-full border border-cyan-300/70 bg-gradient-to-r from-cyan-500/30 to-blue-600/30 px-7 py-3 font-mono text-xs font-bold uppercase tracking-[0.2em] text-white shadow-glow backdrop-blur transition hover:from-cyan-500/50 hover:to-blue-600/50"
          >
            <Volume2 className="h-4 w-4 text-cyan-300" />
            Initialize Neural Core
          </button>
        </motion.div>
      ) : (
        <div className="relative z-10 flex w-full max-w-2xl flex-col items-center px-6 text-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: phaseIdx >= 2 ? 1 : 0.25, scale: phaseIdx >= 2 ? 1 : 0.88 }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
            className="h-72 w-72 sm:h-80 sm:w-80"
          >
            <AegisHologram
              state={phaseIdx >= 5 ? 'SPEAKING' : phaseIdx >= 3 ? 'THINKING' : 'IDLE'}
              reducedMotion={reducedMotion}
              interactive={false}
            />
          </motion.div>

          <motion.div
            key={phaseIdx}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-2 font-mono text-xs uppercase tracking-[0.18em] text-cyan-300"
          >
            {BOOT_PHASES[phaseIdx]}
          </motion.div>

          {/* Progress diagnostics bar */}
          <div className="mt-5 h-1 w-64 overflow-hidden rounded-full bg-slate-800 sm:w-80">
            <motion.div
              className="h-full bg-gradient-to-r from-cyan-400 to-blue-500"
              initial={{ width: '5%' }}
              animate={{ width: `${Math.min(100, ((phaseIdx + 1) / BOOT_PHASES.length) * 100)}%` }}
              transition={{ duration: 0.45 }}
            />
          </div>

          <div className="mt-4 flex flex-wrap justify-center gap-3 font-mono text-[10px] uppercase tracking-wider text-slate-400">
            <span className={phaseIdx >= 1 ? 'text-emerald-300' : ''}>● Particle Lattice</span>
            <span className={phaseIdx >= 2 ? 'text-emerald-300' : ''}>● Hologram Core</span>
            <span className={phaseIdx >= 3 ? 'text-emerald-300' : ''}>● Digital Twin</span>
            <span className={phaseIdx >= 4 ? 'text-emerald-300' : ''}>● Anomaly Engine</span>
          </div>
        </div>
      )}
    </div>
  );
};
