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
  CopyPlus,
  Pin,
  Maximize2,
} from 'lucide-react';
import {
  computeTimerDisplay,
  formatDurationMMSS,
  makeStageNote,
} from '../engines/stageSync';
import {
  ASPECT_PRESETS,
  createNewOutputConfig,
  formatOutputDimensions,
  getEffectiveOutputDimensions,
} from '../services/outputsStore';
import { SlideCanvas } from './SlideCanvas';
import type {
  DesktopDisplayInfo,
  LiveOutputState,
  NdiStatusInfo,
  OutputFitMode,
  OutputMode,
  OutputOrientation,
  OutputScreenConfig,
  OutputSizeMode,
  OutputStatus,
  OutputType,
  ScriptureTheme,
  StageDisplayState,
  StageNote,
} from '../types/app';

interface OutputsModalProps {
  open: boolean;
  initialTab?: 'outputs' | 'stage';
  onClose: () => void;
  displays: DesktopDisplayInfo[];
  outputs: OutputScreenConfig[];
  onUpdateOutputs: (next: OutputScreenConfig[]) => void;
  liveScripture: LiveOutputState['scripture'];
  stagedScripture: LiveOutputState['scripture'];
  activeTheme: ScriptureTheme;
  projectionOn: boolean;
  screenOn: boolean;
  ndiStatus: NdiStatusInfo | null;
  ndiLoading: boolean;
  stageState: StageDisplayState;
  onUpdateStage: (next: StageDisplayState) => void;
  onOpenOutput: (cfg: OutputScreenConfig) => void;
  onCloseOutput: (outputId: string) => void;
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
  outputs,
  onUpdateOutputs,
  liveScripture,
  stagedScripture,
  activeTheme,
  projectionOn,
  screenOn,
  ndiStatus,
  ndiLoading,
  stageState,
  onUpdateStage,
  onOpenOutput,
  onCloseOutput,
  onOpenCongregation,
  onOpenStage,
  onRefreshNdi,
  notify,
}) => {
  const [tab, setTab] = useState<'outputs' | 'stage'>(initialTab);
  const [selectedOutputId, setSelectedOutputId] = useState<string>(outputs[0]?.id || 'main-projector');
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
              {/* Multi-Output Management List & Custom Sizing */}
              {(() => {
                const activeOut = outputs.find((o) => o.id === selectedOutputId) || outputs[0];
                const patchOut = (id: string, patch: Partial<OutputScreenConfig>) =>
                  onUpdateOutputs(outputs.map((o) => (o.id === id ? { ...o, ...patch } : o)));
                const addOut = () => {
                  const created = createNewOutputConfig(
                    { name: `Projector ${outputs.length + 1}`, mode: 'duplicate', type: 'secondary' },
                    outputs.length + 1
                  );
                  onUpdateOutputs([...outputs, created]);
                  setSelectedOutputId(created.id);
                  notify(`Added "${created.name}".`, 'success');
                };
                const dupOut = (src: OutputScreenConfig) => {
                  const created = createNewOutputConfig(
                    { ...src, name: `${src.name} (Copy)`, duplicateOfId: src.id },
                    outputs.length + 1
                  );
                  onUpdateOutputs([...outputs, created]);
                  setSelectedOutputId(created.id);
                  notify(`Duplicated "${src.name}".`, 'success');
                };
                const removeOut = (id: string) => {
                  if (outputs.length <= 1) return;
                  onCloseOutput(id);
                  const next = outputs.filter((o) => o.id !== id);
                  onUpdateOutputs(next);
                  setSelectedOutputId(next[0].id);
                  notify('Removed output screen.', 'info');
                };
                const eff = activeOut ? getEffectiveOutputDimensions(activeOut) : { w: 16, h: 9 };
                const previewScripture =
                  activeOut?.mode === 'independent' && activeOut.independentScripture
                    ? activeOut.independentScripture
                    : liveScripture || stagedScripture;

                return (
                  <div className="space-y-4">
                    <div className="rounded-xl border border-charcoal-700 bg-charcoal-850 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <Tv className="h-4 w-4 text-emerald-400" />
                            <span className="text-sm font-semibold text-white">
                              Multiple Screen Outputs ({outputs.length})
                            </span>
                            <span className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-semibold ${STATUS_BADGE[congStatus].cls}`}>
                              {projectionOn && screenOn ? 'Projection ON' : !screenOn ? 'Screen OFF' : 'Standby'}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            Configure simultaneous congregation projectors, duplicates, independent screens, portrait/ultrawide LED walls, and private stage monitors.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={addOut}
                          className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-indigo-500"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add Output
                        </button>
                      </div>

                      {/* Output cards list */}
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {outputs.map((o) => {
                          const isSel = activeOut?.id === o.id;
                          const isStage = o.mode === 'stage' || o.type === 'stage';
                          const outUrl = isStage ? stageUrl : `${baseUrl}#/output?outputId=${encodeURIComponent(o.id)}`;
                          return (
                            <div
                              key={o.id}
                              onClick={() => setSelectedOutputId(o.id)}
                              className={`cursor-pointer rounded-xl border p-3 transition-colors space-y-2 ${
                                isSel
                                  ? 'border-indigo-400 bg-indigo-500/10'
                                  : 'border-charcoal-700 bg-charcoal-950 hover:border-charcoal-600'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="truncate text-xs font-semibold text-white">{o.name}</span>
                                    <span
                                      className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase ${
                                        isStage
                                          ? 'border-amber-400/45 bg-amber-400/15 text-amber-200'
                                          : o.mode === 'independent'
                                            ? 'border-purple-400/45 bg-purple-400/15 text-purple-200'
                                            : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                                      }`}
                                    >
                                      {o.mode}
                                    </span>
                                  </div>
                                  <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                                    {formatOutputDimensions(o)} · {o.orientation} · {o.fitMode}
                                    {o.alwaysOnTop ? ' · Top' : ''}
                                  </div>
                                </div>
                                <input
                                  type="checkbox"
                                  aria-label={`Enable ${o.name}`}
                                  checked={o.enabled}
                                  onClick={(e) => e.stopPropagation()}
                                  onChange={(e) => patchOut(o.id, { enabled: e.target.checked })}
                                  className="mt-0.5 accent-emerald-500"
                                />
                              </div>

                              <div className="flex flex-wrap items-center gap-1">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onOpenOutput(o);
                                  }}
                                  className="inline-flex items-center gap-1 rounded bg-indigo-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-indigo-500"
                                >
                                  <ExternalLink className="h-2.5 w-2.5" />
                                  Open
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    copyUrl(outUrl, o.name);
                                  }}
                                  className="inline-flex items-center gap-1 rounded border border-charcoal-600 bg-charcoal-900 px-1.5 py-0.5 text-[10px] text-slate-300 hover:text-white"
                                >
                                  <Copy className="h-2.5 w-2.5" />
                                  URL
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    dupOut(o);
                                  }}
                                  className="inline-flex items-center gap-1 rounded border border-charcoal-600 bg-charcoal-900 px-1.5 py-0.5 text-[10px] text-slate-300 hover:text-white"
                                  title="Duplicate output"
                                >
                                  <CopyPlus className="h-2.5 w-2.5" />
                                  Dup
                                </button>
                                {outputs.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      removeOut(o.id);
                                    }}
                                    aria-label={`Remove ${o.name}`}
                                    className="ml-auto rounded border border-red-500/35 bg-red-500/10 p-1 text-red-300 hover:bg-red-500/20"
                                  >
                                    <Trash2 className="h-2.5 w-2.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Selected Output Configuration & Live Aspect Preview */}
                    {activeOut && (
                      <div className="rounded-xl border border-charcoal-700 bg-charcoal-850 p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
                            Configure: {activeOut.name}
                          </span>
                          <span className="font-mono text-[10px] text-slate-400">
                            Effective {eff.w} × {eff.h} ({(eff.w / eff.h).toFixed(2)}:1)
                          </span>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                          <div>
                            <label className="mb-1 block text-[10.5px] text-slate-400">Output Name</label>
                            <input
                              type="text"
                              aria-label="Output Name"
                              value={activeOut.name}
                              onChange={(e) => patchOut(activeOut.id, { name: e.target.value })}
                              className="w-full rounded-lg border border-charcoal-600 bg-charcoal-950 px-2.5 py-1.5 text-xs text-white"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[10.5px] text-slate-400">Output Type</label>
                            <select
                              aria-label="Output Type"
                              value={activeOut.type}
                              onChange={(e) => {
                                const t = e.target.value as OutputType;
                                patchOut(activeOut.id, {
                                  type: t,
                                  mode: t === 'stage' ? 'stage' : activeOut.mode === 'stage' ? 'congregation' : activeOut.mode,
                                });
                              }}
                              className="w-full rounded-lg border border-charcoal-600 bg-charcoal-950 px-2.5 py-1.5 text-xs text-white"
                            >
                              <option value="congregation">Main Congregation Projector</option>
                              <option value="secondary">Secondary Projector</option>
                              <option value="stage">Stage Display (Private)</option>
                              <option value="external">External Monitor / LED Wall</option>
                              <option value="ndi">NDI Output (Requires Runtime)</option>
                            </select>
                          </div>
                          <div>
                            <label className="mb-1 block text-[10.5px] text-slate-400">Output Mode</label>
                            <select
                              aria-label="Output Mode"
                              value={activeOut.mode}
                              onChange={(e) => patchOut(activeOut.id, { mode: e.target.value as OutputMode })}
                              className="w-full rounded-lg border border-charcoal-600 bg-charcoal-950 px-2.5 py-1.5 text-xs text-white"
                            >
                              <option value="congregation">Congregation Output</option>
                              <option value="duplicate">Duplicate Main Output</option>
                              <option value="independent">Independent Output</option>
                              <option value="stage">Stage Output (Private Notes)</option>
                            </select>
                          </div>
                        </div>

                        {activeOut.mode === 'independent' && (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-purple-400/35 bg-purple-500/10 px-3 py-2 text-[11px]">
                            <span className="text-purple-100">
                              Assigned scripture:{' '}
                              <strong>{activeOut.independentScripture?.reference || 'None (follows main until assigned)'}</strong>
                            </span>
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                disabled={!stagedScripture && !liveScripture}
                                onClick={() => {
                                  const s = stagedScripture || liveScripture;
                                  if (s) {
                                    patchOut(activeOut.id, { independentScripture: s });
                                    notify(`Assigned ${s.reference} to ${activeOut.name}.`, 'success');
                                  }
                                }}
                                className="rounded bg-purple-600 px-2.5 py-1 font-semibold text-white hover:bg-purple-500 disabled:opacity-40"
                              >
                                Assign Current Scripture
                              </button>
                              {activeOut.independentScripture && (
                                <button
                                  type="button"
                                  onClick={() => patchOut(activeOut.id, { independentScripture: null })}
                                  className="rounded border border-purple-400/40 px-2 py-1 text-purple-200"
                                >
                                  Clear
                                </button>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Custom Dimensions & Aspect Ratio */}
                        <div className="rounded-lg border border-charcoal-700 bg-charcoal-950/70 p-3 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                              Custom Screen Size &amp; Aspect Ratio
                            </span>
                            <div className="flex flex-wrap gap-1">
                              {ASPECT_PRESETS.slice(0, 6).map((p) => (
                                <button
                                  key={p.label}
                                  type="button"
                                  onClick={() =>
                                    patchOut(activeOut.id, {
                                      sizeMode: p.sizeMode,
                                      width: p.width,
                                      height: p.height,
                                      orientation: p.orientation,
                                    })
                                  }
                                  className={`rounded border px-1.5 py-0.5 font-mono text-[9.5px] ${
                                    activeOut.width === p.width && activeOut.height === p.height && activeOut.orientation === p.orientation
                                      ? 'border-indigo-400 bg-indigo-500/20 text-white'
                                      : 'border-charcoal-700 bg-charcoal-900 text-slate-400 hover:text-white'
                                  }`}
                                >
                                  {p.width}×{p.height}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                            <div>
                              <label className="mb-1 block text-[10px] text-slate-400">Units</label>
                              <select
                                aria-label="Dimension Units"
                                value={activeOut.sizeMode}
                                onChange={(e) => patchOut(activeOut.id, { sizeMode: e.target.value as OutputSizeMode })}
                                className="w-full rounded border border-charcoal-600 bg-charcoal-900 px-2 py-1 text-[11px] text-white"
                              >
                                <option value="ratio">Physical Ratio</option>
                                <option value="pixels">Pixels (px)</option>
                              </select>
                            </div>
                            <div>
                              <label className="mb-1 block text-[10px] text-slate-400">Width</label>
                              <input
                                type="number"
                                aria-label="Output Width"
                                min={1}
                                max={16000}
                                step="any"
                                value={activeOut.width}
                                onChange={(e) => patchOut(activeOut.id, { width: Math.max(1, Number(e.target.value) || 1) })}
                                className="w-full rounded border border-charcoal-600 bg-charcoal-900 px-2 py-1 text-[11px] text-white"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[10px] text-slate-400">Height</label>
                              <input
                                type="number"
                                aria-label="Output Height"
                                min={1}
                                max={16000}
                                step="any"
                                value={activeOut.height}
                                onChange={(e) => patchOut(activeOut.id, { height: Math.max(1, Number(e.target.value) || 1) })}
                                className="w-full rounded border border-charcoal-600 bg-charcoal-900 px-2 py-1 text-[11px] text-white"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[10px] text-slate-400">Orientation</label>
                              <select
                                aria-label="Output Orientation"
                                value={activeOut.orientation}
                                onChange={(e) => patchOut(activeOut.id, { orientation: e.target.value as OutputOrientation })}
                                className="w-full rounded border border-charcoal-600 bg-charcoal-900 px-2 py-1 text-[11px] text-white"
                              >
                                <option value="landscape">Landscape</option>
                                <option value="portrait">Portrait</option>
                              </select>
                            </div>
                            <div>
                              <label className="mb-1 block text-[10px] text-slate-400">Fit Mode</label>
                              <select
                                aria-label="Output Fit Mode"
                                value={activeOut.fitMode}
                                onChange={(e) => patchOut(activeOut.id, { fitMode: e.target.value as OutputFitMode })}
                                className="w-full rounded border border-charcoal-600 bg-charcoal-900 px-2 py-1 text-[11px] text-white"
                              >
                                <option value="contain">Contain</option>
                                <option value="cover">Cover</option>
                                <option value="fill">Fill</option>
                              </select>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-4 pt-1 text-[11px] text-slate-300">
                            <label className="flex cursor-pointer items-center gap-1.5">
                              <input
                                type="checkbox"
                                checked={activeOut.autoScale}
                                onChange={(e) => patchOut(activeOut.id, { autoScale: e.target.checked })}
                                className="accent-indigo-500"
                              />
                              Auto-Scale Text
                            </label>
                            <div className="flex items-center gap-2">
                              <span className="text-[10.5px] text-slate-400">Scale</span>
                              <input
                                type="range"
                                aria-label="Display Scale"
                                min={0.6}
                                max={1.6}
                                step={0.05}
                                value={activeOut.scaleMultiplier}
                                onChange={(e) => patchOut(activeOut.id, { scaleMultiplier: Number(e.target.value) })}
                                className="cf-slider w-24"
                              />
                              <span className="font-mono text-[10.5px] w-10">
                                {Math.round(activeOut.scaleMultiplier * 100)}%
                              </span>
                            </div>
                            <label className="flex cursor-pointer items-center gap-1.5">
                              <Pin className="h-3 w-3 text-emerald-400" />
                              <input
                                type="checkbox"
                                checked={activeOut.alwaysOnTop}
                                onChange={(e) => patchOut(activeOut.id, { alwaysOnTop: e.target.checked })}
                                className="accent-emerald-500"
                              />
                              Always on Top
                            </label>
                            <label className="flex cursor-pointer items-center gap-1.5">
                              <Maximize2 className="h-3 w-3 text-sky-400" />
                              <input
                                type="checkbox"
                                checked={activeOut.fullscreen}
                                onChange={(e) => patchOut(activeOut.id, { fullscreen: e.target.checked })}
                                className="accent-sky-500"
                              />
                              Auto Fullscreen
                            </label>
                          </div>

                          {displays.length > 0 && (
                            <div className="flex items-center gap-2 pt-1 text-[11px]">
                              <span className="text-slate-400">Target Display:</span>
                              <select
                                aria-label="Target Physical Display"
                                value={activeOut.displayId ?? ''}
                                onChange={(e) =>
                                  patchOut(activeOut.id, {
                                    displayId: e.target.value ? Number(e.target.value) : null,
                                  })
                                }
                                className="rounded border border-charcoal-600 bg-charcoal-900 px-2 py-1 text-[11px] text-white"
                              >
                                <option value="">Auto (Secondary / Extended if connected)</option>
                                {displays.map((d) => (
                                  <option key={d.id} value={d.id}>
                                    {d.label || `Display ${d.id}`} ({d.bounds.width}×{d.bounds.height}) {d.isPrimary ? '[Primary]' : '[Extended]'}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>

                        {/* Live Scaled Aspect-Ratio Output Preview */}
                        <div className="flex flex-col items-center gap-1.5 rounded-lg border border-charcoal-750 bg-black/80 p-3">
                          <span className="font-mono text-[9.5px] uppercase tracking-wider text-slate-400">
                            Live Output Preview · {activeOut.name} ({formatOutputDimensions(activeOut)})
                          </span>
                          {activeOut.mode === 'stage' || activeOut.type === 'stage' ? (
                            <div
                              className="flex flex-col items-center justify-center rounded-lg border border-amber-400/35 bg-[#05080f] p-4 text-center"
                              style={{ aspectRatio: `${eff.w} / ${eff.h}`, maxHeight: '160px', width: 'auto', minWidth: '180px' }}
                            >
                              <span className="font-mono text-[10px] uppercase text-amber-300">Private Stage View</span>
                              <span className="mt-1 text-xs font-semibold text-white">
                                Clock · Timer · {previewScripture?.reference || 'Current Ref'} · Notes
                              </span>
                            </div>
                          ) : (
                            <div
                              className="overflow-hidden rounded border border-charcoal-600 bg-black"
                              style={{
                                aspectRatio: `${eff.w} / ${eff.h}`,
                                maxHeight: '170px',
                                maxWidth: '100%',
                                width: eff.w >= eff.h ? '100%' : 'auto',
                                height: eff.h > eff.w ? '170px' : 'auto',
                              }}
                            >
                              <SlideCanvas
                                scripture={previewScripture}
                                theme={activeTheme}
                                isLive={projectionOn}
                                isBlanked={!screenOn}
                                isStandby={screenOn && (!projectionOn || !previewScripture)}
                                outputWidth={eff.w}
                                outputHeight={eff.h}
                                autoScale={activeOut.autoScale}
                                scaleMultiplier={activeOut.scaleMultiplier}
                                disableAspectVideo
                                className="h-full w-full"
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Quick Stage Display & Browser vs Desktop Note */}
              <div className="rounded-xl border border-amber-400/30 bg-amber-500/[0.04] p-3.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-amber-100">
                  <Clock className="h-4 w-4 text-amber-300" />
                  <span>Private Preacher Stage Display (<code className="font-mono text-amber-200">/#/stage</code>) — never leaks onto congregation outputs.</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTab('stage')}
                    className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-medium text-amber-100"
                  >
                    Notes &amp; Timer
                  </button>
                  <button
                    type="button"
                    onClick={onOpenStage}
                    className="rounded-lg bg-amber-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-amber-500"
                  >
                    Open Stage
                  </button>
                </div>
              </div>

              {/* C. External Displays / Extended Monitors */}
              <div className="rounded-xl border border-charcoal-700 bg-charcoal-850 p-4 space-y-2.5">
                <div className="flex items-center gap-2">
                  <Globe className="h-4 w-4 text-sky-400" />
                  <span className="text-sm font-semibold text-white">External Monitors &amp; Fullscreen Behaviour</span>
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
                    In a web browser, <strong>Projection ON</strong> opens the projector window on your click gesture; drag it to the HDMI projector and press <strong>F</strong> or double-click for fullscreen (browsers block silent taskbar-hiding fullscreen without native window APIs). Inside the <strong>Electron Windows Desktop app</strong>, <strong>Projection ON</strong> automatically moves each enabled output to its assigned monitor, enters borderless fullscreen, hides the Windows taskbar, and keeps projection <strong>Always on Top</strong>.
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
