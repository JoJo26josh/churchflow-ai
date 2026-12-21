import React from 'react';
import { X, Wifi, WifiOff, RefreshCw, Copy, Smartphone, ShieldCheck, AlertCircle } from 'lucide-react';
import type { RemoteHostInfo } from '../types/app';

interface RemoteHostModalProps {
  open: boolean;
  onClose: () => void;
  info: RemoteHostInfo | null;
  loading: boolean;
  onToggleEnabled: (enabled: boolean) => Promise<void>;
  onRegenerateCode: () => Promise<void>;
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
  onRefresh,
  notify,
}) => {
  if (!open) return null;

  const copyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      notify('Remote control link copied to clipboard.', 'success');
    } catch {
      notify('Copy failed — select and copy the URL manually.', 'info');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Phone and iPad Remote Control"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-charcoal-700 bg-charcoal-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-charcoal-750 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-4.5 w-4.5 text-indigo-400" />
            <div>
              <h2 className="text-sm font-semibold text-white">Phone &amp; iPad Remote Control</h2>
              <p className="text-[11px] text-slate-400">
                Laptop hosts a private local Wi-Fi WebSocket relay for phones &amp; tablets.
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

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {loading && !info ? (
            <p className="py-8 text-center text-xs text-slate-400">Checking local WebSocket host…</p>
          ) : !info?.hostSupported ? (
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 space-y-2 text-xs text-amber-100">
              <div className="flex items-center gap-2 font-semibold">
                <AlertCircle className="h-4 w-4 text-amber-400 shrink-0" />
                Local Host Server Required for Wi-Fi Remote
              </div>
              <p className="leading-relaxed text-amber-200/90">
                A browser-only static website (such as Vercel hosting) cannot act as a local Wi-Fi WebSocket server on its own. To control your laptop from a phone or iPad over church Wi-Fi, run ChurchFlow AI locally on the host laptop:
              </p>
              <pre className="rounded-lg border border-charcoal-700 bg-charcoal-950 p-2.5 font-mono text-[11px] text-slate-200 overflow-x-auto">
                npm install && npm run build && npm start
              </pre>
              <p className="text-[11px] text-amber-200/80">
                Then open <span className="font-mono">http://localhost:3000</span> on your laptop and click <strong>Remote</strong> again to display the real local IP address, pairing token, and scannable QR code.
              </p>
            </div>
          ) : (
            <>
              {/* Host toggle + live connection counter */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-charcoal-750 bg-charcoal-850 p-3.5">
                <div className="flex items-center gap-2.5">
                  {info.enabled ? (
                    <Wifi className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <WifiOff className="h-4 w-4 text-slate-500" />
                  )}
                  <div>
                    <div className="text-xs font-semibold text-white">
                      {info.enabled ? 'Remote Host Active' : 'Remote Host Disabled'}
                    </div>
                    <div className="font-mono text-[10.5px] text-slate-400">
                      {info.connectedClients} device{info.connectedClients === 1 ? '' : 's'} connected
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onRefresh}
                    className="inline-flex items-center gap-1 rounded-lg border border-charcoal-600 bg-charcoal-900 px-2.5 py-1.5 text-[11px] text-slate-300 hover:text-white"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Refresh
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleEnabled(!info.enabled)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      info.enabled
                        ? 'border border-red-500/40 bg-red-500/15 text-red-200 hover:bg-red-500/25'
                        : 'bg-emerald-600 text-white hover:bg-emerald-500'
                    }`}
                  >
                    {info.enabled ? 'Disable Host' : 'Enable Host'}
                  </button>
                </div>
              </div>

              {info.enabled && (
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
                        {info.lanUrls.length > 0 ? 'Local Wi-Fi Address(es)' : 'No External Wi-Fi IP Detected'}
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
                      {info.lanUrls.length === 0 && (
                        <p className="text-[10.5px] text-amber-200/90 leading-snug">
                          Connect this laptop to your church Wi-Fi network and click Refresh to obtain a LAN address (localhost will not work from a phone).
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div className="rounded-xl border border-charcoal-750 bg-charcoal-850/70 p-3.5 text-[11px] leading-relaxed text-slate-400 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-slate-200">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                  How to Connect
                </div>
                <p>1. Connect your phone or iPad to the <strong>same Wi-Fi network</strong> as this laptop.</p>
                <p>2. Scan the QR code (or type the <span className="font-mono">http://192.168.x.x:{info.port}/#/remote</span> link) in Safari or Chrome.</p>
                <p>3. Remote traffic stays strictly inside your local network and requires the 6-character pairing code above. Regenerating the code immediately disconnects old devices.</p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
