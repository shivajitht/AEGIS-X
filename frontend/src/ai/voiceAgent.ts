/**
 * AEGIS-X Futuristic Female AI Voice Agent & Real Backend Intent Router
 * Calm, intelligent, expressive original AI personality using pluggable Web Speech API.
 * Zero copyrighted voice recordings and zero paid API keys.
 */
import { api } from '../services/api';
import type { InfraNode, PageKey, SimulationRun } from '../types';

export type VoiceEmotion = 'warm' | 'playful' | 'confident' | 'serious';

export interface VoiceConfig {
  pitch: number; // 0.70 to 1.45 (warm expressive female ~1.08)
  rate: number; // 0.75 to 1.30 (natural crisp pace ~0.98)
  volume: number; // 0.0 to 1.0
  wakeWordEnabled: boolean;
  wakePhrase: string;
  preferredVoiceName: string;
}

export const DEFAULT_VOICE_CONFIG: VoiceConfig = {
  pitch: 0.78,
  rate: 0.94,
  volume: 0.94,
  wakeWordEnabled: false,
  wakePhrase: 'hey aegis',
  preferredVoiceName: '',
};

const VOICE_STORAGE_KEY = 'aegis_x_voice_config_robot_v1';

export function loadVoiceConfig(): VoiceConfig {
  try {
    const raw = localStorage.getItem(VOICE_STORAGE_KEY);
    if (!raw) return DEFAULT_VOICE_CONFIG;
    const parsed = JSON.parse(raw);
    return {
      pitch: typeof parsed.pitch === 'number' ? Math.max(0.7, Math.min(1.5, parsed.pitch)) : DEFAULT_VOICE_CONFIG.pitch,
      rate: typeof parsed.rate === 'number' ? Math.max(0.75, Math.min(1.3, parsed.rate)) : DEFAULT_VOICE_CONFIG.rate,
      volume: typeof parsed.volume === 'number' ? Math.max(0, Math.min(1, parsed.volume)) : DEFAULT_VOICE_CONFIG.volume,
      wakeWordEnabled: !!parsed.wakeWordEnabled,
      wakePhrase:
        typeof parsed.wakePhrase === 'string' && parsed.wakePhrase.trim()
          ? parsed.wakePhrase.trim().toLowerCase()
          : 'hey aegis',
      preferredVoiceName: typeof parsed.preferredVoiceName === 'string' ? parsed.preferredVoiceName : '',
    };
  } catch {
    return DEFAULT_VOICE_CONFIG;
  }
}

export function saveVoiceConfig(cfg: VoiceConfig): void {
  try {
    localStorage.setItem(VOICE_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage errors
  }
}

export interface VoiceProvider {
  speak: (
    text: string,
    options: {
      emotion?: VoiceEmotion;
      config?: VoiceConfig;
      onStart?: () => void;
      onBoundary?: () => void;
      onEnd?: () => void;
    }
  ) => void;
  stop: () => void;
  isSupported: () => boolean;
}

export function getAvailableEnglishVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  return window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('en'));
}

function pickFuturisticAIVoice(preferredName?: string): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  if (preferredName) {
    const exact = voices.find((v) => v.name === preferredName);
    if (exact) return exact;
  }

  const preferred = [
    'Microsoft George Online',
    'Microsoft Ryan Online',
    'Google UK English Male',
    'Microsoft Mark',
    'Microsoft David',
    'Daniel',
    'Oliver',
    'Arthur',
    'Alex',
  ];

  for (const name of preferred) {
    const found = voices.find((v) => v.name.toLowerCase().includes(name.toLowerCase()));
    if (found) return found;
  }
  return (
    voices.find((v) => /male|george|ryan|david|mark|daniel|oliver/i.test(v.name)) ||
    voices.find((v) => v.lang.startsWith('en')) ||
    voices[0]
  );
}

