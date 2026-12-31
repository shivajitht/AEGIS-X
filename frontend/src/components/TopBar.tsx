import React from 'react';
import { LogOut, Menu, Pause, Play, RefreshCw, Search, ShieldCheck, Volume2, VolumeX } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useSystem } from '../contexts/SystemContext';
import { api } from '../services/api';
import { soundEngine } from '../audio/soundEngine';

export const TopBar: React.FC<{ onOpenMenu: () => void }> = ({ onOpenMenu }) => {
  const { user, logout } = useAuth();
  const {
    feedRunning,
    setFeedRunning,
    refreshGraph,
    globalSearch,
    setGlobalSearch,
    pushToast,
    nodes,
    lastUpdated,
    soundConfig,
    setSoundConfig,
  } = useSystem();

  const criticalCount = nodes.filter((n) => n.status === 'CRITICAL').length;
  const warningCount = nodes.filter((n) => n.status === 'WARNING').length;

  const handleManualTick = async () => {
    try {
      await api.triggerTick();
      await refreshGraph();
      pushToast('info', 'Synthetic telemetry refreshed across all 22 nodes.');
    } catch (err: any) {
      pushToast('error', err.message);
    }
  };

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-cyan-500/15 bg-[#040a18]/85 px-4 backdrop-blur-xl">
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenMenu}
          className="rounded-lg border border-cyan-500/20 p-1.5 text-slate-300 hover:bg-white/5 lg:hidden"
          aria-label="Open navigation"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Global Search */}
        <div className="relative hidden sm:block">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <input
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            placeholder="Filter assets, codes, sectors..."
            className="w-56 rounded-lg border border-cyan-500/20 bg-slate-950/70 py-1.5 pl-8 pr-3 text-xs text-slate-200 placeholder-slate-500 outline-none transition focus:border-cyan-400/60 md:w-72"
          />
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/35 bg-cyan-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-cyan-300">
          <span className={`relative h-1.5 w-1.5 rounded-full bg-cyan-400 ${feedRunning ? 'pulse-dot' : ''}`} />
          Simulated Data
        </span>
      </div>

      <div className="flex items-center gap-2">
        {/* Live status summary */}
        <div className="hidden items-center gap-2 rounded-lg border border-slate-700/70 bg-slate-900/60 px-2.5 py-1 font-mono text-[11px] xl:flex">
          <span className={criticalCount > 0 ? 'text-rose-400' : 'text-emerald-400'}>
            {criticalCount} CRIT
          </span>
          <span className="text-slate-600">|</span>
          <span className={warningCount > 0 ? 'text-amber-400' : 'text-slate-400'}>
            {warningCount} WARN
          </span>
          {lastUpdated && (
            <>
              <span className="text-slate-600">|</span>
              <span className="text-slate-400">{lastUpdated}</span>
            </>
          )}
        </div>

        <button
          onClick={() => {
            setFeedRunning(!feedRunning);
            pushToast('info', feedRunning ? 'Synthetic data feed paused.' : 'Synthetic data feed resumed.');
          }}
          className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
            feedRunning
              ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
              : 'border-amber-400/35 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
          }`}
          title={feedRunning ? 'Pause synthetic telemetry' : 'Resume synthetic telemetry'}
        >
          {feedRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">{feedRunning ? 'Pause' : 'Resume'}</span>
        </button>

        <button
          onClick={() => {
            const next = !soundConfig.enabled;
            setSoundConfig({ ...soundConfig, enabled: next });
            if (next) soundEngine.play('success', true);
          }}
          className={`rounded-lg border p-1.5 transition ${
            soundConfig.enabled
              ? 'border-cyan-400/35 bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20'
              : 'border-slate-700 bg-slate-900/60 text-slate-500 hover:text-slate-300'
          }`}
          title={soundConfig.enabled ? 'Mute AI notification audio' : 'Enable AI notification audio'}
        >
          {soundConfig.enabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
        </button>

        <button
          onClick={handleManualTick}
          className="rounded-lg border border-cyan-500/25 bg-cyan-500/10 p-1.5 text-cyan-300 transition hover:bg-cyan-500/20"
          title="Generate simulated telemetry tick"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>

        {/* User profile */}
        <div className="ml-1 flex items-center gap-2 border-l border-cyan-500/15 pl-3">
          <div className="hidden text-right sm:block">
            <div className="text-xs font-semibold text-slate-100">{user?.full_name}</div>
            <div className="flex items-center justify-end gap-1 font-mono text-[10px] uppercase text-cyan-300/80">
              <ShieldCheck className="h-2.5 w-2.5" />
              {user?.role}
            </div>
          </div>
          <button
            onClick={logout}
            className="rounded-lg border border-slate-700 p-1.5 text-slate-400 transition hover:border-rose-400/50 hover:bg-rose-500/10 hover:text-rose-300"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
