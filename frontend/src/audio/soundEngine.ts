/**
 * AEGIS-X Original Cinematic AI Audio Synthesizer (Web Audio API)
 * Zero external copyrighted audio files — 100% procedural harmonic synthesis
 * inspired by futuristic holographic command centres.
 */

export type SoundEventKey =
  | 'activation'
  | 'init'
  | 'mic_on'
  | 'listening'
  | 'thinking'
  | 'scan'
  | 'ui_tick'
  | 'threat'
  | 'critical'
  | 'report_ready'
  | 'success'
  | 'error'
  | 'shutdown'
  | 'mech_boot'
  | 'servo_move'
  | 'crimson_pulse';

export interface SoundConfig {
  enabled: boolean;
  volume: number; // 0.0 to 1.0
  events: Record<SoundEventKey, boolean>;
}

export const DEFAULT_SOUND_CONFIG: SoundConfig = {
  enabled: true,
  volume: 0.45,
  events: {
    activation: true,
    init: true,
    mic_on: true,
    listening: true,
    thinking: true,
    scan: true,
    ui_tick: true,
    threat: true,
    critical: true,
    report_ready: true,
    success: true,
    error: true,
    shutdown: true,
    mech_boot: true,
    servo_move: true,
    crimson_pulse: true,
  },
};

export const SOUND_META: Record<SoundEventKey, { label: string; desc: string }> = {
  activation: { label: 'Holographic Activation', desc: 'Soft crystalline power-on shimmer' },
  init: { label: 'System Initialization', desc: 'Startup chord & warm sub-bass rise' },
  mic_on: { label: 'Microphone Activated', desc: 'Clean high-tech input chime' },
  listening: { label: 'Listening Confirmation', desc: 'Subtle resonant confirmation blip' },
  thinking: { label: 'Processing Ambience', desc: 'Quiet pulsing harmonic scan texture' },
  scan: { label: 'Radar Scan', desc: 'Subtle sweeping telemetry scan tone' },
  ui_tick: { label: 'Interface Interaction', desc: 'Whisper-soft holographic glass tap' },
  threat: { label: 'Threat Detected', desc: 'Sharp dual-ping intelligent sonar alert' },
  critical: { label: 'Critical Security Alert', desc: 'Serious cinematic two-pulse emergency warning' },
  report_ready: { label: 'Report Generated', desc: ' Crisp executive confirmation triad' },
  success: { label: 'Operation Completed', desc: 'Warm ascending holographic confirmation' },
  error: { label: 'System Error', desc: 'Distinctive muted descending fault tone' },
  shutdown: { label: 'AI Standby / Shutdown', desc: 'Descending harmonic power-down fade' },
  mech_boot: { label: 'Mechanical Ignition', desc: 'Heavy sub-bass reactor startup & servo lock' },
  servo_move: { label: 'Hydraulic Servo Motion', desc: 'Subtle brushed-metal joint actuation cue' },
  crimson_pulse: { label: 'Crimson Core Activation', desc: 'Ominous deep red-energy optical hum' },
};

const STORAGE_KEY = 'aegis_x_sound_config';

export function loadSoundConfig(): SoundConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SOUND_CONFIG;
    const parsed = JSON.parse(raw);
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : true,
      volume: typeof parsed.volume === 'number' ? Math.max(0, Math.min(1, parsed.volume)) : 0.45,
      events: { ...DEFAULT_SOUND_CONFIG.events, ...(parsed.events || {}) },
    };
  } catch {
    return DEFAULT_SOUND_CONFIG;
  }
}

export function saveSoundConfig(cfg: SoundConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage errors
  }
}

class AegisSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private config: SoundConfig = loadSoundConfig();
  private lastPlayed: Partial<Record<SoundEventKey, number>> = {};

  private cooldownMs: Record<SoundEventKey, number> = {
    activation: 1200,
    init: 3500,
    mic_on: 500,
    listening: 700,
    thinking: 1800,
    scan: 1800,
    ui_tick: 120,
    threat: 2800,
    critical: 5500,
    report_ready: 1200,
    success: 700,
    error: 900,
    shutdown: 1800,
    mech_boot: 2200,
    servo_move: 400,
    crimson_pulse: 1800,
  };

  public setConfig(cfg: SoundConfig): void {
    this.config = cfg;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(cfg.enabled ? cfg.volume : 0, this.ctx.currentTime, 0.04);
    }
  }

  public getConfig(): SoundConfig {
    return this.config;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.config.enabled ? this.config.volume : 0;

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 6;
      this.masterGain.connect(comp);
      comp.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  private tone(
    ctx: AudioContext,
    dest: AudioNode,
    opts: {
      type?: OscillatorType;
      freq: number;
      endFreq?: number;
      start: number;
      duration: number;
      gain: number;
      attack?: number;
      filterFreq?: number;
    }
  ) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(opts.freq, opts.start);
    if (opts.endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), opts.start + opts.duration);
    }

    const attack = opts.attack ?? 0.015;
    g.gain.setValueAtTime(0.0001, opts.start);
    g.gain.linearRampToValueAtTime(opts.gain, opts.start + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, opts.start + opts.duration);

    if (opts.filterFreq) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(opts.filterFreq, opts.start);
      osc.connect(filter);
      filter.connect(g);
    } else {
      osc.connect(g);
    }
    g.connect(dest);

    osc.start(opts.start);
    osc.stop(opts.start + opts.duration + 0.05);
  }

  public play(event: SoundEventKey, forcePreview = false): void {
    if (!forcePreview) {
      if (!this.config.enabled || !this.config.events[event]) return;
      const nowMs = Date.now();
      const prev = this.lastPlayed[event] || 0;
      if (nowMs - prev < this.cooldownMs[event]) return;
      this.lastPlayed[event] = nowMs;
    } else if (this.config.volume <= 0.01) {
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime + 0.01;
    const out = forcePreview ? ctx.destination : this.masterGain;
    const pGain = forcePreview ? Math.max(0.2, this.config.volume) : 1.0;

    switch (event) {
      case 'activation': {
        this.tone(ctx, out, { type: 'sine', freq: 220, endFreq: 880, start: now, duration: 0.42, gain: 0.09 * pGain, attack: 0.04 });
        this.tone(ctx, out, { type: 'sine', freq: 440, endFreq: 1320, start: now + 0.06, duration: 0.45, gain: 0.06 * pGain, attack: 0.05 });
        break;
      }

      case 'init': {
        this.tone(ctx, out, { type: 'triangle', freq: 58, endFreq: 130.8, start: now, duration: 0.78, gain: 0.24 * pGain, attack: 0.08, filterFreq: 420 });
        [261.63, 329.63, 392.0, 493.88, 587.33].forEach((f, idx) => {
          this.tone(ctx, out, {
            type: 'sine',
            freq: f,
            endFreq: f * 1.008,
            start: now + 0.08 + idx * 0.065,
            duration: 0.88,
            gain: 0.095 * pGain,
            attack: 0.04,
          });
        });
        this.tone(ctx, out, { type: 'sine', freq: 1046.5, endFreq: 1174.6, start: now + 0.42, duration: 0.68, gain: 0.055 * pGain, attack: 0.05 });
        break;
      }

      case 'mic_on': {
        this.tone(ctx, out, { type: 'sine', freq: 587.33, endFreq: 880, start: now, duration: 0.14, gain: 0.1 * pGain, attack: 0.008 });
        this.tone(ctx, out, { type: 'sine', freq: 1174.66, start: now + 0.06, duration: 0.12, gain: 0.065 * pGain, attack: 0.008 });
        break;
      }

      case 'listening': {
        this.tone(ctx, out, { type: 'sine', freq: 698.46, endFreq: 783.99, start: now, duration: 0.16, gain: 0.075 * pGain, attack: 0.015 });
        break;
      }

      case 'scan':
      case 'thinking': {
        this.tone(ctx, out, { type: 'sine', freq: 340, endFreq: 920, start: now, duration: 0.36, gain: 0.06 * pGain, attack: 0.06 });
        this.tone(ctx, out, { type: 'sine', freq: 1360, endFreq: 1620, start: now + 0.12, duration: 0.18, gain: 0.032 * pGain, attack: 0.02 });
        this.tone(ctx, out, { type: 'triangle', freq: 196, endFreq: 246.94, start: now, duration: 0.42, gain: 0.045 * pGain, attack: 0.08, filterFreq: 520 });
        break;
      }

      case 'ui_tick': {
        this.tone(ctx, out, { type: 'sine', freq: 1240, endFreq: 980, start: now, duration: 0.055, gain: 0.045 * pGain, attack: 0.004 });
        break;
      }

      case 'threat': {
        this.tone(ctx, out, { type: 'triangle', freq: 880, endFreq: 740, start: now, duration: 0.14, gain: 0.17 * pGain, attack: 0.008, filterFreq: 2400 });
        this.tone(ctx, out, { type: 'sine', freq: 1318.5, start: now, duration: 0.16, gain: 0.08 * pGain, attack: 0.008 });
        this.tone(ctx, out, { type: 'triangle', freq: 987.77, endFreq: 830.6, start: now + 0.16, duration: 0.22, gain: 0.19 * pGain, attack: 0.01, filterFreq: 2600 });
        break;
      }

      case 'critical': {
        [0, 0.34].forEach((offset) => {
          this.tone(ctx, out, { type: 'sawtooth', freq: 146.83, endFreq: 130.8, start: now + offset, duration: 0.28, gain: 0.17 * pGain, attack: 0.02, filterFreq: 560 });
          this.tone(ctx, out, { type: 'triangle', freq: 622.25, endFreq: 554.37, start: now + offset, duration: 0.26, gain: 0.15 * pGain, attack: 0.012, filterFreq: 1900 });
          this.tone(ctx, out, { type: 'sine', freq: 1174.66, endFreq: 987.77, start: now + offset + 0.02, duration: 0.22, gain: 0.07 * pGain, attack: 0.01 });
        });
        break;
      }

      case 'report_ready': {
        [440, 554.37, 659.25, 880, 1108.73].forEach((f, idx) => {
          this.tone(ctx, out, {
            type: 'sine',
            freq: f,
            start: now + idx * 0.05,
            duration: 0.36,
            gain: 0.075 * pGain,
            attack: 0.01,
          });
        });
        break;
      }

      case 'success': {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
          this.tone(ctx, out, {
            type: 'sine',
            freq: f,
            start: now + idx * 0.055,
            duration: 0.38,
            gain: (idx === 3 ? 0.1 : 0.085) * pGain,
            attack: 0.01,
          });
        });
        break;
      }

      case 'error': {
        this.tone(ctx, out, { type: 'sawtooth', freq: 293.66, endFreq: 220, start: now, duration: 0.16, gain: 0.11 * pGain, attack: 0.01, filterFreq: 920 });
        this.tone(ctx, out, { type: 'sawtooth', freq: 220, endFreq: 164.81, start: now + 0.14, duration: 0.24, gain: 0.12 * pGain, attack: 0.01, filterFreq: 780 });
        break;
      }

      case 'shutdown': {
        this.tone(ctx, out, { type: 'triangle', freq: 440, endFreq: 92, start: now, duration: 0.7, gain: 0.12 * pGain, attack: 0.03, filterFreq: 1100 });
        this.tone(ctx, out, { type: 'sine', freq: 880, endFreq: 220, start: now, duration: 0.55, gain: 0.07 * pGain, attack: 0.02 });
        break;
      }

      case 'mech_boot': {
        // Deep sub-bass reactor ignition + hydraulic lock metallic shimmer
        this.tone(ctx, out, { type: 'sawtooth', freq: 42, endFreq: 86, start: now, duration: 1.05, gain: 0.24 * pGain, attack: 0.12, filterFreq: 240 });
        this.tone(ctx, out, { type: 'triangle', freq: 110, endFreq: 68, start: now + 0.18, duration: 0.55, gain: 0.15 * pGain, attack: 0.04, filterFreq: 520 });
        this.tone(ctx, out, { type: 'square', freq: 290, endFreq: 165, start: now + 0.45, duration: 0.16, gain: 0.06 * pGain, attack: 0.01, filterFreq: 900 });
        this.tone(ctx, out, { type: 'sawtooth', freq: 92, endFreq: 142, start: now + 0.62, duration: 0.48, gain: 0.12 * pGain, attack: 0.05, filterFreq: 480 });
        break;
      }

      case 'servo_move': {
        // Subtle metallic joint actuation whisper
        this.tone(ctx, out, { type: 'sawtooth', freq: 185, endFreq: 270, start: now, duration: 0.11, gain: 0.045 * pGain, attack: 0.012, filterFreq: 680 });
        this.tone(ctx, out, { type: 'sine', freq: 520, endFreq: 410, start: now + 0.04, duration: 0.08, gain: 0.025 * pGain, attack: 0.008 });
        break;
      }

      case 'crimson_pulse': {
        // Deep red optical eye activation thrum
        this.tone(ctx, out, { type: 'sawtooth', freq: 65.41, endFreq: 58.27, start: now, duration: 0.85, gain: 0.18 * pGain, attack: 0.06, filterFreq: 310 });
        this.tone(ctx, out, { type: 'triangle', freq: 130.81, endFreq: 123.47, start: now + 0.05, duration: 0.72, gain: 0.12 * pGain, attack: 0.05, filterFreq: 620 });
        this.tone(ctx, out, { type: 'sine', freq: 523.25, endFreq: 440, start: now + 0.12, duration: 0.38, gain: 0.04 * pGain, attack: 0.03 });
        break;
      }
    }
  }
}

export const soundEngine = new AegisSoundEngine();
