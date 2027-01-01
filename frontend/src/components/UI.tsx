import React from 'react';
import {
  Activity,
  AlertTriangle,
  Ambulance,
  Droplets,
  HeartPulse,
  Loader2,
  Train,
  Zap,
  X,
  CheckCircle2,
  Info,
  XCircle,
} from 'lucide-react';
import type { NodeStatus, Sector } from '../types';
import { useSystem } from '../contexts/SystemContext';

export const SECTOR_META: Record<
  Sector,
  { label: string; short: string; color: string; bg: string; border: string; icon: React.ComponentType<any> }
> = {
  power: {
    label: 'Electricity & Power',
    short: 'Power',
    color: '#FBBF24',
    bg: 'rgba(251, 191, 36, 0.14)',
    border: 'rgba(251, 191, 36, 0.35)',
    icon: Zap,
  },
  water: {
    label: 'Water Supply',
    short: 'Water',
    color: '#22D3EE',
    bg: 'rgba(34, 211, 238, 0.14)',
    border: 'rgba(34, 211, 238, 0.35)',
    icon: Droplets,
  },
  healthcare: {
    label: 'Healthcare',
    short: 'Health',
    color: '#34D399',
    bg: 'rgba(52, 211, 153, 0.14)',
    border: 'rgba(52, 211, 153, 0.35)',
    icon: HeartPulse,
  },
  transport: {
    label: 'Transportation',
    short: 'Transit',
    color: '#A78BFA',
    bg: 'rgba(167, 139, 250, 0.14)',
    border: 'rgba(167, 139, 250, 0.35)',
    icon: Train,
  },
  emergency: {
    label: 'Emergency Services',
    short: 'EMS',
    color: '#FB7185',
    bg: 'rgba(251, 113, 133, 0.14)',
    border: 'rgba(251, 113, 133, 0.35)',
    icon: Ambulance,
  },
};

export const STATUS_COLORS: Record<NodeStatus, { text: string; bg: string; border: string; hex: string }> = {
  NORMAL: { text: 'text-emerald-300', bg: 'bg-emerald-500/15', border: 'border-emerald-400/35', hex: '#10B981' },
  WARNING: { text: 'text-amber-300', bg: 'bg-amber-500/15', border: 'border-amber-400/40', hex: '#F59E0B' },
  CRITICAL: { text: 'text-rose-300', bg: 'bg-rose-500/20', border: 'border-rose-400/50', hex: '#F43F5E' },
  RECOVERY: { text: 'text-sky-300', bg: 'bg-sky-500/15', border: 'border-sky-400/40', hex: '#38BDF8' },
};

export const GlassCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  hover?: boolean;
  onClick?: () => void;
}> = ({ children, className = '', hover = false, onClick }) => (
  <div
    onClick={onClick}
    className={`glass-panel rounded-xl p-4 ${hover ? 'glass-panel-hover cursor-pointer' : ''} ${className}`}
  >
    {children}
  </div>
);

export const StatTile: React.FC<{
  label: string;
  value: string | number;
  sublabel?: string;
  icon: React.ComponentType<any>;
  accent?: string;
  onClick?: () => void;
}> = ({ label, value, sublabel, icon: Icon, accent = '#22D3EE', onClick }) => (
  <GlassCard hover={!!onClick} onClick={onClick} className="relative overflow-hidden">
    <div
      className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full opacity-15 blur-2xl"
      style={{ background: accent }}
    />
    <div className="flex items-start justify-between gap-2">
      <div>
        <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-slate-400">{label}</div>
        <div className="mt-1.5 font-display text-2xl font-bold tracking-tight text-white tabular-nums">
          {value}
        </div>
        {sublabel && <div className="mt-1 text-xs text-slate-400">{sublabel}</div>}
      </div>
      <div
        className="flex h-10 w-10 items-center justify-center rounded-lg border"
        style={{ background: `${accent}18`, borderColor: `${accent}40`, color: accent }}
      >
        <Icon className="h-5 w-5" />
      </div>
    </div>
  </GlassCard>
);

export const SectorBadge: React.FC<{ sector: Sector }> = ({ sector }) => {
  const m = SECTOR_META[sector] || SECTOR_META.power;
  const Icon = m.icon;
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium"
      style={{ color: m.color, backgroundColor: m.bg, borderColor: m.border }}
    >
      <Icon className="h-3 w-3" />
      {m.short}
    </span>
  );
};

