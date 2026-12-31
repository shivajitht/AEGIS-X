import React, { useState } from 'react';
import { ArrowRight, Lock, Shield, Sparkles } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { ParticleField } from '../particles/ParticleField';

export const LoginPage: React.FC = () => {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('admin@aegis-x.local');
  const [password, setPassword] = useState('AegisDemo!2027');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(fullName, email, password);
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="aegis-grid-bg relative flex min-h-screen items-center justify-center overflow-hidden p-4">
      <div className="pointer-events-none absolute inset-0">
        <ParticleField quality="high" />
      </div>

      <div className="relative z-10 grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-2xl border border-cyan-400/25 bg-[#040a18]/80 shadow-2xl backdrop-blur-xl md:grid-cols-5">
        {/* Left brand showcase */}
        <div className="relative flex flex-col justify-between bg-gradient-to-br from-cyan-950/60 via-[#07142b]/80 to-blue-950/50 p-8 md:col-span-3">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/35 bg-cyan-500/10 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-cyan-300">
              <Sparkles className="h-3 w-3" />
              Simulated Sandbox v1.0
            </div>
            <div className="mt-6 flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-400/50 bg-cyan-500/20 shadow-glow">
                <Shield className="h-6 w-6 text-cyan-300" />
              </div>
              <div>
                <h1 className="font-display text-3xl font-bold tracking-[0.12em] text-white">
                  AEGIS<span className="text-cyan-400">-X</span>
                </h1>
                <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-cyan-300/80">
                  Predict · Simulate · Optimize · Protect
                </p>
              </div>
            </div>
            <p className="mt-6 max-w-md text-sm leading-relaxed text-slate-300">
              Autonomous intelligence for predicting, simulating, and preventing cascading failures
              across interconnected Power, Water, Healthcare, Transportation, and Emergency Services.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-3 gap-3 border-t border-cyan-500/20 pt-5 text-center">
            <div>
              <div className="font-display text-xl font-bold text-cyan-300">5</div>
              <div className="text-[11px] text-slate-400">Critical Sectors</div>
            </div>
            <div>
              <div className="font-display text-xl font-bold text-emerald-300">22</div>
              <div className="text-[11px] text-slate-400">Digital Twin Nodes</div>
            </div>
            <div>
              <div className="font-display text-xl font-bold text-violet-300">42</div>
              <div className="text-[11px] text-slate-400">Dependency Links</div>
            </div>
          </div>
        </div>

        {/* Right form */}
        <div className="p-8 md:col-span-2">
          <div className="flex items-center gap-2 text-cyan-300">
            <Lock className="h-4 w-4" />
            <span className="font-mono text-xs font-semibold uppercase tracking-widest">
              {mode === 'login' ? 'Command Access' : 'Create Operator'}
            </span>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'register' && (
              <div>
                <label className="mb-1 block text-xs text-slate-400">Full Name</label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Alex Mercer"
                  className="w-full rounded-lg border border-cyan-500/25 bg-slate-950/70 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs text-slate-400">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-cyan-500/25 bg-slate-950/70 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-400">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-cyan-500/25 bg-slate-950/70 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
              />
            </div>

            {error && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-glow transition hover:from-cyan-400 hover:to-blue-500 disabled:opacity-60"
            >
              {busy ? 'Authenticating...' : mode === 'login' ? 'Enter Command Centre' : 'Register Account'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {mode === 'login' && (
            <div className="mt-4 rounded-lg border border-cyan-500/20 bg-cyan-500/5 p-2.5 text-[11px] text-slate-400">
              <div className="font-mono font-semibold text-cyan-300">Demo Sandbox Accounts (Simulated Data)</div>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span>Admin: admin@aegis-x.local</span>
                <button
                  type="button"
                  onClick={() => {
                    setEmail('admin@aegis-x.local');
                    setPassword('AegisDemo!2027');
                  }}
                  className="text-cyan-400 underline"
                >
                  Fill
                </button>
              </div>
              <div className="mt-0.5 flex items-center justify-between gap-2">
                <span>Analyst: analyst@aegis-x.local</span>
                <button
                  type="button"
                  onClick={() => {
                    setEmail('analyst@aegis-x.local');
                    setPassword('Analyst!2027');
                  }}
                  className="text-cyan-400 underline"
                >
                  Fill
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login');
              setError('');
            }}
            className="mt-4 w-full text-center text-xs text-slate-400 transition hover:text-cyan-300"
          >
            {mode === 'login' ? 'Need an operator account? Register' : 'Already have an account? Sign in'}
          </button>
        </div>
      </div>
    </div>
  );
};