export const browserVoiceProvider: VoiceProvider = {
  isSupported: () => typeof window !== 'undefined' && 'speechSynthesis' in window,
  speak: (text, options) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      options.onEnd?.();
      return;
    }
    window.speechSynthesis.cancel();
    const cfg = options.config || loadVoiceConfig();
    const emotion = options.emotion || 'confident';

    const pitchMod = emotion === 'serious' ? -0.06 : emotion === 'playful' ? 0.06 : emotion === 'warm' ? 0.03 : 0;
    const rateMod = emotion === 'serious' ? -0.04 : emotion === 'playful' ? 0.04 : 0;

    const utterance = new SpeechSynthesisUtterance(text);
    const voice = pickFuturisticAIVoice(cfg.preferredVoiceName);
    if (voice) utterance.voice = voice;

    utterance.pitch = Math.max(0.6, Math.min(1.5, cfg.pitch + pitchMod));
    utterance.rate = Math.max(0.7, Math.min(1.35, cfg.rate + rateMod));
    utterance.volume = Math.max(0, Math.min(1, cfg.volume));

    utterance.onstart = () => options.onStart?.();
    utterance.onboundary = () => options.onBoundary?.();
    utterance.onend = () => options.onEnd?.();
    utterance.onerror = () => options.onEnd?.();

    window.speechSynthesis.speak(utterance);
  },
  stop: () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  },
};

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
}

export function createSpeechRecognizer(
  onTranscript: (text: string) => void,
  onError: (msg: string) => void,
  onEnd: () => void,
  continuous = false
) {
  const Rec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  if (!Rec) return null;
  const rec = new Rec();
  rec.lang = 'en-US';
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  rec.continuous = continuous;

  rec.onresult = (event: any) => {
    const idx = event.results.length - 1;
    const transcript = event.results?.[idx]?.[0]?.transcript || '';
    if (transcript.trim()) onTranscript(transcript.trim());
  };
  rec.onerror = (event: any) => {
    if (event.error === 'no-speech' || event.error === 'aborted') return;
    onError(event.error === 'not-allowed' ? 'Microphone access was denied.' : `Speech error: ${event.error}`);
  };
  rec.onend = () => onEnd();
  return rec;
}

