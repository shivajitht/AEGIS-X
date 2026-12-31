import React from 'react';
import { Play, Save, ShieldCheck, Sparkles, Volume2, VolumeX, Mic } from 'lucide-react';
import { useSystem } from '../contexts/SystemContext';
import { useAuth } from '../contexts/AuthContext';
import { useAI } from '../contexts/AIContext';
import { api } from '../services/api';
import { GlassCard, SectionHeader } from '../components/UI';
import { SOUND_META, soundEngine, type SoundEventKey } from '../audio/soundEngine';
import { browserVoiceProvider, getAvailableEnglishVoices } from '../ai/voiceAgent';
import type { QualityTier } from '../particles/ParticleField';

export const SettingsPage: React.FC = () => {
  const {
    particleQuality,
    setParticleQuality,
    recommendedQuality,
    reducedMotion,
    setReducedMotion,
    feedRunning,
    setFeedRunning,
    soundConfig,
    setSoundConfig,
    pushToast,
  } = useSystem();
  const { user } = useAuth();
  const { voiceConfig, setVoiceConfig, summonCompanion } = useAI();
  const voices = getAvailableEnglishVoices();

  const handleSave = async () => {
    try {
      await api.updateSettings('ui', {
        particle_quality: particleQuality,
        reduced_motion: reducedMotion,
      });
      await api.updateSettings('simulation', {
        feed_enabled: feedRunning,
      });
      pushToast('success', 'Graphics, audio, and simulation preferences saved.');
    } catch (err: any) {
      pushToast('error', err.message);
    }
  };

  const qualityInfo: Record<QualityTier, string> = {
    low: '75 net + 240 depth · Best for battery / low-end GPUs',
    medium: '135 net + 650 depth + energy waves',
    high: '210 net + 1,350 depth + glow blooms',
    ultra: '290 net + 2,400 depth + full retina glow',
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Platform Settings"
        badge={`Recommended: ${recommendedQuality.toUpperCase()}`}
        subtitle="Configure Ultra 3D graphics quality, intelligent AI warning sound studio, accessibility, and telemetry feed."
        actions={
          <>
            <button
              onClick={() => {
                sessionStorage.removeItem('aegis_boot_done');
                window.location.reload();
              }}
              className="flex items-center gap-1.5 rounded-lg border border-cyan-400/35 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20"
            >
              Replay Intro
            </button>
            <button
              onClick={handleSave}
              className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-glow"
            >
              <Save className="h-3.5 w-3.5" />
              Save Preferences
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* Graphics & Accessibility */}
        <GlassCard className="space-y-4">
          <div className="flex items-center gap-2 font-display text-sm font-semibold text-white">
            <Sparkles className="h-4 w-4 text-cyan-400" />
            Graphics Engine & Performance
          </div>
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="text-slate-400">Particle & Hologram Quality Tier</span>
              <span className="font-mono text-[10px] text-cyan-300">Auto-detected: {recommendedQuality.toUpperCase()}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(['low', 'medium', 'high', 'ultra'] as QualityTier[]).map((q) => (
                <button
                  key={q}
                  onClick={() => {
                    setParticleQuality(q);
                    soundEngine.play('scan');
                  }}
                  className={`rounded-lg border px-3 py-2 text-xs font-bold uppercase tracking-wider transition ${
                    particleQuality === q
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100 shadow-glow'
                      : 'border-slate-700 bg-slate-950/60 text-slate-400 hover:border-cyan-500/40'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
            <div className="mt-2 text-[11px] text-slate-400">{qualityInfo[particleQuality]}</div>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-800 bg-slate-950/50 px-3 py-2.5 text-xs text-slate-200">
            <div>
              <div className="font-semibold">Reduced Motion Mode</div>
              <div className="text-[11px] text-slate-400">Minimizes continuous particle waves, radar sweeps & 3D motion</div>
            </div>
            <input
              type="checkbox"
              checked={reducedMotion}
              onChange={(e) => setReducedMotion(e.target.checked)}
              className="h-4 w-4 accent-cyan-400"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-800 bg-slate-950/50 px-3 py-2.5 text-xs text-slate-200">
            <div>
              <div className="font-semibold">Auto Synthetic Telemetry Feed</div>
              <div className="text-[11px] text-slate-400">Generates periodic simulated readings every 18s</div>
            </div>
            <input
              type="checkbox"
              checked={feedRunning}
              onChange={(e) => setFeedRunning(e.target.checked)}
              className="h-4 w-4 accent-emerald-400"
            />
          </label>

          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-xs space-y-1.5">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-emerald-300">
              <ShieldCheck className="h-4 w-4" />
              Active Operator Session
            </div>
            <div className="flex justify-between"><span className="text-slate-400">User</span><span className="text-white">{user?.full_name}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Email</span><span className="font-mono text-cyan-300">{user?.email}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Role (RBAC)</span><span className="font-mono uppercase text-emerald-300">{user?.role}</span></div>
          </div>
        </GlassCard>

        {/* Intelligent AI Warning Sound System Studio */}
        <GlassCard className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-display text-sm font-semibold text-white">
              {soundConfig.enabled ? (
                <Volume2 className="h-4 w-4 text-cyan-400" />
              ) : (
                <VolumeX className="h-4 w-4 text-slate-500" />
              )}
              Intelligent AI Sound System
            </div>
            <button
              onClick={() => setSoundConfig({ ...soundConfig, enabled: !soundConfig.enabled })}
              className={`rounded-full border px-3 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider transition ${
                soundConfig.enabled
                  ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-700 bg-slate-900 text-slate-400'
              }`}
            >
              {soundConfig.enabled ? 'Audio ON' : 'Audio OFF'}
            </button>
          </div>

          <div>
            <div className="flex justify-between text-xs text-slate-300">
              <span>Master Volume</span>
              <span className="font-mono text-cyan-300">{Math.round(soundConfig.volume * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={soundConfig.volume}
              onChange={(e) => setSoundConfig({ ...soundConfig, volume: parseFloat(e.target.value) })}
              className="mt-2 w-full accent-cyan-400"
            />
          </div>

          <div className="space-y-2">
            {(Object.keys(SOUND_META) as SoundEventKey[]).map((key) => {
              const meta = SOUND_META[key];
              const active = soundConfig.events[key];
              return (
                <div
                  key={key}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-800/90 bg-slate-950/60 px-3 py-2"
                >
                  <label className="flex flex-1 cursor-pointer items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={(e) =>
                        setSoundConfig({
                          ...soundConfig,
                          events: { ...soundConfig.events, [key]: e.target.checked },
                        })
                      }
                      className="h-3.5 w-3.5 accent-cyan-400"
                    />
                    <div>
                      <div className="text-xs font-semibold text-slate-100">{meta.label}</div>
                      <div className="text-[10px] text-slate-400">{meta.desc}</div>
                    </div>
                  </label>
                  <button
                    onClick={() => soundEngine.play(key, true)}
                    className="flex shrink-0 items-center gap-1 rounded-md border border-cyan-400/35 bg-cyan-500/10 px-2.5 py-1 text-[10px] font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
                    title={`Preview ${meta.label}`}
                  >
                    <Play className="h-3 w-3" />
                    Preview
                  </button>
                </div>
              );
            })}
          </div>
          <div className="text-[10px] text-slate-500">
            100% original procedural Web Audio synthesis (zero copyrighted audio files) with built-in anti-fatigue cooldowns.
          </div>
        </GlassCard>

        {/* Companion Voice Personality & Wake-Word Settings */}
        <GlassCard className="space-y-4 xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-display text-sm font-semibold text-white">
              <Mic className="h-4 w-4 text-cyan-300" />
              AEGIS-X — Futuristic AI Voice &amp; Wake-Word Studio
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  browserVoiceProvider.speak(
                    'AEGIS-X online. All primary holographic and monitoring systems are operational.',
                    { emotion: 'confident', config: voiceConfig }
                  )
                }
                className="flex items-center gap-1 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-3 py-1 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/25"
              >
                <Play className="h-3 w-3" />
                Test Voice
              </button>
              <button
                onClick={() => summonCompanion(true)}
                className="rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-3 py-1 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/25"
              >
                Summon Now
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <div className="flex justify-between text-xs text-slate-300">
                <span>Voice Pitch</span>
                <span className="font-mono text-fuchsia-300">{voiceConfig.pitch.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min="0.7"
                max="1.5"
                step="0.02"
                value={voiceConfig.pitch}
                onChange={(e) => setVoiceConfig({ ...voiceConfig, pitch: parseFloat(e.target.value) })}
                className="mt-2 w-full accent-fuchsia-400"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs text-slate-300">
                <span>Speaking Speed</span>
                <span className="font-mono text-cyan-300">{voiceConfig.rate.toFixed(2)}×</span>
              </div>
              <input
                type="range"
                min="0.75"
                max="1.3"
                step="0.02"
                value={voiceConfig.rate}
                onChange={(e) => setVoiceConfig({ ...voiceConfig, rate: parseFloat(e.target.value) })}
                className="mt-2 w-full accent-cyan-400"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs text-slate-300">
                <span>Voice Volume</span>
                <span className="font-mono text-emerald-300">{Math.round(voiceConfig.volume * 100)}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={voiceConfig.volume}
                onChange={(e) => setVoiceConfig({ ...voiceConfig, volume: parseFloat(e.target.value) })}
                className="mt-2 w-full accent-emerald-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Preferred Browser Voice</label>
              <select
                value={voiceConfig.preferredVoiceName}
                onChange={(e) => setVoiceConfig({ ...voiceConfig, preferredVoiceName: e.target.value })}
                className="w-full rounded-lg border border-cyan-500/25 bg-slate-950/75 px-3 py-2 text-xs text-white"
              >
                <option value="">Auto (Deep AI Voice)</option>
                {voices.map((v) => (
                  <option key={v.name} value={v.name}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Custom Wake Phrase</label>
              <input
                value={voiceConfig.wakePhrase}
                onChange={(e) => setVoiceConfig({ ...voiceConfig, wakePhrase: e.target.value.toLowerCase() })}
                className="w-full rounded-lg border border-cyan-500/25 bg-slate-950/75 px-3 py-2 text-xs text-white"
              />
            </div>
            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-800 bg-slate-950/50 px-3 py-2 text-xs text-slate-200">
              <div>
                <div className="font-semibold">Hands-Free Wake Word</div>
                <div className="text-[10px] text-slate-400">Say &quot;{voiceConfig.wakePhrase}&quot; or &quot;Goodbye&quot;</div>
              </div>
              <input
                type="checkbox"
                checked={voiceConfig.wakeWordEnabled}
                onChange={(e) => setVoiceConfig({ ...voiceConfig, wakeWordEnabled: e.target.checked })}
                className="h-4 w-4 accent-fuchsia-400"
              />
            </label>
          </div>
        </GlassCard>
      </div>
    </div>
  );
};
