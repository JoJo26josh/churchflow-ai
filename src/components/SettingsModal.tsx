import React, { useEffect, useState } from 'react';
import {
  X,
  Download,
  Cpu,
  Monitor,
  Mic,
  ShieldCheck,
  Laptop,
  CheckCircle2,
  AlertCircle,
  Save,
} from 'lucide-react';
import type { AiProviderStatus, AppPreferences, BibleTranslation, DesktopDisplayInfo } from '../types/app';
import { DiagnosticsPanel, type SystemDiagnosticSnapshot } from './DiagnosticsPanel';
import { addCustomTranslationAlias } from '../engines/translationAliases';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  prefs: AppPreferences;
  translations: BibleTranslation[];
  onUpdatePrefs: (patch: Partial<AppPreferences>) => Promise<void>;
  aiStatus: AiProviderStatus | null;
  onRefreshAiStatus: () => Promise<void>;
  displays: DesktopDisplayInfo[];
  onOpenProjectorOnDisplay: (displayId?: number) => void;
  installPrompt: BeforeInstallPromptEvent | null;
  onTriggerPwaInstall: () => Promise<void>;
  desktopZipAvailable: boolean;
  diagnosticsSnapshot: SystemDiagnosticSnapshot;
  notify: (msg: string, kind?: 'success' | 'error' | 'info') => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  prefs,
  translations,
  onUpdatePrefs,
  aiStatus,
  onRefreshAiStatus,
  displays,
  onOpenProjectorOnDisplay,
  installPrompt,
  onTriggerPwaInstall,
  desktopZipAvailable,
  diagnosticsSnapshot,
  notify,
}) => {
  const [deepgramKey, setDeepgramKey] = useState('');
  const [openAiKey, setOpenAiKey] = useState('');
  const [openAiBaseUrl, setOpenAiBaseUrl] = useState('https://api.openai.com/v1');
  const [openAiModel, setOpenAiModel] = useState('gpt-4o-mini');
  const [savingKeys, setSavingKeys] = useState(false);
  const [aliasCode, setAliasCode] = useState('KJV');
  const [aliasPhrase, setAliasPhrase] = useState('');
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const up = () => setIsOnline(true);
    const down = () => setIsOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);

  useEffect(() => {
    if (aiStatus?.openAiModel) setOpenAiModel(aiStatus.openAiModel);
  }, [aiStatus]);

  if (!open) return null;

  const isDesktop = Boolean(window.churchflowDesktop);

  const handleSaveAiKeys = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingKeys(true);
    try {
      const payload: {
        deepgramApiKey?: string;
        openAiApiKey?: string;
        openAiBaseUrl?: string;
        openAiModel?: string;
      } = { openAiBaseUrl, openAiModel };
      if (deepgramKey.trim()) payload.deepgramApiKey = deepgramKey.trim();
      if (openAiKey.trim()) payload.openAiApiKey = openAiKey.trim();

      if (window.churchflowDesktop) {
        await window.churchflowDesktop.saveAiConfig(payload);
      } else {
        const res = await fetch('/api/ai/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || 'Unable to save keys to local server.');
        }
      }
      setDeepgramKey('');
      setOpenAiKey('');
      await onRefreshAiStatus();
      notify('AI provider credentials saved securely on host.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save AI configuration', 'error');
    } finally {
      setSavingKeys(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Desktop and AI Settings"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-charcoal-600 bg-charcoal-900 shadow-broadcast">
        <div className="flex items-center justify-between border-b border-charcoal-750 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-white">Desktop App, Audio &amp; AI Settings</h2>
            <p className="text-[11px] text-slate-400">
              Single-operator local mode — zero login required. API keys stay strictly on the desktop/server host.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-charcoal-800 hover:text-white"
            aria-label="Close settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Download Desktop App Section */}
          <section className="rounded-xl border border-indigo-400/30 bg-indigo-500/[0.06] p-4 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Laptop className="mt-0.5 h-5 w-5 text-indigo-400 shrink-0" />
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    {isDesktop ? 'Running as Native ChurchFlow AI Desktop' : 'Download ChurchFlow AI Desktop App'}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-300 leading-relaxed">
                    {isDesktop
                      ? `Connected to native Electron shell (${window.churchflowDesktop?.platform}) with multi-display HDMI projection and encrypted key storage.`
                      : 'Install instantly as a standalone window via browser PWA, or download the complete Electron desktop package (Windows .exe, macOS .dmg, Linux .AppImage/.deb build scripts + GitHub Actions CI).'}
                  </p>
                </div>
              </div>
            </div>

            {!isDesktop && (
              <div className="space-y-2.5 pt-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  {installPrompt && (
                    <button
                      type="button"
                      onClick={onTriggerPwaInstall}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Install Desktop App (PWA)
                    </button>
                  )}
                  {desktopZipAvailable && (
                    <a
                      href="/api/download/desktop"
                      download="ChurchFlow-AI-Desktop-v2.0.0.zip"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-accent-blue to-purple-600 px-4 py-2 text-xs font-semibold text-white hover:brightness-110 transition-all"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Electron Builder Package (.zip)
                    </a>
                  )}
                </div>
                <p className="text-[11px] leading-relaxed text-slate-400">
                  <strong>Windows install:</strong> Open in Chrome or Microsoft Edge and click the <strong>Install</strong> icon in the address bar (works offline with the full 31,102-verse KJV Bible). To compile a signed Windows <code>.exe</code> installer, package the repository with Electron using <code>BUILD-WINDOWS.bat</code> or GitHub Actions CI — no fake download links are provided.
                </p>
              </div>
            )}

            {isDesktop && displays.length > 0 && (
              <div className="space-y-2 border-t border-indigo-400/20 pt-3">
                <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-indigo-300">
                  <Monitor className="h-3.5 w-3.5" />
                  Detected Displays ({displays.length})
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {displays.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => onOpenProjectorOnDisplay(d.id)}
                      className="flex items-center justify-between rounded-lg border border-charcoal-600 bg-charcoal-900 px-3 py-2 text-left text-xs hover:border-indigo-400/60"
                    >
                      <div>
                        <div className="font-medium text-white">
                          {d.label || `Display ${d.id}`} {d.isPrimary ? '(Primary)' : '(External)'}
                        </div>
                        <div className="font-mono text-[10px] text-slate-400">
                          {d.bounds.width}×{d.bounds.height}
                        </div>
                      </div>
                      <span className="text-[11px] text-indigo-300">Project →</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Operator Preferences & Audio DSP */}
          <section className="rounded-xl border border-charcoal-750 bg-charcoal-850 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Mic className="h-4 w-4 text-indigo-400" />
              <h3 className="text-xs font-semibold text-white">Audio Processing &amp; Automation</h3>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] text-slate-300">Church / Standby Label</label>
                <input
                  value={prefs.churchLabel}
                  onChange={(e) => onUpdatePrefs({ churchLabel: e.target.value })}
                  className="w-full rounded-lg border border-charcoal-600 bg-charcoal-900 px-3 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <div className="mb-1 flex justify-between text-[11px] text-slate-300">
                  <span>Auto-Mode Confidence Threshold</span>
                  <span className="font-mono text-indigo-300">{prefs.autoDisplayThreshold}%</span>
                </div>
                <input
                  type="range"
                  min={80}
                  max={99}
                  step={1}
                  value={prefs.autoDisplayThreshold}
                  onChange={(e) => onUpdatePrefs({ autoDisplayThreshold: Number(e.target.value) })}
                  className="cf-slider mt-2 w-full"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-300">Default Bible Translation</label>
                <select
                  aria-label="Default Bible Translation"
                  value={prefs.defaultTranslation}
                  onChange={(e) => onUpdatePrefs({ defaultTranslation: e.target.value })}
                  className="w-full rounded-lg border border-charcoal-600 bg-charcoal-900 px-3 py-1.5 text-xs text-white"
                >
                  {translations.map((tr) => (
                    <option key={tr.code} value={tr.code}>
                      {tr.code} — {tr.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-slate-300">
                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={prefs.autoReturnEnabled !== false}
                      onChange={(e) => onUpdatePrefs({ autoReturnEnabled: e.target.checked })}
                      className="rounded border-charcoal-600 bg-charcoal-900 text-indigo-500"
                    />
                    Auto-Return to Automatic Mode
                  </label>
                  <span className="font-mono text-indigo-300">
                    {prefs.autoReturnEnabled === false ? 'OFF' : `${prefs.autoReturnSeconds || 10}s`}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {[10, 25].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => onUpdatePrefs({ autoReturnEnabled: true, autoReturnSeconds: sec })}
                      className={`rounded-md border px-2.5 py-1 font-mono text-[10.5px] transition-colors ${
                        prefs.autoReturnEnabled !== false && (prefs.autoReturnSeconds || 10) === sec
                          ? 'border-indigo-400 bg-indigo-500/20 text-indigo-200'
                          : 'border-charcoal-600 bg-charcoal-900 text-slate-400 hover:text-white'
                      }`}
                    >
                      {sec}s
                    </button>
                  ))}
                  <input
                    type="number"
                    min={5}
                    max={600}
                    aria-label="Custom auto-return seconds"
                    value={prefs.autoReturnSeconds || 10}
                    onChange={(e) => {
                      const val = Math.max(5, Math.min(600, Number(e.target.value) || 10));
                      onUpdatePrefs({ autoReturnEnabled: true, autoReturnSeconds: val });
                    }}
                    className="w-20 rounded-md border border-charcoal-600 bg-charcoal-900 px-2 py-1 font-mono text-[10.5px] text-white"
                  />
                  <span className="text-[10.5px] text-slate-500">sec</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-4 pt-1 text-xs text-slate-300">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={prefs.echoCancellation}
                  onChange={(e) => onUpdatePrefs({ echoCancellation: e.target.checked })}
                  className="rounded border-charcoal-600 bg-charcoal-900 text-indigo-500"
                />
                Echo Cancellation
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={prefs.noiseSuppression}
                  onChange={(e) => onUpdatePrefs({ noiseSuppression: e.target.checked })}
                  className="rounded border-charcoal-600 bg-charcoal-900 text-indigo-500"
                />
                Noise Suppression
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={prefs.autoGainControl}
                  onChange={(e) => onUpdatePrefs({ autoGainControl: e.target.checked })}
                  className="rounded border-charcoal-600 bg-charcoal-900 text-indigo-500"
                />
                Auto Gain Control
              </label>
            </div>
            <p className="text-[11px] text-slate-500">
              Tip: Leave Echo Cancellation, Noise Suppression, and AGC <strong>off</strong> when using a USB microphone, USB sound mixer, or <strong>Zoom LiveTrak L-20</strong> interface for clean, uncompressed preaching dynamics.
            </p>
          </section>

          {/* Optional Protected AI & Streaming STT Providers */}
          <form onSubmit={handleSaveAiKeys} className="rounded-xl border border-charcoal-750 bg-charcoal-850 p-4 space-y-3">
            {!isOnline && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                <strong>Offline Mode:</strong> Internet is disconnected. Cloud AI (OpenAI, Deepgram, Cloud P2P Remote) is unavailable. Local Bible DB, search, favourites, projector presentation, LAN Wi-Fi remote, and local AI detection remain fully active offline.
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-purple-400" />
                <h3 className="text-xs font-semibold text-white">Optional Cloud Speech &amp; Semantic AI Keys</h3>
              </div>
              <div className="flex items-center gap-2 text-[10px] font-mono">
                <span className={`inline-flex items-center gap-1 ${aiStatus?.hasDeepgramKey ? 'text-emerald-400' : 'text-slate-500'}`}>
                  {aiStatus?.hasDeepgramKey ? <CheckCircle2 className="h-3 w-3" /> : <AlertCircle className="h-3 w-3" />}
                  Deepgram
                </span>
                <span className={`inline-flex items-center gap-1 ${aiStatus?.hasOpenAiKey ? 'text-emerald-400' : 'text-slate-500'}`}>
                  {aiStatus?.hasOpenAiKey ? <CheckCircle2 className="h-3 w-3" /> : <AlertCircle className="h-3 w-3" />}
                  Semantic LLM
                </span>
              </div>
            </div>

              <p className="text-[11px] leading-relaxed text-slate-400">
                The KJV/ASV/WEB Bible database, manual navigation, ChurchFlow AI Assistant, and local semantic index work 100% offline. Browser Web Speech API may use online speech services depending on your browser. For ultra-low-latency streaming or deeper LLM paraphrase detection, add your own API keys below (stored server-side / encrypted via Electron safeStorage — never exposed to public browsers).
              </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] text-slate-300">
                  Deepgram API Key {aiStatus?.hasDeepgramKey && <span className="text-emerald-400">(Configured)</span>}
                </label>
                <input
                  type="password"
                  value={deepgramKey}
                  onChange={(e) => setDeepgramKey(e.target.value)}
                  placeholder={aiStatus?.hasDeepgramKey ? '•••••••• (enter to replace)' : 'dg_...'}
                  className="w-full rounded-lg border border-charcoal-600 bg-charcoal-900 px-3 py-1.5 font-mono text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-300">
                  OpenAI / Compatible API Key {aiStatus?.hasOpenAiKey && <span className="text-emerald-400">(Configured)</span>}
                </label>
                <input
                  type="password"
                  value={openAiKey}
                  onChange={(e) => setOpenAiKey(e.target.value)}
                  placeholder={aiStatus?.hasOpenAiKey ? '•••••••• (enter to replace)' : 'sk-...'}
                  className="w-full rounded-lg border border-charcoal-600 bg-charcoal-900 px-3 py-1.5 font-mono text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-300">LLM Endpoint Base URL</label>
                <input
                  type="text"
                  value={openAiBaseUrl}
                  onChange={(e) => setOpenAiBaseUrl(e.target.value)}
                  className="w-full rounded-lg border border-charcoal-600 bg-charcoal-900 px-3 py-1.5 font-mono text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-300">Model Name</label>
                <input
                  type="text"
                  value={openAiModel}
                  onChange={(e) => setOpenAiModel(e.target.value)}
                  className="w-full rounded-lg border border-charcoal-600 bg-charcoal-900 px-3 py-1.5 font-mono text-xs text-white"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                Live microphone audio is never recorded or stored permanently.
              </span>
              <button
                type="submit"
                disabled={savingKeys}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {savingKeys ? 'Saving…' : 'Save AI Keys'}
              </button>
            </div>
          </form>

          <DiagnosticsPanel snapshot={diagnosticsSnapshot} />

          {/* Custom Voice Translation Aliases */}
          <section className="rounded-xl border border-charcoal-750 bg-charcoal-850 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-white">Voice Translation Aliases</span>
              <span className="text-[10px] text-slate-400">Built-in: KJV, ASV, WEB, NIV, NKJV, ESV, AMP, NLT, NASB, CSB, MSG, RSV, NRSV</span>
            </div>
            <p className="text-[11px] text-slate-400">
              Add extra spoken names or STT corrections (e.g. <code className="text-indigo-300">king jimmy</code> → <code className="text-indigo-300">KJV</code>). Switching only succeeds for translations actually installed locally.
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                placeholder="Translation code (e.g. KJV)"
                value={aliasCode}
                onChange={(e) => setAliasCode(e.target.value.toUpperCase())}
                className="w-28 rounded-lg border border-charcoal-600 bg-charcoal-900 px-2.5 py-1.5 font-mono text-xs text-white"
              />
              <input
                type="text"
                placeholder="Spoken phrase (e.g. king jimmy)"
                value={aliasPhrase}
                onChange={(e) => setAliasPhrase(e.target.value)}
                className="flex-1 min-w-[160px] rounded-lg border border-charcoal-600 bg-charcoal-900 px-2.5 py-1.5 text-xs text-white"
              />
              <button
                type="button"
                onClick={() => {
                  if (!aliasCode.trim() || !aliasPhrase.trim()) return;
                  addCustomTranslationAlias(aliasCode.trim(), aliasPhrase.trim());
                  setAliasPhrase('');
                  notify(`Saved voice alias "${aliasPhrase.trim()}" → ${aliasCode.trim()}`, 'success');
                }}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                Add Alias
              </button>
            </div>
          </section>

          <div className="flex items-center justify-between border-t border-charcoal-750/70 pt-3 text-[11px] text-slate-500">
            <span>ChurchFlow AI v2.0</span>
            <span>
              Created by <strong className="font-mono tracking-wider text-indigo-300">JOJO TEAMS</strong>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
