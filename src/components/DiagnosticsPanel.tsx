import React, { useEffect, useState } from 'react';
import { Activity, Trash2, ShieldCheck } from 'lucide-react';
import {
  clearDiagnosticLogs,
  getDiagnosticLogs,
  isDiagnosticLoggingEnabled,
  setDiagnosticLoggingEnabled,
  subscribeDiagnostics,
  type DiagnosticLogEntry,
} from '../services/diagnostics';

export interface SystemDiagnosticSnapshot {
  audioInput: string;
  audioActive: boolean;
  speechEngine: string;
  aiStatusText: string;
  bibleDbText: string;
  projectorStatusText: string;
  remoteHostText: string;
}

interface DiagnosticsPanelProps {
  snapshot: SystemDiagnosticSnapshot;
}

export const DiagnosticsPanel: React.FC<DiagnosticsPanelProps> = ({ snapshot }) => {
  const [logs, setLogs] = useState<DiagnosticLogEntry[]>(() => getDiagnosticLogs());
  const [enabled, setEnabled] = useState<boolean>(() => isDiagnosticLoggingEnabled());
  const [micPerm, setMicPerm] = useState<string>('checking…');

  useEffect(() => {
    const unsub = subscribeDiagnostics(() => {
      setLogs(getDiagnosticLogs());
      setEnabled(isDiagnosticLoggingEnabled());
    });
    if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'microphone' as PermissionName })
        .then((res) => {
          setMicPerm(res.state);
          res.onchange = () => setMicPerm(res.state);
        })
        .catch(() => setMicPerm('browser-managed'));
    } else {
      setMicPerm('browser-managed');
    }
    return unsub;
  }, []);

  const rows: Array<[string, string]> = [
    ['Audio Input', snapshot.audioInput],
    ['Audio Status', snapshot.audioActive ? 'Listening / Active' : 'Standby'],
    ['Mic Permission', micPerm],
    ['Speech Engine', snapshot.speechEngine],
    ['Bible Correction', 'Active (66 books + phonetic)'],
    ['AI Model', snapshot.aiStatusText],
    ['Bible Database', snapshot.bibleDbText],
    ['Projector Output', snapshot.projectorStatusText],
    ['Remote Host', snapshot.remoteHostText],
  ];

  return (
    <div className="rounded-xl border border-charcoal-750 bg-charcoal-950/60 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-sky-400" />
          <h3 className="text-xs font-semibold text-white">Diagnostics &amp; Recognition Log</h3>
        </div>
        <div className="flex items-center gap-2 text-[10.5px]">
          <label className="flex cursor-pointer items-center gap-1 text-slate-300">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setDiagnosticLoggingEnabled(e.target.checked)}
              className="accent-indigo-500"
            />
            Log session events
          </label>
          <button
            type="button"
            onClick={clearDiagnosticLogs}
            className="inline-flex items-center gap-1 rounded border border-charcoal-600 bg-charcoal-900 px-2 py-0.5 text-slate-300 hover:text-white"
          >
            <Trash2 className="h-3 w-3" />
            Clear
          </button>
        </div>
      </div>

      {/* Live status matrix */}
      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
        {rows.map(([k, v]) => (
          <div key={k} className="rounded-lg border border-charcoal-800 bg-charcoal-900 px-2.5 py-1.5">
            <div className="font-mono text-[9.5px] uppercase text-slate-500">{k}</div>
            <div className="truncate text-[11px] font-medium text-slate-200" title={v}>
              {v}
            </div>
          </div>
        ))}
      </div>

      <p className="flex items-center gap-1.5 text-[10.5px] text-slate-400">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
        Privacy: Diagnostic logs stay strictly in local browser memory for this session. Raw sermon audio is never stored or uploaded.
      </p>

      {/* Scrollable log */}
      <div className="max-h-44 overflow-y-auto rounded-lg border border-charcoal-800 bg-charcoal-950 divide-y divide-charcoal-800/70">
        {logs.length === 0 ? (
          <div className="p-3 text-center text-[11px] text-slate-500">
            No recognition events recorded yet. Speak or analyze a sentence to inspect raw vs corrected transcripts.
          </div>
        ) : (
          logs.map((entry) => (
            <div key={entry.id} className="p-2 text-[10.5px] space-y-0.5">
              <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[9.5px]">
                <span className="text-slate-500">{entry.timestamp}</span>
                <span
                  className={`rounded px-1.5 py-0.5 font-semibold uppercase ${
                    entry.outcome === 'executed'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : entry.outcome === 'suggested'
                        ? 'bg-amber-400/20 text-amber-200'
                        : entry.outcome === 'error'
                          ? 'bg-red-500/20 text-red-300'
                          : 'bg-charcoal-800 text-slate-300'
                  }`}
                >
                  {entry.outcome}
                  {entry.confidence !== undefined ? ` · ${entry.confidence}%` : ''}
                </span>
              </div>
              <div className="text-slate-300">
                <span className="text-slate-500">Raw:</span> {entry.originalTranscript}
              </div>
              {entry.correctedTranscript !== entry.originalTranscript && (
                <div className="text-amber-200">
                  <span className="text-amber-400/80">Corrected:</span> {entry.correctedTranscript}
                </div>
              )}
              {(entry.detectedReference || entry.detectedCommand || entry.error) && (
                <div className="font-mono text-[10px] text-indigo-300">
                  {entry.detectedReference ? `Ref: ${entry.detectedReference} ` : ''}
                  {entry.detectedCommand ? `Cmd: ${entry.detectedCommand} ` : ''}
                  {entry.error ? `Error: ${entry.error}` : ''}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
