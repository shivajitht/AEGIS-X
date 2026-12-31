import React, { useCallback, useEffect, useState } from 'react';
import { MessageSquarePlus, Plus, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { useSystem } from '../contexts/SystemContext';
import { useAuth } from '../contexts/AuthContext';
import type { IncidentItem } from '../types';
import {
  ConfirmModal,
  EmptyState,
  GlassCard,
  LoadingState,
  SectionHeader,
  SectorBadge,
  SeverityBadge,
} from '../components/UI';

const STATUSES = ['New', 'Investigating', 'Active', 'Contained', 'Resolved'] as const;

export const IncidentManagementPage: React.FC = () => {
  const { nodes, pushToast } = useSystem();
  const { user } = useAuth();
  const [items, setItems] = useState<IncidentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sevFilter, setSevFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [noteDrafts, setNoteDrafts] = useState<Record<number, string>>({});
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const [form, setForm] = useState({
    title: '',
    description: '',
    sector: 'power',
    severity: 'HIGH',
    node_id: '' as string | number,
    assigned_to: 'Grid Ops Team Alpha',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getIncidents(statusFilter, sevFilter, search);
      setItems(res.items);
    } catch (err: any) {
      pushToast('error', err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, sevFilter, search, pushToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createIncident({
        title: form.title,
        description: form.description,
        sector: form.sector,
        severity: form.severity,
        node_id: form.node_id ? Number(form.node_id) : null,
        assigned_to: form.assigned_to,
      });
      pushToast('success', 'Incident logged to database.');
      setShowCreate(false);
      setForm({ title: '', description: '', sector: 'power', severity: 'HIGH', node_id: '', assigned_to: 'Grid Ops Team Alpha' });
      await load();
    } catch (err: any) {
      pushToast('error', err.message);
    }
  };

  const handleStatusChange = async (id: number, status: IncidentItem['status']) => {
    try {
      await api.updateIncident(id, { status });
      pushToast('info', `Incident updated to ${status}.`);
      await load();
    } catch (err: any) {
      pushToast('error', err.message);
    }
  };

  const handleAddNote = async (id: number) => {
    const content = (noteDrafts[id] || '').trim();
    if (!content) return;
    try {
      await api.addIncidentNote(id, content);
      setNoteDrafts((prev) => ({ ...prev, [id]: '' }));
      pushToast('success', 'Investigation note saved.');
      await load();
    } catch (err: any) {
      pushToast('error', err.message);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await api.deleteIncident(deleteId);
      pushToast('info', 'Incident deleted.');
      await load();
    } catch (err: any) {
      pushToast('error', err.message);
    } finally {
      setDeleteId(null);
    }
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Incident Management"
        badge="Database Persisted"
        subtitle="Track lifecycle, severity, assigned response teams, and timestamped investigation notes."
        actions={
          <button
            onClick={() => setShowCreate(!showCreate)}
            className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-glow"
          >
            <Plus className="h-3.5 w-3.5" />
            New Incident
          </button>
        }
      />

      {showCreate && (
        <GlassCard className="border-cyan-400/40">
          <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] text-slate-400">Title</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g., Substation Harmonic Surge Alert"
                className="w-full rounded-lg border border-cyan-500/25 bg-slate-950/70 px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Sector</label>
              <select
                value={form.sector}
                onChange={(e) => setForm({ ...form, sector: e.target.value })}
                className="w-full rounded-lg border border-cyan-500/25 bg-slate-950/70 px-3 py-2 text-xs text-white"
              >
                <option value="power">Power</option>
                <option value="water">Water</option>
                <option value="healthcare">Healthcare</option>
                <option value="transport">Transport</option>
                <option value="emergency">Emergency</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Severity</label>
              <select
                value={form.severity}
                onChange={(e) => setForm({ ...form, severity: e.target.value })}
                className="w-full rounded-lg border border-cyan-500/25 bg-slate-950/70 px-3 py-2 text-xs text-white"
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="CRITICAL">CRITICAL</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Affected Asset</label>
              <select
                value={form.node_id}
                onChange={(e) => setForm({ ...form, node_id: e.target.value })}
                className="w-full rounded-lg border border-cyan-500/25 bg-slate-950/70 px-3 py-2 text-xs text-white"
              >
                <option value="">None / General</option>
                {nodes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.code} — {n.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Assigned Team</label>
              <input
                value={form.assigned_to}
                onChange={(e) => setForm({ ...form, assigned_to: e.target.value })}
                className="w-full rounded-lg border border-cyan-500/25 bg-slate-950/70 px-3 py-2 text-xs text-white"
              />
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] text-slate-400">Description</label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full rounded-lg border border-cyan-500/25 bg-slate-950/70 px-3 py-2 text-xs text-white"
              />
            </div>
            <div className="flex justify-end gap-2 md:col-span-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
              >
                Cancel
              </button>
              <button type="submit" className="rounded-lg bg-cyan-600 px-4 py-1.5 text-xs font-semibold text-white">
                Create Incident
              </button>
            </div>
          </form>
        </GlassCard>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search incidents..."
          className="rounded-lg border border-cyan-500/20 bg-slate-950/70 px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200"
        >
          <option value="ALL">All Statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select
          value={sevFilter}
          onChange={(e) => setSevFilter(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200"
        >
          <option value="ALL">All Severities</option>
          {['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {loading ? (
        <LoadingState />
      ) : items.length === 0 ? (
        <EmptyState title="No Incidents Found" description="No incident records match the current filters." />
      ) : (
        <div className="space-y-3">
          {items.map((inc) => (
            <GlassCard key={inc.id} className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-cyan-400">{inc.code}</span>
                    <SectorBadge sector={inc.sector} />
                    <SeverityBadge severity={inc.severity} />
                    <span className="text-[11px] text-slate-400">{inc.node_name}</span>
                  </div>
                  <h3 className="mt-1 font-display text-base font-semibold text-white">{inc.title}</h3>
                  <p className="mt-0.5 text-xs text-slate-300">{inc.description}</p>
                  <div className="mt-1 text-[11px] text-slate-500">Assigned: {inc.assigned_to}</div>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={inc.status}
                    onChange={(e) => handleStatusChange(inc.id, e.target.value as IncidentItem['status'])}
                    className="rounded-lg border border-cyan-500/30 bg-slate-950 px-2.5 py-1 text-xs font-semibold text-cyan-200"
                  >
                    {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                  {(user?.role === 'admin' || user?.role === 'analyst') && (
                    <button onClick={() => setDeleteId(inc.id)} className="rounded p-1.5 text-slate-500 hover:text-rose-400">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Notes */}
              <div className="border-t border-slate-800/80 pt-2.5">
                {inc.notes.length > 0 && (
                  <div className="mb-2 space-y-1.5">
                    {inc.notes.map((note) => (
                      <div key={note.id} className="rounded-lg bg-slate-950/60 px-3 py-1.5 text-xs">
                        <span className="font-semibold text-cyan-300">{note.author_name}:</span>{' '}
                        <span className="text-slate-300">{note.content}</span>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex gap-2">
                  <input
                    value={noteDrafts[inc.id] || ''}
                    onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [inc.id]: e.target.value }))}
                    placeholder="Add investigation note..."
                    className="flex-1 rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
                  />
                  <button
                    onClick={() => handleAddNote(inc.id)}
                    className="flex items-center gap-1 rounded-lg border border-cyan-500/35 bg-cyan-500/15 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/25"
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5" />
                    Add Note
                  </button>
                </div>
              </div>
            </GlassCard>
          ))}
        </div>
      )}

      <ConfirmModal
        open={deleteId !== null}
        title="Delete Incident Record?"
        description="This permanently removes the incident and its notes from the database."
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
