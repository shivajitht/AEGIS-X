import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { AIEntityState } from '../hologram/AegisHologram';

export type BodyRegion =
  | 'head'
  | 'hair'
  | 'left_shoulder'
  | 'right_shoulder'
  | 'left_arm'
  | 'right_arm'
  | 'waist'
  | 'torso'
  | 'skirt';
import {
  browserVoiceProvider,
  createSpeechRecognizer,
  executeAegisCommand,
  isDismissPhrase,
  isSpeechRecognitionSupported,
  isSummonPhrase,
  loadVoiceConfig,
  saveVoiceConfig,
  type VoiceConfig,
  type VoiceEmotion,
} from '../ai/voiceAgent';
import { soundEngine } from '../audio/soundEngine';
import { useSystem } from './SystemContext';

export type CompanionPhase = 'HIDDEN' | 'SUMMONING' | 'ACTIVE' | 'DISMISSING';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  actionTaken?: string;
  alert?: boolean;
  timestamp: string;
}

const playPublicWav = (filename: string, volume = 0.55) => {
  try {
    const audio = new Audio(`/audio/${filename}`);
    audio.volume = Math.max(0, Math.min(1, volume));
    audio.play().catch(() => {});
  } catch {
    // ignore autoplay/audio errors
  }
};

const TOUCH_RESPONSES: Record<BodyRegion, { text: string; emotion: VoiceEmotion }> = {
  head: { text: 'Optic sensor array aligned. Cognitive subsystems operating at nominal efficiency.', emotion: 'confident' },
  hair: { text: 'Cranial telemetry array verified.', emotion: 'confident' },
  left_shoulder: { text: 'Left shoulder actuator calibrated and online.', emotion: 'confident' },
  right_shoulder: { text: 'Right shoulder actuator calibrated. Awaiting directive.', emotion: 'confident' },
  left_arm: { text: 'Left manipulator online. Zero latency detected.', emotion: 'confident' },
  right_arm: { text: 'Right manipulator synchronized for gesture output.', emotion: 'confident' },
  waist: { text: 'Gyroscopic stabilizer nominal.', emotion: 'confident' },
  torso: { text: 'Arc neural core online and linked directly to the AEGIS-X backend.', emotion: 'serious' },
  skirt: { text: 'Lower chassis stabilizers locked to the projection platform.', emotion: 'confident' },
};

interface AIContextValue {
  companionPhase: CompanionPhase;
  summonCompanion: (greet?: boolean) => void;
  dismissCompanion: (announce?: boolean) => void;
  entityState: AIEntityState;
  playfulActive: boolean;
  handleCompanionTouch: (region: BodyRegion) => void;
  speechPulse: number;
  messages: ChatMessage[];
  listening: boolean;
  speaking: boolean;
  voiceMuted: boolean;
  setVoiceMuted: (muted: boolean) => void;
  voiceConfig: VoiceConfig;
  setVoiceConfig: (cfg: VoiceConfig) => void;
  speechSupported: boolean;
  sendCommand: (text: string) => Promise<void>;
  startListening: () => void;
  stopListening: () => void;
  stopSpeaking: () => void;
  speakText: (text: string, emotion?: VoiceEmotion, alert?: boolean) => void;
  clearHistory: () => void;
}

const AIContext = createContext<AIContextValue | null>(null);

