import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from '../services/api';
import type { DepEdge, InfraNode, NodeStatus, PageKey, SimulationRun } from '../types';
import { useAuth } from './AuthContext';
import {
  loadSoundConfig,
  saveSoundConfig,
  soundEngine,
  type SoundConfig,
} from '../audio/soundEngine';
import { detectRecommendedQuality, type QualityTier } from '../particles/ParticleField';

export interface ToastMessage {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  message: string;
}

interface SystemContextValue {
  activePage: PageKey;
  setActivePage: (page: PageKey) => void;
  nodes: InfraNode[];
  edges: DepEdge[];
  refreshGraph: () => Promise<void>;
  selectedNodeId: number | null;
  setSelectedNodeId: (id: number | null) => void;
  feedRunning: boolean;
  setFeedRunning: (running: boolean) => void;
  particleQuality: QualityTier;
  setParticleQuality: (q: QualityTier) => void;
  recommendedQuality: QualityTier;
  reducedMotion: boolean;
  setReducedMotion: (v: boolean) => void;
  soundConfig: SoundConfig;
  setSoundConfig: (cfg: SoundConfig) => void;
  rippleTrigger: number;
  triggerRipple: () => void;
  activeSimulation: SimulationRun | null;
  setActiveSimulation: (sim: SimulationRun | null) => void;
  simStepIndex: number;
  setSimStepIndex: React.Dispatch<React.SetStateAction<number>>;
  simNodeStatusOverrides: Record<string, NodeStatus> | null;
  globalSearch: string;
  setGlobalSearch: (s: string) => void;
  toasts: ToastMessage[];
  pushToast: (type: ToastMessage['type'], message: string) => void;
  dismissToast: (id: string) => void;
  lastUpdated: string;
}

const SystemContext = createContext<SystemContextValue | null>(null);

export const SystemProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [activePage, setActivePage] = useState<PageKey>('command');
  const [nodes, setNodes] = useState<InfraNode[]>([]);
  const [edges, setEdges] = useState<DepEdge[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<number | null>(null);
  const [feedRunning, setFeedRunning] = useState(true);
  const [recommendedQuality] = useState<QualityTier>(() => detectRecommendedQuality());
  const [particleQuality, setParticleQuality] = useState<QualityTier>(() => detectRecommendedQuality());
  const [reducedMotion, setReducedMotion] = useState(false);
  const [soundConfig, setSoundConfigState] = useState<SoundConfig>(() => loadSoundConfig());
  const [rippleTrigger, setRippleTrigger] = useState(0);
  const [activeSimulation, setActiveSimulation] = useState<SimulationRun | null>(null);
  const [simStepIndex, setSimStepIndex] = useState(0);
  const [globalSearch, setGlobalSearch] = useState('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [lastUpdated, setLastUpdated] = useState<string>('');
  const prevUserRef = useRef<string | null>(null);
  const prevCritCountRef = useRef(0);

  const setSoundConfig = useCallback((cfg: SoundConfig) => {
    setSoundConfigState(cfg);
    soundEngine.setConfig(cfg);
    saveSoundConfig(cfg);
  }, []);

  const triggerRipple = useCallback(() => {
    setRippleTrigger((c) => c + 1);
  }, []);

  const pushToast = useCallback((type: ToastMessage['type'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);

    // Trigger authentic AI notification sound aligned to real toast event
    if (type === 'success') soundEngine.play('success');
    else if (type === 'error') soundEngine.play('error');
    else if (type === 'warning') {
      soundEngine.play('threat');
      setRippleTrigger((c) => c + 1);
    }
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshGraph = useCallback(async () => {
    if (!user) return;
    try {
      const data = await api.getGraph();
      setNodes(data.nodes);
      setEdges(data.edges);
      setLastUpdated(new Date().toLocaleTimeString());
    } catch (err: any) {
      pushToast('error', err.message || 'Failed to load infrastructure graph.');
    }
  }, [user, pushToast]);

  // Play initialization chime on user login transition
  useEffect(() => {
    if (user && prevUserRef.current !== user.email) {
      prevUserRef.current = user.email;
      soundEngine.play('init');
      refreshGraph();
      api
        .getSettings()
        .then((s) => {
          if (s.settings?.ui?.particle_quality) setParticleQuality(s.settings.ui.particle_quality as QualityTier);
          if (typeof s.settings?.ui?.reduced_motion === 'boolean') setReducedMotion(s.settings.ui.reduced_motion);
        })
        .catch(() => {});
    } else if (!user) {
      prevUserRef.current = null;
      setNodes([]);
      setEdges([]);
      setSelectedNodeId(null);
      setActiveSimulation(null);
      prevCritCountRef.current = 0;
    }
  }, [user, refreshGraph]);

  // Unlock Web Audio cleanly on first pointer/keyboard interaction
  useEffect(() => {
    const unlock = () => soundEngine.unlock();
    window.addEventListener('pointerdown', unlock, { once: true, passive: true });
    window.addEventListener('keydown', unlock, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Controlled periodic simulated telemetry tick (pause/resume supported)
  useEffect(() => {
    if (!user || !feedRunning) return;
    const id = window.setInterval(async () => {
      try {
        await api.triggerTick();
        await refreshGraph();
      } catch {
        // silent background retry
      }
    }, 18000);
    return () => window.clearInterval(id);
  }, [user, feedRunning, refreshGraph]);

  const simNodeStatusOverrides =
    activeSimulation && activeSimulation.timeline[simStepIndex]
      ? activeSimulation.timeline[simStepIndex].node_statuses
      : null;

  // Fire cinematic critical alert sound & particle shockwave only when critical count increases
  useEffect(() => {
    if (!user) return;
    const critCount = simNodeStatusOverrides
      ? Object.values(simNodeStatusOverrides).filter((s) => s === 'CRITICAL').length
      : nodes.filter((n) => n.status === 'CRITICAL').length;
    if (critCount > prevCritCountRef.current) {
      soundEngine.play('critical');
      setRippleTrigger((c) => c + 1);
    }
    prevCritCountRef.current = critCount;
  }, [user, nodes, simNodeStatusOverrides]);

  return (
    <SystemContext.Provider
      value={{
        activePage,
        setActivePage,
        nodes,
        edges,
        refreshGraph,
        selectedNodeId,
        setSelectedNodeId,
        feedRunning,
        setFeedRunning,
        particleQuality,
        setParticleQuality,
        recommendedQuality,
        reducedMotion,
        setReducedMotion,
        soundConfig,
        setSoundConfig,
        rippleTrigger,
        triggerRipple,
        activeSimulation,
        setActiveSimulation,
        simStepIndex,
        setSimStepIndex,
        simNodeStatusOverrides,
        globalSearch,
        setGlobalSearch,
        toasts,
        pushToast,
        dismissToast,
        lastUpdated,
      }}
    >
      {children}
    </SystemContext.Provider>
  );
};

export function useSystem(): SystemContextValue {
  const ctx = useContext(SystemContext);
  if (!ctx) throw new Error('useSystem must be used inside SystemProvider');
  return ctx;
}
