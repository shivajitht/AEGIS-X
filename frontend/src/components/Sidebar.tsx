import React from 'react';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  Box,
  BrainCircuit,
  FileText,
  Gauge,
  LayoutDashboard,
  Settings,
  ShieldAlert,
  Sliders,
  X,
} from 'lucide-react';
import type { PageKey } from '../types';
import { useSystem } from '../contexts/SystemContext';

export const NAV_ITEMS: { key: PageKey; label: string; icon: React.ComponentType<any>; group: string }[] = [
  { key: 'command', label: 'Command Centre', icon: LayoutDashboard, group: 'Core' },
  { key: 'twin', label: 'Digital Twin', icon: Box, group: 'Core' },
  { key: 'monitoring', label: 'Monitoring', icon: Activity, group: 'Core' },
  { key: 'anomalies', label: 'Anomaly Detection', icon: AlertTriangle, group: 'Intelligence' },
  { key: 'predictions', label: 'Predictive Intel', icon: BrainCircuit, group: 'Intelligence' },
  { key: 'simulation', label: 'Failure Simulation', icon: AlertOctagon, group: 'Intelligence' },
  { key: 'vulnerability', label: 'Vulnerability', icon: ShieldAlert, group: 'Resilience' },
  { key: 'optimization', label: 'Optimization', icon: Sliders, group: 'Resilience' },
  { key: 'incidents', label: 'Incidents', icon: Gauge, group: 'Operations' },
  { key: 'reports', label: 'Reports', icon: FileText, group: 'Operations' },
  { key: 'settings', label: 'Settings', icon: Settings, group: 'Operations' },
];

export const Sidebar: React.FC<{ mobileOpen: boolean; onClose: () => void }> = ({ mobileOpen, onClose }) => {
  const { activePage, setActivePage } = useSystem();
  const groups = ['Core', 'Intelligence', 'Resilience', 'Operations'];

  const handleNav = (key: PageKey) => {
    setActivePage(key);
    onClose();
  };

  const content = (
    <div className="flex h-full flex-col border-r border-cyan-500/15 bg-[#040a18]/95 backdrop-blur-xl">
      {/* Brand */}
      <div className="flex items-center justify-between border-b border-cyan-500/15 px-4 py-4">
        <div className="flex items-center gap-2.5">
          <div className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-400/50 bg-gradient-to-br from-cyan-500/30 to-blue-600/30 shadow-glow">
            <svg viewBox="0 0 24 24" className="h-5 w-5 text-cyan-300" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 2L3 7v6c0 5.25 3.84 9.74 9 11 5.16-1.26 9-5.75 9-11V7l-9-5z" />
              <path d="M8.5 12.5l2.5 2.5 4.5-5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div>
            <div className="font-display text-base font-bold tracking-[0.14em] text-white">
              AEGIS<span className="text-cyan-400">-X</span>
            </div>
            <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-cyan-300/70">
              Intel Command
            </div>
          </div>
        </div>
        <button onClick={onClose} className="rounded-md p-1 text-slate-400 hover:text-white lg:hidden">
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Nav items */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {groups.map((group) => (
          <div key={group}>
            <div className="mb-1.5 px-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
              {group}
            </div>
            <div className="space-y-0.5">
              {NAV_ITEMS.filter((i) => i.group === group).map((item) => {
                const Icon = item.icon;
                const active = activePage === item.key;
                return (
                  <button
                    key={item.key}
                    onClick={() => handleNav(item.key)}
                    className={`group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-medium transition ${
                      active
                        ? 'border border-cyan-400/40 bg-gradient-to-r from-cyan-500/20 to-blue-600/15 text-cyan-200 shadow-glow'
                        : 'border border-transparent text-slate-400 hover:border-cyan-500/15 hover:bg-white/5 hover:text-slate-100'
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-cyan-300' : 'text-slate-500 group-hover:text-cyan-400'}`} />
                    <span className="truncate">{item.label}</span>
                    {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-cyan-400" />}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom tagline */}
      <div className="border-t border-cyan-500/15 p-3.5">
        <div className="rounded-lg border border-cyan-500/20 bg-cyan-500/5 px-3 py-2 text-center">
          <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-cyan-300/90">
            Predict · Simulate · Optimize
          </div>
          <div className="mt-0.5 text-[10px] text-slate-500">Synthetic Sandbox Environment</div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden h-full w-60 shrink-0 lg:block">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
          <div className="relative z-50 h-full w-64">{content}</div>
        </div>
      )}
    </>
  );
};
