import React, { useCallback, useEffect, useState } from 'react';
import { Download, FileText, Plus } from 'lucide-react';
import { api } from '../services/api';
import { useSystem } from '../contexts/SystemContext';
import { soundEngine } from '../audio/soundEngine';
import type { ReportItem } from '../types';
import { EmptyState, GlassCard, LoadingState, SectionHeader } from '../components/UI';

export const ReportsPage: React.FC = () => {
  const { pushToast, activeSimulation } = useSystem();
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [title, setTitle] = useState('AEGIS-X Executive Intelligence Brief');
  const [reportType, setReportType] = useState('executive_summary');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getReports();
      setReports(res.items);
    } catch (err: any) {
      pushToast('error', err.message);
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    try {
      const r = await api.generateReport({
        title: title.trim() || 'AEGIS-X Intelligence Brief',
        report_type: reportType,
        include_simulation_id: activeSimulation?.id ?? null,
      });
      soundEngine.play('report_ready');
      pushToast('success', `Generated PDF ${r.report_code} (${(r.file_size_bytes / 1024).toFixed(1)} KB).`);
      await load();
    } catch (err: any) {
      pushToast('error', err.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleDownload = async (r: ReportItem) => {
    try {
      await api.downloadReportBlob(r.id, `${r.report_code}.pdf`);
      pushToast('info', `Downloaded ${r.report_code}.pdf`);
    } catch (err: any) {
      pushToast('error', err.message);
    }
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Automated PDF Reports"
        badge="ReportLab Engine"
        subtitle="Generate branded, print-ready executive intelligence PDFs directly from live AEGIS-X database records."
      />

      <GlassCard>
        <form onSubmit={handleGenerate} className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] text-slate-400">Report Title</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-cyan-500/25 bg-slate-950/70 px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">Report Type</label>
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              className="w-full rounded-lg border border-cyan-500/25 bg-slate-950/70 px-3 py-2 text-xs text-white"
            >
              <option value="executive_summary">Executive Summary</option>
              <option value="simulation_brief">Cascade Simulation Brief</option>
              <option value="vulnerability_audit">Vulnerability Audit</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={generating}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-glow disabled:opacity-60"
            >
              <Plus className="h-3.5 w-3.5" />
              {generating ? 'Generating PDF...' : 'Generate PDF'}
            </button>
          </div>
        </form>
      </GlassCard>

      {loading ? (
        <LoadingState />
      ) : reports.length === 0 ? (
        <EmptyState
          title="No Reports Generated Yet"
          description="Use the generator above to compile your first branded AEGIS-X executive PDF report."
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {reports.map((r) => (
            <GlassCard key={r.id} className="flex items-start justify-between gap-3">
              <div className="flex gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-cyan-400/35 bg-cyan-500/15 text-cyan-300">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <div className="font-mono text-[10px] font-bold text-cyan-400">{r.report_code}</div>
                  <div className="text-sm font-semibold text-white">{r.title}</div>
                  <div className="mt-1 text-xs text-slate-400">{r.summary}</div>
                  <div className="mt-1 font-mono text-[10px] text-slate-500">
                    {(r.file_size_bytes / 1024).toFixed(1)} KB · By {r.created_by}
                  </div>
                </div>
              </div>
              <button
                onClick={() => handleDownload(r)}
                className="flex shrink-0 items-center gap-1 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
              >
                <Download className="h-3.5 w-3.5" />
                PDF
              </button>
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  );
};
