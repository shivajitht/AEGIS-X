import React, { Suspense, lazy, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { SystemProvider, useSystem } from './contexts/SystemContext';
import { AIProvider, useAI } from './contexts/AIContext';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { NodeDetailDrawer } from './components/NodeDetailDrawer';
import { LoadingState, ToastHost } from './components/UI';
import { ParticleField, type FormationMode } from './particles/ParticleField';
import { HoloHUDFrame, RealTimeThreatBanner } from './components/HoloHUD';
import { StartupSequence } from './components/StartupSequence';
import { CompanionStage } from './components/CompanionStage';

import { LoginPage } from './pages/LoginPage';

// Route-level code splitting for faster initial load & leaner entry chunk
const CommandCentrePage = lazy(() => import('./pages/CommandCentrePage').then((m) => ({ default: m.CommandCentrePage })));
const DigitalTwinPage = lazy(() => import('./pages/DigitalTwinPage').then((m) => ({ default: m.DigitalTwinPage })));
const MonitoringPage = lazy(() => import('./pages/MonitoringPage').then((m) => ({ default: m.MonitoringPage })));
const AnomalyDetectionPage = lazy(() => import('./pages/AnomalyDetectionPage').then((m) => ({ default: m.AnomalyDetectionPage })));
const PredictiveIntelligencePage = lazy(() => import('./pages/PredictiveIntelligencePage').then((m) => ({ default: m.PredictiveIntelligencePage })));
const FailureSimulationPage = lazy(() => import('./pages/FailureSimulationPage').then((m) => ({ default: m.FailureSimulationPage })));
const VulnerabilityAnalysisPage = lazy(() => import('./pages/VulnerabilityAnalysisPage').then((m) => ({ default: m.VulnerabilityAnalysisPage })));
const ResourceOptimizationPage = lazy(() => import('./pages/ResourceOptimizationPage').then((m) => ({ default: m.ResourceOptimizationPage })));
const IncidentManagementPage = lazy(() => import('./pages/IncidentManagementPage').then((m) => ({ default: m.IncidentManagementPage })));
const ReportsPage = lazy(() => import('./pages/ReportsPage').then((m) => ({ default: m.ReportsPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));

const AppShell: React.FC = () => {
  const { user, loading } = useAuth();
  const {
    activePage,
    particleQuality,
    reducedMotion,
    nodes,
    simNodeStatusOverrides,
    rippleTrigger,
  } = useSystem();
  const { entityState } = useAI();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [bannerDismissedKey, setBannerDismissedKey] = useState('');
  const [showBoot, setShowBoot] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('aegis_boot_done') !== '1';
    } catch {
      return false;
    }
  });

  const criticalNodes = useMemo(() => {
    if (simNodeStatusOverrides) {
      return nodes.filter((n) => simNodeStatusOverrides[n.code] === 'CRITICAL');
    }
    return nodes.filter((n) => n.status === 'CRITICAL');
  }, [nodes, simNodeStatusOverrides]);

  const alertKey = criticalNodes.map((n) => n.code).sort().join(',');
  const showThreatBanner = criticalNodes.length > 0 && bannerDismissedKey !== alertKey;

  if (loading) {
    return (
      <div className="aegis-grid-bg flex min-h-screen items-center justify-center">
        <LoadingState message="Booting AEGIS-X Intelligence Platform..." />
      </div>
    );
  }

  if (!user) return <LoginPage />;
  if (showBoot) {
    return <StartupSequence onComplete={() => setShowBoot(false)} reducedMotion={reducedMotion} />;
  }

  const hasWarning =
    (simNodeStatusOverrides && Object.values(simNodeStatusOverrides).includes('WARNING')) ||
    nodes.some((n) => n.status === 'WARNING');
  const alertLevel = criticalNodes.length > 0 ? 'CRITICAL' : hasWarning ? 'WARNING' : 'NORMAL';

  // Particle formation reacts dynamically to AI entity state + active page
  const formation: FormationMode =
    alertLevel === 'CRITICAL' || entityState === 'ALERT'
      ? 'alert'
      : entityState === 'THINKING' || activePage === 'simulation'
      ? 'vortex'
      : entityState === 'LISTENING'
      ? 'matrix'
      : 'wave';

  const renderPage = () => {
    switch (activePage) {
      case 'command': return <CommandCentrePage />;
      case 'twin': return <DigitalTwinPage />;
      case 'monitoring': return <MonitoringPage />;
      case 'anomalies': return <AnomalyDetectionPage />;
      case 'predictions': return <PredictiveIntelligencePage />;
      case 'simulation': return <FailureSimulationPage />;
      case 'vulnerability': return <VulnerabilityAnalysisPage />;
      case 'optimization': return <ResourceOptimizationPage />;
      case 'incidents': return <IncidentManagementPage />;
      case 'reports': return <ReportsPage />;
      case 'settings': return <SettingsPage />;
      default: return <CommandCentrePage />;
    }
  };

  return (
    <div className="aegis-grid-bg relative flex h-screen overflow-hidden">
      {/* Living 3D perspective particle & energy-wave universe */}
      <div className="pointer-events-none fixed inset-0 z-0 opacity-65">
        <ParticleField
          quality={particleQuality}
          alertLevel={alertLevel}
          formation={formation}
          reducedMotion={reducedMotion}
          rippleTrigger={rippleTrigger}
          interactive
        />
      </div>
      <div className="scanline-overlay fixed inset-0 z-0" />
      <HoloHUDFrame alertLevel={alertLevel} reducedMotion={reducedMotion} />

      <div className="relative z-10 flex h-full w-full overflow-hidden">
        <Sidebar mobileOpen={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <TopBar onOpenMenu={() => setMobileMenuOpen(true)} />
          <RealTimeThreatBanner
            criticalNodes={showThreatBanner ? criticalNodes : []}
            onDismiss={() => setBannerDismissedKey(alertKey)}
          />
          <main className="flex-1 overflow-y-auto p-4 md:p-6">
            <Suspense fallback={<LoadingState message="Loading module..." />}>
              <AnimatePresence mode="wait">
                <motion.div
                  key={activePage}
                  initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                >
                  {renderPage()}
                </motion.div>
              </AnimatePresence>
            </Suspense>
          </main>
        </div>
      </div>

      <NodeDetailDrawer />
      <CompanionStage />
      <ToastHost hasTopBanner={showThreatBanner} />
    </div>
  );
};

export const App: React.FC = () => (
  <AuthProvider>
    <SystemProvider>
      <AIProvider>
        <AppShell />
      </AIProvider>
    </SystemProvider>
  </AuthProvider>
);

export default App;
