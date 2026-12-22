import React, { useState } from 'react';
import {
  X,
  Wifi,
  WifiOff,
  RefreshCw,
  Copy,
  Smartphone,
  ShieldCheck,
  AlertCircle,
  Lock,
  Unlock,
  UserX,
  Ban,
} from 'lucide-react';
import type { RemoteHostInfo } from '../types/app';

interface RemoteHostModalProps {
  open: boolean;
  onClose: () => void;
  info: RemoteHostInfo | null;
  loading: boolean;
  onToggleEnabled: (enabled: boolean) => Promise<void>;
  onRegenerateCode: () => Promise<void>;
  onSetPassword: (password: string) => Promise<void>;
  onClearPassword: () => Promise<void>;
  onDisconnectAll: () => Promise<void>;
  onRevokeAccess: () => Promise<void>;
  onRefresh: () => Promise<void>;
  notify: (msg: string, kind?: 'success' | 'error' | 'info') => void;
}

export const RemoteHostModal: React.FC<RemoteHostModalProps> = ({
  open,
  onClose,
  info,
  loading,
  onToggleEnabled,
  onRegenerateCode,
  onSetPassword,
  onClearPassword,
  onDisconnectAll,
  onRevokeAccess,
  onRefresh,
  notify,
}) => {
  const [pwdInput, setPwdInput] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);

  if (!open) return null;

  const copyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      notify('Copied to clipboard.', 'success');
    } catch {
      notify('Could not copy automatically — please copy the address manually.', 'info');
    }
  };

  const handleSavePwd = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = pwdInput.trim();
    if (clean.length < 4) {
      notify('Password must be at least 4 characters.', 'error');
      return;
    }
    setPwdSaving(true);
    try {
      await onSetPassword(clean);
      setPwdInput('');
    } finally {
      setPwdSaving(false);
    }
  };

  const expiryLabel = info?.expiresAt
    ? new Date(info.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Remote Control Host Pairing"
    >
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-charcoal-600 bg-charcoal-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-charcoal-750 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-300">
              <Smartphone className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">Phone &amp; iPad Remote Control</h2>
              <p className="text-[11px] text-slate-400">
                Opens directly in Android Chrome, iPhone Safari &amp; iPad Safari — no app install needed.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close remote control modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-charcoal-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-4">
          {!info || !info.hostSupported ? (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-amber-200 text-sm font-semibold">
                <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" />
                Local Wi-Fi Host Server Required
              </div>
              <p className="text-xs leading-relaxed text-amber-100/90">
                You are viewing ChurchFlow AI as a static cloud website. A cloud webpage cannot open a local Wi-Fi server inside your church LAN, so no fake QR code or fake “Connected” badge is displayed.
              </p>
              <p className="text-xs leading-relaxed text-slate-300">
                To control this laptop from phones &amp; iPads over church Wi-Fi, run the included ChurchFlow AI local server on the presentation laptop (phones still need zero app installation — they just scan the QR in Safari or Chrome):
              </p>
              <pre className="rounded-lg border border-charcoal-700 bg-charcoal-950 p-2.5 font-mono text-[11px] text-indigo-300 overflow-x-auto">
                npm start
              </pre>
            </div>
          ) : (
            <>
              {/* Status Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-charcoal-700 bg-charcoal-850 px-3.5 py-2.5">
                <div className="flex items-center gap-2">
                  {info.enabled ? (
                    <Wifi className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <WifiOff className="h-4 w-4 text-slate-500" />
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-white">
                      <span>{info.enabled ? 'Remote Host Active' : 'Remote Host Disabled'}</span>
                      {info.mode === 'cloud-p2p' && (
                        <span className="rounded border border-sky-400/45 bg-sky-500/15 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase text-sky-200">
                          Cloud P2P · Direct WebRTC
                        </span>
                      )}
                    </div>
                    <div className="font-mono text-[10.5px] text-slate-400">
                      {info.connectedClients} device{info.connectedClients === 1 ? '' : 's'} connected
                      {expiryLabel ? ` · expires ${expiryLabel}` : ''}
                    </div>
                    {info.statusMessage && (
                      <div className="mt-0.5 text-[10.5px] text-sky-200/90">{info.statusMessage}</div>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onRefresh}
                    disabled={loading}
                    className="inline-flex items-center gap-1 rounded-lg border border-charcoal-600 bg-charcoal-900 px-2.5 py-1.5 text-[11px] text-slate-300 hover:text-white"
                  >
                    <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
                    Refresh
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleEnabled(!info.enabled)}
                    disabled={loading}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      info.enabled
                        ? 'border border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                        : 'bg-emerald-600 text-white hover:bg-emerald-500'
                    }`}
                  >
                    {info.enabled ? 'Disable Host' : 'Enable Remote Control'}
                  </button>
                </div>
              </div>

              {info.enabled && (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-[200px_minmax(0,1fr)] items-center">
                    {/* Real generated QR code */}
                    <div className="flex flex-col items-center gap-2 rounded-xl border border-charcoal-750 bg-charcoal-950 p-3">
                      {info.qrDataUrl ? (
                        <img
                          src={info.qrDataUrl}
                          alt="Scan to open ChurchFlow AI Remote Control"
                          className="h-44 w-44 rounded-lg bg-white p-1"
                        />
                      ) : (
                        <div className="flex h-44 w-44 items-center justify-center rounded-lg border border-dashed border-charcoal-700 text-center text-[11px] text-slate-500 p-2">
                          QR unavailable
                        </div>
                      )}
                      <span className="font-mono text-[9.5px] uppercase tracking-wider text-slate-400">
                        Scan on Phone / iPad
                      </span>
                    </div>

                    {/* Pairing Token & URLs */}
                    <div className="min-w-0 space-y-3">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                            Pairing Code (Required)
                          </span>
                          <button
                            type="button"
                            onClick={onRegenerateCode}
                            className="text-[10.5px] text-indigo-400 hover:text-indigo-200"
                          >
                            Regenerate Code
                          </button>
                        </div>
                        <div className="flex items-center justify-between rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2">
                          <span className="font-mono text-lg font-bold tracking-[0.28em] text-amber-200">
                            {info.pairingCode}
                          </span>
                          <button
                            type="button"
                            onClick={() => copyUrl(info.pairingCode)}
                            className="text-[10.5px] text-amber-200/80 hover:text-white inline-flex items-center gap-1"
                          >
                            <Copy className="h-3 w-3" />
                            Copy
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <span className="block font-mono text-[10px] uppercase tracking-wider text-slate-400">
                          {info.mode === 'cloud-p2p'
                            ? 'Direct Remote Control Link (No npm start needed)'
                            : info.lanUrls.length > 0
                              ? 'Local Wi-Fi Address(es)'
                              : 'No External Wi-Fi IP Detected'}
                        </span>
                        {(info.lanUrls.length > 0 ? info.lanUrls : [info.primaryUrl]).map((u) => (
                          <div
                            key={u}
                            className="flex items-center justify-between gap-2 rounded-lg border border-charcoal-700 bg-charcoal-950 px-2.5 py-1.5"
                          >
                            <span className="truncate font-mono text-[11px] text-indigo-300">{u}</span>
                            <button
                              type="button"
                              onClick={() => copyUrl(u)}
                              className="shrink-0 rounded border border-charcoal-600 bg-charcoal-800 px-2 py-0.5 text-[10px] text-slate-200 hover:bg-charcoal-750"
                            >
                              Copy
                            </button>
                          </div>
                        ))}
                        {info.mode === 'cloud-p2p' && (
                          <p className="text-[10.5px] leading-snug text-slate-400">
                            Uses encrypted peer-to-peer WebRTC directly between phone/iPad and this browser tab (public signaling for handshake only). For offline church Wi-Fi without internet, run <code className="text-indigo-300">npm start</code> locally.
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Optional Host Password Protection */}
                  <div className="rounded-xl border border-charcoal-700 bg-charcoal-850 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-xs font-semibold text-white">
                        {info.passwordEnabled ? (
                          <Lock className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <Unlock className="h-3.5 w-3.5 text-slate-400" />
                        )}
                        Optional Host Password
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[9.5px] font-semibold ${
                          info.passwordEnabled
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                            : 'bg-charcoal-750 text-slate-400'
                        }`}
                      >
                        {info.passwordEnabled ? 'Enabled' : 'Disabled'}
                      </span>
                    </div>

                    <form onSubmit={handleSavePwd} className="flex gap-2">
                      <input
                        type="password"
                        value={pwdInput}
                        onChange={(e) => setPwdInput(e.target.value)}
                        placeholder={info.passwordEnabled ? 'Enter new password to change…' : 'Set optional password (min 4 chars)…'}
                        className="flex-1 rounded-lg border border-charcoal-600 bg-charcoal-950 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={pwdSaving || pwdInput.trim().length < 4}
                        className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-40"
                      >
                        Save
                      </button>
                      {info.passwordEnabled && (
                        <button
                          type="button"
                          onClick={onClearPassword}
                          className="rounded-lg border border-charcoal-600 bg-charcoal-900 px-2.5 py-1.5 text-xs text-slate-300 hover:text-white"
                        >
                          Disable
                        </button>
                      )}
                    </form>
                  </div>

                  {/* Connected Devices + Disconnect / Revoke */}
                  <div className="rounded-xl border border-charcoal-700 bg-charcoal-850 p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white">
                        Connected Devices ({info.connectedClients})
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={info.connectedClients === 0}
                          onClick={onDisconnectAll}
                          className="inline-flex items-center gap-1 rounded-lg border border-charcoal-600 bg-charcoal-900 px-2.5 py-1 text-[11px] text-slate-300 hover:text-white disabled:opacity-40"
                        >
                          <UserX className="h-3 w-3" />
                          Disconnect All
                        </button>
                        <button
                          type="button"
                          onClick={onRevokeAccess}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-500/15 px-2.5 py-1 text-[11px] font-medium text-red-200 hover:bg-red-500/25"
                        >
                          <Ban className="h-3 w-3" />
                          Revoke Access
                        </button>
                      </div>
                    </div>

                    {info.devices && info.devices.length > 0 ? (
                      <div className="space-y-1">
                        {info.devices.map((d) => (
                          <div
                            key={d.id}
                            className="flex items-center justify-between rounded-lg border border-charcoal-750 bg-charcoal-950 px-2.5 py-1.5 text-[11px]"
                          >
                            <span className="flex items-center gap-1.5 text-slate-200">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                              {d.label}
                            </span>
                            <span className="font-mono text-[10px] text-slate-400">{d.ip}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-400">No devices currently connected.</p>
                    )}
                  </div>
                </>
              )}

              {/* Clear instructions */}
              <div className="rounded-xl border border-charcoal-750 bg-charcoal-950/60 p-3 space-y-1.5 text-[11px] text-slate-400">
                <div className="flex items-center gap-1.5 font-semibold text-slate-200">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                  How to Connect (Zero App Install)
                </div>
                <ol className="list-decimal pl-4 space-y-1 leading-relaxed">
                  {info.mode === 'cloud-p2p' ? (
                    <li>On any phone or iPad with internet (Wi-Fi or cellular — <strong>no npm start needed</strong>), open your camera app.</li>
                  ) : (
                    <li>Connect your phone or iPad to the <strong>same Wi-Fi network</strong> as this laptop.</li>
                  )}
                  <li>Scan the QR code to open the remote controller directly in Safari or Chrome.</li>
                  <li>Enter the optional password if enabled above — pairing codes expire automatically and Revoke disconnects all devices immediately.</li>
                </ol>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
