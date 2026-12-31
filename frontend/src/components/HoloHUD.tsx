import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertOctagon, Box, Volume2, VolumeX, X } from 'lucide-react';
import type { InfraNode } from '../types';
import { useSystem } from '../contexts/SystemContext';

/**
 * Subtle Stark-inspired holographic HUD chrome:
 * - Animated corner reticle brackets
 * - Slow-rotating circular radar arc in bottom-right background
 * - Critical screen-edge pulse vignette driven by real node/simulation alerts
 */
export const HoloHUDFrame: React.FC<{
  alertLevel: 'NORMAL' | 'WARNING' | 'CRITICAL';
  reducedMotion: boolean;
}> = ({ alertLevel, reducedMotion }) => {
  const accent =
    alertLevel === 'CRITICAL'
      ? 'rgba(244,63,94,0.55)'
      : alertLevel === 'WARNING'
      ? 'rgba(245,158,11,0.42)'
      : 'rgba(34,211,238,0.28)';

  return (
    <div className="pointer-events-none fixed inset-0 z-[2] overflow-hidden" aria-hidden="true">
      {/* Critical / Warning screen-edge volumetric alert vignette */}
      {alertLevel !== 'NORMAL' && (
        <div
          className={`fixed inset-0 transition-opacity duration-500 ${
            alertLevel === 'CRITICAL' && !reducedMotion ? 'animate-pulse' : ''
          }`}
          style={{
            boxShadow:
              alertLevel === 'CRITICAL'
                ? 'inset 0 0 110px 8px rgba(244,63,94,0.24)'
                : 'inset 0 0 80px 4px rgba(245,158,11,0.12)',
          }}
        />
      )}

      {/* Corner aerospace HUD reticles */}
      <div className="fixed left-2 top-2 h-6 w-6 border-l-2 border-t-2" style={{ borderColor: accent }} />
      <div className="fixed right-2 top-2 h-6 w-6 border-r-2 border-t-2" style={{ borderColor: accent }} />
      <div className="fixed bottom-2 left-2 h-6 w-6 border-b-2 border-l-2" style={{ borderColor: accent }} />
      <div className="fixed bottom-2 right-2 h-6 w-6 border-b-2 border-r-2" style={{ borderColor: accent }} />

      {/* Ambient rotating circular holographic radar ring (ultra subtle) */}
      <svg
        viewBox="0 0 240 240"
        className={`fixed -bottom-24 -right-24 h-72 w-72 opacity-20 ${
          reducedMotion ? '' : 'animate-[spin_36s_linear_infinite]'
        }`}
      >
        <circle cx="120" cy="120" r="108" fill="none" stroke={accent} strokeWidth="1" strokeDasharray="8 10" />
        <circle cx="120" cy="120" r="82" fill="none" stroke={accent} strokeWidth="1.2" strokeDasharray="48 22" />
        <circle cx="120" cy="120" r="56" fill="none" stroke={accent} strokeWidth="0.7" />
        <path d="M120 12 L120 26 M120 214 L120 228 M12 120 L26 120 M214 120 L228 120" stroke={accent} strokeWidth="1.5" />
      </svg>
    </div>
  );
};

/**
 * Animated real-time threat alert banner tied exclusively to REAL critical nodes
 * from live backend telemetry or active cascading failure simulation states.
 */
export const RealTimeThreatBanner: React.FC<{
  criticalNodes: InfraNode[];
  onDismiss: () => void;
}> = ({ criticalNodes, onDismiss }) => {
  const { setActivePage, setSelectedNodeId, soundConfig, setSoundConfig } = useSystem();
  const visible = criticalNodes.length > 0;
  const primary = criticalNodes[0];

  return (
    <AnimatePresence>
      {visible && primary && (
        <motion.div
          initial={{ y: -28, opacity: 0, scale: 0.98 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: -24, opacity: 0, scale: 0.98 }}
          transition={{ duration: 0.28, ease: 'easeOut' }}
          className="relative z-20 mx-4 mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-400/55 bg-gradient-to-r from-rose-950/90 via-[#1a0714]/90 to-rose-950/80 px-4 py-2.5 shadow-glow-red backdrop-blur-xl md:mx-6"
        >
          <div className="flex items-center gap-3">
            <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-rose-400/60 bg-rose-500/20 text-rose-300">
              <AlertOctagon className="h-5 w-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-rose-300">
                <span className="h-1.5 w-1.5 rounded-full bg-rose-400 animate-ping" />
                Critical Alert · {criticalNodes.length} Asset{criticalNodes.length > 1 ? 's' : ''} Affected
              </div>
              <div className="text-xs font-semibold text-white">
                {primary.code} · {primary.name}
                {criticalNodes.length > 1 && (
                  <span className="ml-1.5 font-normal text-rose-200/80">
                    +{criticalNodes.length - 1} more in critical state
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setSelectedNodeId(primary.id)}
              className="rounded-lg border border-rose-400/45 bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-rose-100 transition hover:bg-rose-500/35"
            >
              Inspect Node
            </button>
            <button
              onClick={() => setActivePage('twin')}
              className="flex items-center gap-1 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
            >
              <Box className="h-3 w-3" />
              3D Twin
            </button>
            <button
              onClick={() => setSoundConfig({ ...soundConfig, enabled: !soundConfig.enabled })}
              className="rounded-lg border border-slate-600/70 bg-slate-900/60 p-1.5 text-slate-300 hover:text-white"
              title={soundConfig.enabled ? 'Mute alert sounds' : 'Unmute alert sounds'}
            >
              {soundConfig.enabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            </button>
            <button
              onClick={onDismiss}
              className="rounded-lg p-1 text-rose-300/70 hover:bg-rose-500/20 hover:text-white"
              title="Dismiss banner"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