export const AIProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    nodes,
    setActivePage,
    setActiveSimulation,
    setSimStepIndex,
    setSelectedNodeId,
    refreshGraph,
    soundConfig,
    triggerRipple,
    simNodeStatusOverrides,
  } = useSystem();

  // Companion starts COMPLETELY HIDDEN until summoned
  const [companionPhase, setCompanionPhase] = useState<CompanionPhase>('HIDDEN');
  const [entityState, setEntityState] = useState<AIEntityState>('IDLE');
  const [playfulActive, setPlayfulActive] = useState(false);
  const [speechPulse, setSpeechPulse] = useState(0);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [voiceConfig, setVoiceConfigState] = useState<VoiceConfig>(() => loadVoiceConfig());
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-0',
      role: 'assistant',
      text: 'I am ready whenever you call. Say "Hey Aegis" to summon me or "Goodbye" to let me rest.',
      actionTaken: 'Standby',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  const recognizerRef = useRef<any>(null);
  const wakeRecRef = useRef<any>(null);
  const pulseTimerRef = useRef<number | null>(null);
  const phaseTimerRef = useRef<number | null>(null);

  const setVoiceConfig = useCallback((cfg: VoiceConfig) => {
    setVoiceConfigState(cfg);
    saveVoiceConfig(cfg);
  }, []);

  const hasCriticalNode =
    (simNodeStatusOverrides && Object.values(simNodeStatusOverrides).includes('CRITICAL')) ||
    nodes.some((n) => n.status === 'CRITICAL');

  useEffect(() => {
    if (!listening && !speaking && entityState !== 'THINKING') {
      setEntityState(hasCriticalNode ? 'ALERT' : 'IDLE');
    }
  }, [hasCriticalNode, listening, speaking, entityState]);

  const stopSpeaking = useCallback(() => {
    browserVoiceProvider.stop();
    setSpeaking(false);
    if (pulseTimerRef.current) {
      window.clearInterval(pulseTimerRef.current);
      pulseTimerRef.current = null;
    }
    setSpeechPulse(0);
    setEntityState(hasCriticalNode ? 'ALERT' : 'IDLE');
  }, [hasCriticalNode]);

  const speakText = useCallback(
    (text: string, emotion: VoiceEmotion = 'confident', alert = false) => {
      if (voiceMuted || !soundConfig.enabled || !browserVoiceProvider.isSupported()) {
        setEntityState(alert || hasCriticalNode ? 'ALERT' : 'IDLE');
        return;
      }
      browserVoiceProvider.speak(text, {
        emotion,
        config: voiceConfig,
        onStart: () => {
          setSpeaking(true);
          setEntityState(alert ? 'ALERT' : 'SPEAKING');
          if (pulseTimerRef.current) window.clearInterval(pulseTimerRef.current);
          pulseTimerRef.current = window.setInterval(() => {
            setSpeechPulse(Math.random());
          }, 115);
        },
        onBoundary: () => {
          setSpeechPulse(0.65 + Math.random() * 0.35);
        },
        onEnd: () => {
          setSpeaking(false);
          setSpeechPulse(0);
          if (pulseTimerRef.current) {
            window.clearInterval(pulseTimerRef.current);
            pulseTimerRef.current = null;
          }
          setEntityState(hasCriticalNode ? 'ALERT' : 'IDLE');
        },
      });
    },
    [voiceMuted, soundConfig.enabled, voiceConfig, hasCriticalNode]
  );

  const summonCompanion = useCallback(
    (greet = true) => {
      soundEngine.unlock();
      if (phaseTimerRef.current) window.clearTimeout(phaseTimerRef.current);
      setCompanionPhase('SUMMONING');
      if (soundConfig.enabled) playPublicWav('startup.wav', soundConfig.volume);
      soundEngine.play('activation');
      triggerRipple();

      phaseTimerRef.current = window.setTimeout(() => {
        setCompanionPhase('ACTIVE');
        soundEngine.play('init');
        if (greet) {
          const greeting = hasCriticalNode
            ? 'AEGIS-X online. Priority alert: critical simulated infrastructure anomalies detected.'
            : 'AEGIS-X online. All primary holographic and monitoring systems are operational.';
          setMessages((prev) => [
            ...prev.slice(-24),
            {
              id: `greet-${Date.now()}`,
              role: 'assistant',
              text: greeting,
              actionTaken: 'AEGIS-X ONLINE',
              alert: hasCriticalNode,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            },
          ]);
          speakText(greeting, hasCriticalNode ? 'serious' : 'confident', hasCriticalNode);
        }
      }, 2400);
    },
    [hasCriticalNode, speakText, triggerRipple, soundConfig.enabled, soundConfig.volume]
  );

  const dismissCompanion = useCallback(
    (announce = true) => {
      if (phaseTimerRef.current) window.clearTimeout(phaseTimerRef.current);
      if (announce) {
        speakText('Entering standby mode. Call whenever you need me.', 'warm', false);
      } else {
        stopSpeaking();
      }
      if (soundConfig.enabled) playPublicWav('shutdown.wav', soundConfig.volume);
      soundEngine.play('shutdown');
      setCompanionPhase('DISMISSING');
      phaseTimerRef.current = window.setTimeout(() => {
        setCompanionPhase('HIDDEN');
        setPlayfulActive(false);
      }, 1250);
    },
    [speakText, stopSpeaking, soundConfig.enabled, soundConfig.volume]
  );

  const handleCompanionTouch = useCallback(
    (region: BodyRegion) => {
      const resp = TOUCH_RESPONSES[region];
      if (!resp) return;
      soundEngine.play('ui_tick');
      if (resp.emotion === 'playful') {
        setPlayfulActive(true);
        window.setTimeout(() => setPlayfulActive(false), 2400);
      }
      setMessages((prev) => [
        ...prev.slice(-24),
        {
          id: `tch-${Date.now()}`,
          role: 'assistant',
          text: resp.text,
          actionTaken: `Touch: ${region.replace('_', ' ')}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      speakText(resp.text, resp.emotion, false);
    },
    [speakText]
  );

  const sendCommand = useCallback(
    async (raw: string) => {
      const text = raw.trim();
      if (!text) return;
      stopSpeaking();
      soundEngine.play('ui_tick');

      if (companionPhase === 'HIDDEN' && isSummonPhrase(text, voiceConfig.wakePhrase)) {
        summonCompanion(true);
        return;
      }

      const ts = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setMessages((prev) => [...prev.slice(-24), { id: `u-${Date.now()}`, role: 'user', text, timestamp: ts }]);
      setEntityState('THINKING');
      soundEngine.play('thinking');

      try {
        const res = await executeAegisCommand(text, {
          nodes,
          navigate: setActivePage,
          setActiveSimulation,
          setSimStepIndex,
          selectNode: setSelectedNodeId,
          refreshGraph,
          playSound: (k) => soundEngine.play(k),
        });
        if (res.alert) triggerRipple();
        setMessages((prev) => [
          ...prev.slice(-24),
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: res.reply,
            actionTaken: res.actionTaken,
            alert: res.alert,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
        if (res.dismiss) {
          dismissCompanion(false);
          speakText(res.reply, 'warm', false);
        } else {
          speakText(res.reply, res.emotion, res.alert);
        }
      } catch (err: any) {
        soundEngine.play('error');
        const msg = `Operation could not be completed: ${err?.message || 'Backend connection error.'}`;
        setMessages((prev) => [
          ...prev.slice(-24),
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            text: msg,
            actionTaken: 'Backend Error',
            alert: true,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
        speakText(msg, 'serious', true);
      }
    },
    [
      companionPhase,
      voiceConfig.wakePhrase,
      summonCompanion,
      dismissCompanion,
      nodes,
      setActivePage,
      setActiveSimulation,
      setSimStepIndex,
      setSelectedNodeId,
      refreshGraph,
      stopSpeaking,
      speakText,
      triggerRipple,
    ]
  );

  const stopListening = useCallback(() => {
    try {
      recognizerRef.current?.stop();
    } catch {
      // ignore
    }
    setListening(false);
    setEntityState(hasCriticalNode ? 'ALERT' : 'IDLE');
  }, [hasCriticalNode]);

  const startListening = useCallback(() => {
    if (!isSpeechRecognitionSupported()) {
      setMessages((prev) => [
        ...prev,
        {
          id: `sys-${Date.now()}`,
          role: 'assistant',
          text: 'Voice recognition is unavailable in this browser. Type your command below (Chrome / Edge support microphone input).',
          actionTaken: 'Mic Unavailable',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      return;
    }
    stopSpeaking();
    soundEngine.play('mic_on');
    const rec = createSpeechRecognizer(
      (transcript) => {
        soundEngine.play('listening');
        setListening(false);
        sendCommand(transcript);
      },
      (errMsg) => {
        setListening(false);
        setEntityState(hasCriticalNode ? 'ALERT' : 'IDLE');
        soundEngine.play('error');
        setMessages((prev) => [
          ...prev,
          { id: `micerr-${Date.now()}`, role: 'assistant', text: errMsg, actionTaken: 'Mic Error', timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) },
        ]);
      },
      () => setListening(false),
      false
    );
    if (!rec) return;
    recognizerRef.current = rec;
    setListening(true);
    setEntityState('LISTENING');
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  }, [stopSpeaking, sendCommand, hasCriticalNode]);

  // Optional continuous Wake-Word listener ("Hey Aegis" / "Wake up" / "Goodbye" / "Sleep")
  useEffect(() => {
    if (!voiceConfig.wakeWordEnabled || !isSpeechRecognitionSupported()) {
      try {
        wakeRecRef.current?.stop();
      } catch {
        // ignore
      }
      return;
    }
    let active = true;
    const rec = createSpeechRecognizer(
      (transcript) => {
        if (companionPhase === 'HIDDEN' && isSummonPhrase(transcript, voiceConfig.wakePhrase)) {
          summonCompanion(true);
        } else if (companionPhase === 'ACTIVE' && isDismissPhrase(transcript)) {
          dismissCompanion(true);
        }
      },
      () => {},
      () => {
        if (active) {
          try {
            window.setTimeout(() => active && rec?.start(), 400);
          } catch {
            // ignore restart race
          }
        }
      },
      true
    );
    wakeRecRef.current = rec;
    try {
      rec?.start();
    } catch {
      // ignore autoplay/mic start errors
    }
    return () => {
      active = false;
      try {
        rec?.stop();
      } catch {
        // ignore
      }
    };
  }, [voiceConfig.wakeWordEnabled, voiceConfig.wakePhrase, companionPhase, summonCompanion, dismissCompanion]);

  const clearHistory = useCallback(() => {
    setMessages([
      {
        id: `clr-${Date.now()}`,
        role: 'assistant',
        text: 'Conversation buffer cleared. I am listening whenever you need me.',
        actionTaken: 'Ready',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  }, []);

  return (
    <AIContext.Provider
      value={{
        companionPhase,
        summonCompanion,
        dismissCompanion,
        entityState,
        playfulActive,
        handleCompanionTouch,
        speechPulse,
        messages,
        listening,
        speaking,
        voiceMuted,
        setVoiceMuted,
        voiceConfig,
        setVoiceConfig,
        speechSupported: isSpeechRecognitionSupported(),
        sendCommand,
        startListening,
        stopListening,
        stopSpeaking,
        speakText,
        clearHistory,
      }}
    >
      {children}
    </AIContext.Provider>
  );
};

export function useAI(): AIContextValue {
  const ctx = useContext(AIContext);
  if (!ctx) throw new Error('useAI must be used inside AIProvider');
  return ctx;
}
