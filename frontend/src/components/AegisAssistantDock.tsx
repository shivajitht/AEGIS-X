import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Send, Square, Trash2, Volume2, VolumeX } from 'lucide-react';
import { AegisHologram } from '../hologram/AegisHologram';
import { useAI } from '../contexts/AIContext';
import { useSystem } from '../contexts/SystemContext';
import { GlassCard } from './UI';

const QUICK_COMMANDS = [
  'Hello AEGIS',
  'Analyse the infrastructure',
  'Any threats detected?',
  'Run a simulation',
  'Check vulnerabilities',
  'Generate an incident report',
];

export const AegisAssistantDock: React.FC = () => {
  const {
    entityState,
    speechPulse,
    messages,
    listening,
    speaking,
    voiceMuted,
    setVoiceMuted,
    sendCommand,
    startListening,
    stopListening,
    stopSpeaking,
    clearHistory,
  } = useAI();
  const { reducedMotion } = useSystem();
  const [input, setInput] = useState('');
  const logRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [messages]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    const cmd = input;
    setInput('');
    await sendCommand(cmd);
  };

  const stateBadgeColor: Record<string, string> = {
    IDLE: 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200',
    LISTENING: 'border-teal-400/60 bg-teal-500/20 text-teal-200',
    THINKING: 'border-blue-400/60 bg-blue-500/20 text-blue-200',
    SPEAKING: 'border-sky-300/70 bg-sky-500/25 text-white',
    ALERT: 'border-rose-400/70 bg-rose-500/25 text-rose-200',
  };

  return (
    <GlassCard className="relative overflow-hidden border-cyan-400/30 p-0">
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left: 3D Holographic Robotic AI Entity */}
        <div className="relative flex h-[280px] flex-col items-center justify-center border-b border-cyan-500/15 bg-[radial-gradient(ellipse_at_center,rgba(6,182,212,0.16),rgba(2,8,22,0.85)_72%)] lg:col-span-5 lg:h-[340px] lg:border-b-0 lg:border-r">
          <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2">
            <span className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] ${stateBadgeColor[entityState]}`}>
              ● {entityState}
            </span>
          </div>
          <div className="pointer-events-none absolute bottom-2.5 left-0 right-0 text-center font-mono text-[9.5px] uppercase tracking-[0.2em] text-cyan-300/70">
            AEGIS Neural Presence · Drag to rotate
          </div>
          <AegisHologram state={entityState} speechPulse={speechPulse} reducedMotion={reducedMotion} />
        </div>

        {/* Right: Conversational Voice & Command Console */}
        <div className="flex flex-col p-4 lg:col-span-7">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div>
              <div className="font-display text-sm font-bold tracking-wide text-white">
                AEGIS Conversational Command Core
              </div>
              <div className="text-[11px] text-slate-400">
                Real backend voice & text execution · Original procedural AI audio
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {speaking && (
                <button
                  onClick={stopSpeaking}
                  className="flex items-center gap-1 rounded-md border border-amber-400/40 bg-amber-500/15 px-2 py-1 font-mono text-[10px] text-amber-200 hover:bg-amber-500/25"
                  title="Interrupt AI speech"
                >
                  <Square className="h-3 w-3" />
                  Stop
                </button>
              )}
              <button
                onClick={() => setVoiceMuted(!voiceMuted)}
                className="rounded-md border border-slate-700 bg-slate-900/70 p-1.5 text-slate-300 hover:text-white"
                title={voiceMuted ? 'Unmute AI voice' : 'Mute AI voice'}
              >
                {voiceMuted ? <VolumeX className="h-3.5 w-3.5 text-slate-500" /> : <Volume2 className="h-3.5 w-3.5 text-cyan-300" />}
              </button>
              <button
                onClick={clearHistory}
                className="rounded-md border border-slate-700 bg-slate-900/70 p-1.5 text-slate-400 hover:text-white"
                title="Clear conversation"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Conversation log */}
          <div
            ref={logRef}
            className="mb-3 h-[155px] space-y-2 overflow-y-auto rounded-lg border border-cyan-500/15 bg-slate-950/60 p-3"
          >
            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[88%] rounded-lg px-3 py-1.5 text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'border border-cyan-400/35 bg-cyan-500/15 text-cyan-100'
                      : m.alert
                      ? 'border border-rose-400/45 bg-rose-950/50 text-rose-100'
                      : 'border border-slate-700/80 bg-slate-900/85 text-slate-200'
                  }`}
                >
                  <div>{m.text}</div>
                  <div className="mt-1 flex items-center justify-between gap-3 font-mono text-[9px] uppercase text-slate-400">
                    <span>{m.actionTaken || (m.role === 'user' ? 'Directive' : 'AEGIS')}</span>
                    <span>{m.timestamp}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Quick directive chips */}
          <div className="mb-2.5 flex flex-wrap gap-1.5">
            {QUICK_COMMANDS.map((cmd) => (
              <button
                key={cmd}
                onClick={() => sendCommand(cmd)}
                className="rounded-full border border-cyan-500/25 bg-cyan-500/5 px-2.5 py-0.5 text-[10.5px] text-cyan-200 transition hover:border-cyan-400/60 hover:bg-cyan-500/15"
              >
                {cmd}
              </button>
            ))}
          </div>

          {/* Voice + Text Input Bar */}
          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <button
              type="button"
              onClick={listening ? stopListening : startListening}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition ${
                listening
                  ? 'border-teal-300 bg-teal-500/30 text-white shadow-glow animate-pulse'
                  : 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'
              }`}
              title={listening ? 'Stop listening' : 'Activate voice command'}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={listening ? 'Listening for directive...' : 'Ask AEGIS: "Analyse the infrastructure" or "Run a simulation"...'}
              className="h-9 flex-1 rounded-lg border border-cyan-500/25 bg-slate-950/75 px-3 text-xs text-white placeholder-slate-500 outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              className="flex h-9 items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 px-3.5 text-xs font-semibold text-white shadow-glow transition hover:from-cyan-400 hover:to-blue-500"
            >
              <Send className="h-3.5 w-3.5" />
              Send
            </button>
          </form>
        </div>
      </div>
    </GlassCard>
  );
};