export function isSummonPhrase(text: string, customWakePhrase = 'hey aegis'): boolean {
  const q = text.trim().toLowerCase();
  const escaped = customWakePhrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(${escaped}|hey aegis|wake up|summon aegis|aegis online|hello aegis|summon doom)`).test(q);
}

export function isDismissPhrase(text: string): boolean {
  const q = text.trim().toLowerCase();
  return /\b(goodbye|good bye|disappear|sleep|dismiss|stand down|see you|farewell|hide|shutdown)\b/.test(q);
}

export interface CommandExecutionContext {
  nodes: InfraNode[];
  navigate: (page: PageKey) => void;
  setActiveSimulation: (sim: SimulationRun | null) => void;
  setSimStepIndex: (idx: number) => void;
  selectNode: (id: number | null) => void;
  refreshGraph: () => Promise<void>;
  playSound: (key: 'scan' | 'threat' | 'critical' | 'report_ready' | 'success' | 'error' | 'servo_move' | 'crimson_pulse' | 'activation') => void;
}

export interface CommandResult {
  reply: string;
  emotion: VoiceEmotion;
  alert?: boolean;
  dismiss?: boolean;
  actionTaken?: string;
}

/**
 * Calm, intelligent holographic AI intent router backed by REAL AEGIS-X FastAPI endpoints.
 */
export async function executeAegisCommand(
  rawInput: string,
  ctx: CommandExecutionContext
): Promise<CommandResult> {
  const q = rawInput.trim().toLowerCase();

  if (isDismissPhrase(q)) {
    return {
      reply: 'Entering standby mode. Call whenever you need me.',
      emotion: 'warm',
      dismiss: true,
      actionTaken: 'Entering Standby',
    };
  }

  if (/^(hi|hello|hey|good morning|good afternoon|good evening|wake up|summon|aegis)/.test(q) && q.length < 40) {
    const crit = ctx.nodes.filter((n) => n.status === 'CRITICAL').length;
    const warn = ctx.nodes.filter((n) => n.status === 'WARNING').length;
    return {
      reply:
        crit > 0
          ? `Hello. I should flag ${crit} critical asset${crit === 1 ? '' : 's'} needing immediate attention. Would you like me to open the anomaly report?`
          : `Hello! All ${ctx.nodes.length || 22} simulated infrastructure assets are online, with ${warn} warning flag${warn === 1 ? '' : 's'} under active watch.`,
      emotion: crit > 0 ? 'serious' : 'warm',
      alert: crit > 0,
      actionTaken: 'AEGIS Online',
    };
  }

  if (/(open|show|go to).*(digital twin|city|3d|hologram)/.test(q)) {
    ctx.navigate('twin');
    return { reply: 'Opening the holographic Digital Twin view now.', emotion: 'confident', actionTaken: 'Opened Digital Twin' };
  }
  if (/(open|show|go to).*(monitor|sensor|telemetry)/.test(q)) {
    ctx.navigate('monitoring');
    return { reply: 'Displaying simulated telemetry across all five sectors.', emotion: 'confident', actionTaken: 'Opened Monitoring' };
  }
  if (/(open|show|go to).*(predict|forecast)/.test(q)) {
    ctx.navigate('predictions');
    return { reply: 'Opening multi-horizon failure predictions.', emotion: 'confident', actionTaken: 'Opened Predictive Intel' };
  }
  if (/(open|show|go to).*(incident)/.test(q) && !/generate|create|report/.test(q)) {
    ctx.navigate('incidents');
    return { reply: 'Opening the incident management ledger.', emotion: 'confident', actionTaken: 'Opened Incidents' };
  }

  if (/(generate|create|export|build|make).*(report|pdf|brief)/.test(q)) {
    ctx.playSound('scan');
    const report = await api.generateReport({
      title: 'AEGIS-X Executive Intelligence Brief',
      report_type: 'executive_summary',
    });
    ctx.playSound('report_ready');
    ctx.navigate('reports');
    return {
      reply: `Your executive report ${report.report_code} has been generated from live database records and is ready to download.`,
      emotion: 'confident',
      actionTaken: `Generated ${report.report_code}`,
    };
  }

  if (/(run|start|execute|trigger).*(sim|cascade|outage|failure)/.test(q)) {
    ctx.playSound('scan');
    const codeMatch = q.match(/(pwr|wtr|hlt|trn|emg)[-\s]?0?([1-5])/i);
    const matchedNode = codeMatch
      ? ctx.nodes.find((n) => n.code.toLowerCase() === `${codeMatch[1]}-0${codeMatch[2]}`.toLowerCase())
      : ctx.nodes.find((n) => n.code === 'PWR-02') || ctx.nodes[0];
    if (!matchedNode) throw new Error('No infrastructure nodes available to simulate.');
    const sim = await api.runSimulation({
      name: `Aegis Cascade: ${matchedNode.code}`,
      initial_node_id: matchedNode.id,
      severity: 0.85,
      recovery_enabled: true,
      max_steps: 8,
    });
    ctx.setActiveSimulation(sim);
    ctx.setSimStepIndex(0);
    ctx.navigate('simulation');
    ctx.playSound(sim.critical_affected > 0 ? 'critical' : 'threat');
    return {
      reply: `Cascade simulation complete for ${matchedNode.name}. ${sim.total_affected} nodes were affected, ${sim.critical_affected} reached critical severity, and peak risk hit ${sim.peak_risk_score} out of 100.`,
      emotion: sim.critical_affected > 0 ? 'serious' : 'confident',
      alert: sim.critical_affected > 0,
      actionTaken: `Simulated ${matchedNode.code}`,
    };
  }

  if (/(threat|anomal|suspicious|alert|detect|explain)/.test(q)) {
    ctx.playSound('scan');
    if (/scan|detect|run|check|any|analyse|analyze/.test(q)) {
      await api.runAnomalyDetection(0.1, 2.2);
    }
    const res = await api.getAnomalies('ALL', 'DETECTED');
    const items = res.items;
    ctx.navigate('anomalies');
    if (!items.length) {
      return {
        reply: 'Good news — all monitored systems look nominal, with zero active anomalies detected.',
        emotion: 'warm',
        actionTaken: '0 active anomalies',
      };
    }
    const top = items[0];
    const hasCrit = items.some((i) => i.severity === 'CRITICAL');
    ctx.selectNode(top.node_id);
    ctx.playSound(hasCrit ? 'critical' : 'threat');
    return {
      reply: `Analysis complete. I detected ${items.length} anomal${items.length === 1 ? 'y' : 'ies'}. Highest priority: ${top.node_name} (${top.node_code}), ${top.severity} severity — observed ${top.observed_value} percent versus ${top.expected_value} percent baseline. Note: these readings are simulated.`,
      emotion: hasCrit ? 'serious' : 'confident',
      alert: hasCrit,
      actionTaken: `${items.length} anomalies`,
    };
  }

  if (/(vulnerab|weak|spof|single point|critical node)/.test(q)) {
    ctx.playSound('scan');
    const v = await api.getVulnerability();
    ctx.navigate('vulnerability');
    const top = v.single_points_of_failure[0] || v.nodes[0];
    return {
      reply: `Vulnerability analysis complete. Overall network index is ${v.overall_vulnerability_index} out of 100 across ${v.spof_count} single points of failure. Highest risk node: ${top.name} at score ${top.vulnerability_score}.`,
      emotion: 'serious',
      actionTaken: `${v.spof_count} SPOFs`,
    };
  }

  if (/(optim|resource|allocat|shortage|balance)/.test(q)) {
    ctx.playSound('scan');
    const opt = await api.runOptimization({
      demand_surge_pct: 20,
      reserve_floor_pct: 12,
      priority_sectors: ['healthcare', 'emergency', 'water', 'power', 'transport'],
    });
    ctx.navigate('optimization');
    return {
      reply: `Resource optimization finished using ${opt.solver}. Projected shortage dropped from ${opt.total_baseline_shortage} to ${opt.total_optimized_shortage} units — a ${opt.shortage_reduction_pct} percent improvement.`,
      emotion: 'warm',
      actionTaken: `Shortage -${opt.shortage_reduction_pct}%`,
    };
  }

  if (/(analy|status|overview|health|summary|how are)/.test(q)) {
    ctx.playSound('scan');
    await ctx.refreshGraph();
    const ov = await api.getOverview();
    const topRisk = ov.top_predictions[0];
    const hasCrit = ov.kpis.status_counts.CRITICAL > 0;
    return {
      reply: `Infrastructure overview complete. Average health is ${ov.kpis.avg_health} percent across ${ov.kpis.total_nodes} assets, with ${ov.kpis.active_anomalies} anomalies and ${ov.kpis.open_incidents} open incidents. ${topRisk ? `Highest 24-hour risk: ${topRisk.node_name} at score ${Math.round(topRisk.risk_score)}.` : ''}`,
      emotion: hasCrit ? 'serious' : 'confident',
      alert: hasCrit,
      actionTaken: `Health ${ov.kpis.avg_health}%`,
    };
  }

  return {
    reply:
      'I can help right away! Try asking me to "Analyse the infrastructure", "Any threats detected?", "Run a simulation", "Check vulnerabilities", "Optimize resources", or "Generate an incident report".',
    emotion: 'playful',
    actionTaken: 'Awaiting command',
  };
}