export const StatusBadge: React.FC<{ status: NodeStatus | string }> = ({ status }) => {
  const s = (STATUS_COLORS[status as NodeStatus] || {
    text: 'text-slate-300',
    bg: 'bg-slate-500/15',
    border: 'border-slate-400/30',
  });
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${s.text} ${s.bg} ${s.border}`}
    >
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: (STATUS_COLORS[status as NodeStatus]?.hex) || '#94A3B8' }}
      />
      {status}
    </span>
  );
};

export const SeverityBadge: React.FC<{ severity: string }> = ({ severity }) => {
  const styles: Record<string, string> = {
    CRITICAL: 'bg-rose-500/20 text-rose-300 border-rose-400/45',
    HIGH: 'bg-orange-500/20 text-orange-300 border-orange-400/40',
    MODERATE: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
    MEDIUM: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
    LOW: 'bg-sky-500/15 text-sky-300 border-sky-400/35',
  };
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
        styles[severity] || styles.LOW
      }`}
    >
      {severity}
    </span>
  );
};

export const LoadingState: React.FC<{ message?: string }> = ({ message = 'Initializing intelligence stream...' }) => (
  <div className="flex flex-col items-center justify-center gap-3 py-16 text-slate-400">
    <Loader2 className="h-7 w-7 animate-spin text-cyan-400" />
    <span className="text-sm">{message}</span>
  </div>
);

export const EmptyState: React.FC<{ title: string; description: string; action?: React.ReactNode }> = ({
  title,
  description,
  action,
}) => (
  <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-cyan-500/25 bg-slate-950/40 py-12 px-6 text-center">
    <Activity className="h-7 w-7 text-cyan-400/70" />
    <div className="font-display text-base font-semibold text-slate-200">{title}</div>
    <div className="max-w-md text-xs text-slate-400">{description}</div>
    {action && <div className="mt-3">{action}</div>}
  </div>
);

export const ConfirmModal: React.FC<{
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ open, title, description, confirmLabel = 'Confirm', onConfirm, onCancel }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="glass-panel w-full max-w-md rounded-2xl p-6 shadow-2xl">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <div>
            <h3 className="font-display text-lg font-semibold text-white">{title}</h3>
            <p className="mt-1.5 text-sm text-slate-300">{description}</p>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2.5">
          <button
            onClick={onCancel}
            className="rounded-lg border border-slate-600 px-3.5 py-1.5 text-sm text-slate-200 transition hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-sm font-semibold text-white transition hover:bg-rose-500"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export const ToastHost: React.FC<{ hasTopBanner?: boolean }> = ({ hasTopBanner = false }) => {
  const { toasts, dismissToast } = useSystem();
  if (toasts.length === 0) return null;
  return (
    <div
      className={`pointer-events-none fixed left-1/2 z-[60] flex w-80 max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-col gap-2 transition-[top] duration-200 ${
        hasTopBanner ? 'top-[7.75rem]' : 'top-[4.5rem]'
      }`}
    >
      {toasts.map((t) => {
        const iconMap = {
          success: <CheckCircle2 className="h-4 w-4 text-emerald-400" />,
          error: <XCircle className="h-4 w-4 text-rose-400" />,
          warning: <AlertTriangle className="h-4 w-4 text-amber-400" />,
          info: <Info className="h-4 w-4 text-cyan-400" />,
        };
        const borderMap = {
          success: 'border-emerald-400/40',
          error: 'border-rose-400/45',
          warning: 'border-amber-400/45',
          info: 'border-cyan-400/40',
        };
        return (
          <div
            key={t.id}
            className={`glass-panel pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs text-slate-100 shadow-lg ${borderMap[t.type]}`}
          >
            <div className="mt-0.5 shrink-0">{iconMap[t.type]}</div>
            <div className="flex-1 leading-relaxed">{t.message}</div>
            <button onClick={() => dismissToast(t.id)} className="text-slate-400 hover:text-white">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

export const SectionHeader: React.FC<{
  title: string;
  subtitle: string;
  badge?: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, badge, actions }) => (
  <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
    <div>
      <div className="flex items-center gap-2.5">
        <h1 className="font-display text-2xl font-bold tracking-tight text-white">{title}</h1>
        {badge && (
          <span className="rounded-full border border-cyan-400/35 bg-cyan-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-cyan-300">
            {badge}
          </span>
        )}
      </div>
      <p className="mt-1 text-sm text-slate-400">{subtitle}</p>
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);
