import React, { useState } from 'react';
import {
  X,
  Monitor,
  ExternalLink,
  Copy,
  Radio,
  AlertTriangle,
  CheckCircle2,
  Play,
  Pause,
  RotateCcw,
  Plus,
  Trash2,
  Star,
  Check,
  Clock,
  Tv,
  Globe,
} from 'lucide-react';
import {
  computeTimerDisplay,
  formatDurationMMSS,
  makeStageNote,
} from '../engines/stageSync';
import type {
  DesktopDisplayInfo,
  NdiStatusInfo,
  OutputStatus,
  StageDisplayState,
  StageNote,
} from '../types/app';

interface OutputsModalProps {
  open: boolean;
  initialTab?: 'outputs' | 'stage';
  onClose: () => void;
  displays: DesktopDisplayInfo[];
  projectionOn: boolean;
  screenOn: boolean;
  ndiStatus: NdiStatusInfo | null;
  ndiLoading: boolean;
  stageState: StageDisplayState;
  onUpdateStage: (next: StageDisplayState) => void;
  onOpenCongregation: (displayId?: number) => void;
  onOpenStage: () => void;
  onRefreshNdi: () => void;
  notify: (msg: string, kind?: 'success' | 'error' | 'info') => void;
}

const STATUS_BADGE: Record<OutputStatus, { label: string; cls: string }> = {
  connected: { label: 'Connected', cls: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300' },
  disconnected: { label: 'Disconnected', cls: 'border-slate-500/40 bg-slate-500/10 text-slate-300' },
  'not-configured': { label: 'Not configured', cls: 'border-amber-400/40 bg-amber-400/10 text-amber-200' },
  error: { label: 'Error', cls: 'border-red-500/45 bg-red-500/15 text-red-200' },
};

export const OutputsModal: React.FC<OutputsModalProps> = ({
  open,
  initialTab = 'outputs',
  onClose,
  displays,
  projectionOn,
  screenOn,
  ndiStatus,
  ndiLoading,
  stageState,
  onUpdateStage,
  onOpenCongregation,
  onOpenStage,
  onRefreshNdi,
  notify,
}) => {
  const [tab, setTab] = useState<'outputs' | 'stage'>(initialTab);
  const [noteInput, setNoteInput] = useState('');
  const [noteHighlight, setNoteHighlight] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteText, setEditingNoteText] = useState('');

  React.useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  if (!open) return null;

  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  const congregationUrl = `${baseUrl}#/output`;
  const stageUrl = `${baseUrl}#/stage`;

  const copyUrl = async (url: string, label: string) => {
    try {
      await navigator.clipboard.writeText(url);
      notify(`Copied ${label} URL.`, 'success');
    } catch {
      notify(url, 'info');
    }
  };

  const { config, timer, notes } = stageState;
  const tInfo = computeTimerDisplay(timer);
  const durMin = Math.max(1, Math.round(timer.durationSec / 60));

  const setConfig = (patch: Partial<StageDisplayState['config']>) =>
    onUpdateStage({ ...stageState, config: { ...config, ...patch } });

  const setTimer = (patch: Partial<StageDisplayState['timer']>) =>
    onUpdateStage({ ...stageState, timer: { ...timer, ...patch } });

  const handleTimerStartPause = () => {
    if (timer.running) {
      setTimer({ running: false, elapsedSec: tInfo.elapsedSec, startedAtMs: null });
    } else {
      setTimer({ running: true, startedAtMs: Date.now() });
    }
  };

  const handleTimerReset = () =>
    setTimer({ running: false, elapsedSec: 0, startedAtMs: null });

  const addNote = (e: React.FormEvent) => {
    e.preventDefault();
    const txt = noteInput.trim();
    if (!txt) return;
    const next = makeStageNote(txt, 'operator', noteHighlight);
    onUpdateStage({ ...stageState, notes: [next, ...notes] });
    setNoteInput('');
    setNoteHighlight(false);
  };

  const updateNote = (id: string, patch: Partial<StageNote>) => {
    onUpdateStage({
      ...stageState,
      notes: notes.map((n) =>
        n.id === id ? { ...n, ...patch, updatedAt: new Date().toISOString() } : n
      ),
    });
  };

  const deleteNote = (id: string) => {
    onUpdateStage({ ...stageState, notes: notes.filter((n) => n.id !== id) });
  };

  const congStatus: OutputStatus = !screenOn ? 'disconnected' : projectionOn ? 'connected' : 'disconnected';
  const ndiBadge = STATUS_BADGE[ndiStatus?.status || 'not-configured'];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Screen Outputs and Stage Display"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-charcoal-600 bg-charcoal-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-charcoal-750 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-300">
              <Monitor className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">Outputs &amp; Stage Display</h2>
              <p className="text-[11px] text-slate-400">
                Separate congregation output, private preacher stage monitor, external displays &amp; NDI status.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close outputs modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-charcoal-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-charcoal-750 bg-charcoal-950/60 px-5 py-2">
          <button
            type="button"
            onClick={() => setTab('outputs')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
              tab === 'outputs' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Screen Outputs &amp; NDI
          </button>
          <button
            type="button"
            onClick={() => setTab('stage')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
              tab === 'stage' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Stage Timer, Layout &amp; Notes ({notes.length})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === 'outputs' ? (
            <>
              {/* A. Congregation Display */}
              <div className="rounded-xl border border-charcoal-700 bg-charcoal-850 p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Tv className="h-4 w-4 text-emerald-400" />
                    <span className="text-sm font-semibold text-white">Congregation Display</span>
                    <span className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-semibold ${STATUS_BADGE[congStatus].cls}`}>
                      {projectionOn && screenOn ? 'Connected' : !screenOn ? 'Screen OFF' : 'Standby'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => copyUrl(congregationUrl, 'Congregation')}
                      className="inline-flex items-center gap-1 rounded-lg border border-charcoal-600 bg-charcoal-900 px-2.5 py-1 text-[11px] text-slate-300 hover:text-white"
                    >
                      <Copy className="h-3 w-3" />
                      Copy URL
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenCongregation()}
                      className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-accent-blue to-purple-600 px-3 py-1 text-[11px] font-semibold text-white hover:brightness-110"
                    >
                      <ExternalLink className="h-3 w-3" />
                      Open Projector
                    </button>
                  </div>
                </div>
                <p className="text-[11.5px] text-slate-400">
                  Main projector/browser output (<code className="font-mono text-indigo-300">/#/output</code>). Displays approved Bible scriptures only — completely isolated from private stage notes, clocks, and timers.
                </p>
              </div>

              {/* B. Stage Display */}
              <div className="rounded-xl border border-amber-400/30 bg-amber-500/[0.04] p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-amber-300" />
                    <span className="text-sm font-semibold text-white">Stage Display (Private)</span>
                    <span className="rounded-full border border-amber-400/40 bg-amber-400/15 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-amber-200">
                      Stage Only
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => copyUrl(stageUrl, 'Stage Display')}
                      className="inline-flex items-center gap-1 rounded-lg border border-charcoal-600 bg-charcoal-900 px-2.5 py-1 text-[11px] text-slate-300 hover:text-white"
                    >
                      <Copy className="h-3 w-3" />
                      Copy URL
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('stage')}
                      className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-medium text-amber-100 hover:bg-amber-500/25"
                    >
                      Manage Notes &amp; Timer
                    </button>
                    <button
                      type="button"
                      onClick={onOpenStage}
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-amber-500"
                    >
                      <ExternalLink className="h-3 w-3" />
                      Open Stage
                    </button>
                  </div>
                </div>
                <p className="text-[11.5px] text-slate-300">
                  Preacher &amp; worship leader monitor (<code className="font-mono text-amber-200">/#/stage</code>) with Clock, Countdown/Count-up Timer, Current &amp; Upcoming Scripture, and Private Stage Notes.
                </p>
              </div>

              {/* C. External Displays / Extended Monitors */}
              <div className="rounded-xl border border-charcoal-700 bg-charcoal-850 p-4 space-y-2.5">
                <div className="flex items-center gap-2">
                  <Globe className="h-4 w-4 text-sky-400" />
                  <span className="text-sm font-semibold text-white">External Monitors &amp; Browser Output</span>
                </div>
                {displays.length > 0 ? (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {displays.map((d) => (
                      <div
                        key={d.id}
                        className="flex items-center justify-between rounded-lg border border-charcoal-700 bg-charcoal-950 px-3 py-2 text-xs"
                      >
                        <div>
                          <div className="font-medium text-white">
                            {d.label || `Display ${d.id}`} {d.isPrimary ? '(Primary)' : '(Extended)'}
                          </div>
                          <div className="font-mono text-[10px] text-slate-400">
                            {d.bounds.width}×{d.bounds.height}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenCongregation(d.id)}
                          className="rounded border border-indigo-400/40 bg-indigo-500/15 px-2 py-1 text-[10.5px] text-indigo-200 hover:bg-indigo-500/25"
                        >
                          Send Here
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11.5px] text-slate-400 leading-relaxed">
                    In a standard web browser, click <strong>Open Projector</strong> or <strong>Open Stage</strong>, drag each window to your HDMI projector or stage monitor, and double-click to enter fullscreen. For automatic OS multi-display assignment, launch the native Electron desktop app (<strong>Desktop Kit</strong>).
                  </p>
                )}
              </div>

              {/* D. Real NDI Output Status (NO FAKE STREAM) */}
              <div className="rounded-xl border border-charcoal-700 bg-charcoal-850 p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Radio className="h-4 w-4 text-purple-400" />
                    <span className="text-sm font-semibold text-white">NDI Output</span>
                    <span className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-semibold ${ndiBadge.cls}`}>
                      {ndiBadge.label}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={ndiLoading}
                    onClick={onRefreshNdi}
                    className="rounded-lg border border-charcoal-600 bg-charcoal-900 px-2.5 py-1 text-[11px] text-slate-300 hover:text-white disabled:opacity-50"
                  >
                    {ndiLoading ? 'Checking…' : 'Re-check Runtime'}
                  </button>
                </div>

                {ndiStatus?.available ? (
                  <div className="flex items-start gap-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-400" />
                    <span>{ndiStatus.summary}</span>
                  </div>
                ) : (
                  <div className="space-y-2 rounded-lg border border-amber-400/30 bg-amber-500/[0.06] p-3 text-[11.5px] text-amber-100">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-300" />
                      <span>
                        {ndiStatus?.summary ||
                          'NDI requires native NDI Runtime/SDK libraries installed on the host laptop. No fake NDI stream is shown.'}
                      </span>
                    </div>
                    <ul className="list-disc pl-6 space-y-1 text-[11px] text-amber-200/85">
                      {(ndiStatus?.installSteps || [
                        'Install NDI 6 Tools / Runtime from https://ndi.video/tools/.',
                        'Install the Node.js native binding (`npm install grandiose`) inside the ChurchFlow AI desktop/server environment.',
                        'Restart ChurchFlow AI — Congregation Display, Stage Display, and projector outputs work normally without NDI.',
                      ]).map((st) => (
                        <li key={st}>{st}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              {/* Stage Display Layout Toggles */}
              <div className="rounded-xl border border-charcoal-700 bg-charcoal-850 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                    Stage Screen Elements
                  </span>
                  <button
                    type="button"
                    onClick={onOpenStage}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-500"
                  >
                    <ExternalLink className="h-3 w-3" />
                    Open Stage Window
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 text-xs">
                  {(
                    [
                      ['showClock', 'Clock'],
                      ['showTimer', 'Timer'],
                      ['showCurrentRef', 'Current Reference'],
                      ['showCurrentText', 'Current Text'],
                      ['showUpcoming', 'Up Next'],
                      ['showNotes', 'Private Notes'],
                    ] as const
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className="flex cursor-pointer items-center gap-2 rounded-lg border border-charcoal-700 bg-charcoal-950 px-2.5 py-1.5 text-slate-200"
                    >
                      <input
                        type="checkbox"
                        checked={config[key]}
                        onChange={(e) => setConfig({ [key]: e.target.checked })}
                        className="accent-indigo-500"
                      />
                      {label}
                    </label>
                  ))}
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-400">Clock format:</span>
                  {(['12h', '24h'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setConfig({ clockFormat: fmt })}
                      className={`rounded-md border px-2.5 py-1 font-mono text-[11px] ${
                        config.clockFormat === fmt
                          ? 'border-indigo-500 bg-indigo-600 text-white'
                          : 'border-charcoal-600 bg-charcoal-950 text-slate-300'
                      }`}
                    >
                      {fmt.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              {/* Stage Timer Controls */}
              <div className="rounded-xl border border-charcoal-700 bg-charcoal-850 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="block text-xs font-semibold uppercase tracking-wider text-slate-200">
                      Stage Timer
                    </span>
                    <span className="font-mono text-2xl font-bold text-emerald-300 tabular-nums">
                      {tInfo.overtime ? '+' : ''}
                      {formatDurationMMSS(tInfo.displaySec)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleTimerStartPause}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white ${
                        timer.running ? 'bg-amber-600 hover:bg-amber-500' : 'bg-emerald-600 hover:bg-emerald-500'
                      }`}
                    >
                      {timer.running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      {timer.running ? 'Pause' : timer.elapsedSec > 0 ? 'Resume' : 'Start'}
                    </button>
                    <button
                      type="button"
                      onClick={handleTimerReset}
                      className="inline-flex items-center gap-1 rounded-lg border border-charcoal-600 bg-charcoal-900 px-3 py-1.5 text-xs text-slate-200 hover:text-white"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
                  <label className="space-y-1">
                    <span className="block font-mono text-[10px] uppercase text-slate-400">Mode</span>
                    <select
                      value={timer.mode}
                      onChange={(e) =>
                        setTimer({
                          mode: e.target.value as 'countdown' | 'countup',
                          running: false,
                          elapsedSec: 0,
                          startedAtMs: null,
                        })
                      }
                      className="w-full rounded-lg border border-charcoal-600 bg-charcoal-950 px-2 py-1.5 text-white"
                    >
                      <option value="countdown">Countdown</option>
                      <option value="countup">Count-up</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="block font-mono text-[10px] uppercase text-slate-400">Duration (min)</span>
                    <input
                      type="number"
                      min={1}
                      max={240}
                      value={durMin}
                      onChange={(e) => {
                        const mins = Math.max(1, Math.min(240, Number(e.target.value) || 1));
                        setTimer({ durationSec: mins * 60, elapsedSec: 0, running: false, startedAtMs: null });
                      }}
                      className="w-full rounded-lg border border-charcoal-600 bg-charcoal-950 px-2 py-1.5 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="block font-mono text-[10px] uppercase text-amber-300">Warn 1 (min)</span>
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={Math.max(1, Math.round(timer.warn1Sec / 60))}
                      onChange={(e) => setTimer({ warn1Sec: Math.max(1, Number(e.target.value) || 5) * 60 })}
                      className="w-full rounded-lg border border-charcoal-600 bg-charcoal-950 px-2 py-1.5 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="block font-mono text-[10px] uppercase text-red-300">Warn 2 (min)</span>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={Math.max(1, Math.round(timer.warn2Sec / 60))}
                      onChange={(e) => setTimer({ warn2Sec: Math.max(1, Number(e.target.value) || 1) * 60 })}
                      className="w-full rounded-lg border border-charcoal-600 bg-charcoal-950 px-2 py-1.5 text-white"
                    />
                  </label>
                </div>
              </div>

              {/* Private Stage Notes Editor */}
              <div className="rounded-xl border border-amber-400/30 bg-amber-500/[0.04] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-amber-200">
                    Private Stage Notes (Never Shown to Congregation)
                  </span>
                  <span className="font-mono text-[10px] text-amber-300">{notes.length} note{notes.length === 1 ? '' : 's'}</span>
                </div>

                <form onSubmit={addNote} className="space-y-2">
                  <input
                    type="text"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="e.g. You have 5 minutes remaining · Remember upcoming announcement…"
                    className="w-full rounded-lg border border-charcoal-600 bg-charcoal-950 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex items-center gap-1.5 text-xs text-amber-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={noteHighlight}
                        onChange={(e) => setNoteHighlight(e.target.checked)}
                        className="accent-amber-400"
                      />
                      Highlight as important
                    </label>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-500"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Stage Note
                    </button>
                  </div>
                </form>

                {notes.length > 0 && (
                  <div className="space-y-2 max-h-56 overflow-y-auto">
                    {notes.map((n) => (
                      <div
                        key={n.id}
                        className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                          n.completed
                            ? 'border-charcoal-750 bg-charcoal-950/50 text-slate-500 line-through'
                            : n.highlighted
                              ? 'border-amber-400/60 bg-amber-400/15 text-amber-50'
                              : 'border-charcoal-700 bg-charcoal-950 text-slate-200'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => updateNote(n.id, { completed: !n.completed })}
                          title="Mark completed"
                          className={`mt-0.5 rounded p-0.5 ${n.completed ? 'text-emerald-400' : 'text-slate-400 hover:text-emerald-300'}`}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        {editingNoteId === n.id ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (editingNoteText.trim()) updateNote(n.id, { text: editingNoteText.trim() });
                              setEditingNoteId(null);
                            }}
                            className="flex flex-1 gap-1.5"
                          >
                            <input
                              value={editingNoteText}
                              onChange={(e) => setEditingNoteText(e.target.value)}
                              className="flex-1 rounded border border-indigo-400 bg-charcoal-900 px-2 py-0.5 text-xs text-white"
                              autoFocus
                            />
                            <button type="submit" className="rounded bg-indigo-600 px-2 py-0.5 text-[10px] text-white">
                              Save
                            </button>
                          </form>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNoteId(n.id);
                              setEditingNoteText(n.text);
                            }}
                            className="flex-1 text-left break-words"
                            title="Click to edit note"
                          >
                            {n.text}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => updateNote(n.id, { highlighted: !n.highlighted })}
                          title="Highlight note"
                          className={`rounded p-0.5 ${n.highlighted ? 'text-amber-300' : 'text-slate-500 hover:text-amber-300'}`}
                        >
                          <Star className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteNote(n.id)}
                          title="Delete note"
                          className="rounded p-0.5 text-slate-500 hover:text-red-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
