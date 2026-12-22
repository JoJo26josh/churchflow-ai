import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Eye,
  EyeOff,
  MonitorPlay,
  Radio,
  Search,
  Sparkles,
  Star,
  Check,
  X,
  BookOpen,
  Tv,
  WifiOff,
} from 'lucide-react';
import Peer, { type DataConnection } from 'peerjs';
import { BIBLE_BOOKS, getReferenceSuggestions, tryExpandBookPrefix } from '../lib/bibleData';
import type { RemoteCommand, RemoteSyncSnapshot } from '../types/app';
import { Logo } from './Logo';

// Mobile-first Phone / iPad Remote Control interface.
// Supports TWO real transports transparently:
// 1) Local Wi-Fi WebSocket (/ws/remote?token=XXXXXX) when laptop runs `npm start`
// 2) Cloud Peer-to-Peer WebRTC DataChannel (/#/remote?cloud=ROOM&token=XXXXXX) directly on Vercel / static hosts
// No app installation required on Android Chrome, iPhone Safari, or iPad Safari.

type ConnState = 'connecting' | 'connected' | 'reconnecting' | 'unauthorized' | 'password-required' | 'expired' | 'disabled' | 'disconnected';

function getInitialParam(key: string): string {
  try {
    const hash = window.location.hash || '';
    const qIdx = hash.indexOf('?');
    if (qIdx !== -1) {
      const params = new URLSearchParams(hash.slice(qIdx + 1));
      const v = params.get(key);
      if (v) return v.trim();
    }
  } catch {
    // ignore
  }
  return '';
}

function getInitialToken(): string {
  const fromUrl = getInitialParam('token');
  if (fromUrl) return fromUrl.toUpperCase();
  try {
    const saved = localStorage.getItem('cf_remote_token');
    if (saved) return saved.toUpperCase().trim();
  } catch {
    // ignore
  }
  return '';
}

function getInitialCloudRoom(): string {
  const fromUrl = getInitialParam('cloud');
  if (fromUrl) return fromUrl;
  try {
    return localStorage.getItem('cf_remote_cloud') || '';
  } catch {
    return '';
  }
}

function getFriendlyDeviceLabel(): string {
  const ua = navigator.userAgent || '';
  if (/iPad/i.test(ua)) return 'iPad Safari';
  if (/iPhone/i.test(ua)) return 'iPhone Safari';
  if (/Android/i.test(ua)) return 'Android Chrome';
  return 'Remote Browser';
}

export const RemoteControlPage: React.FC = () => {
  const [cloudRoom, setCloudRoom] = useState<string>(getInitialCloudRoom);
  const [cloudRoomInput, setCloudRoomInput] = useState<string>(getInitialCloudRoom);
  const [token, setToken] = useState<string>(getInitialToken);
  const [tokenInput, setTokenInput] = useState<string>(getInitialToken);
  const [password, setPassword] = useState<string>('');
  const [passwordInput, setPasswordInput] = useState<string>('');
  const [stageNoteText, setStageNoteText] = useState<string>('');
  const [stageNoteHi, setStageNoteHi] = useState<boolean>(false);
  const [conn, setConn] = useState<ConnState>(getInitialToken() ? 'connecting' : 'disconnected');
  const [sync, setSync] = useState<RemoteSyncSnapshot | null>(null);
  const [statusMsg, setStatusMsg] = useState<string>('');

  const [query, setQuery] = useState('');
  const [book, setBook] = useState('Genesis');
  const [chapter, setChapter] = useState(1);
  const [verse, setVerse] = useState(1);

  const wsRef = useRef<WebSocket | null>(null);
  const peerRef = useRef<Peer | null>(null);
  const dataConnRef = useRef<DataConnection | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const activeRef = useRef(true);
  const retryCountRef = useRef(0);

  const sendCommand = useCallback((cmd: Omit<RemoteCommand, 'cmdId'>) => {
    const payload: RemoteCommand = {
      ...cmd,
      cmdId: `rc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    };
    const dc = dataConnRef.current;
    if (dc && dc.open) {
      dc.send({ type: 'command', command: payload });
      return;
    }
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'command', command: payload }));
      return;
    }
    setStatusMsg('Not connected to laptop host.');
  }, []);

  const teardownTransports = useCallback(() => {
    if (reconnectTimerRef.current) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (wsRef.current) {
      try {
        wsRef.current.onclose = null;
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
    if (dataConnRef.current) {
      try {
        dataConnRef.current.close();
      } catch {
        // ignore
      }
      dataConnRef.current = null;
    }
    if (peerRef.current) {
      try {
        peerRef.current.destroy();
      } catch {
        // ignore
      }
      peerRef.current = null;
    }
  }, []);

  const applySyncSnapshot = useCallback((st: RemoteSyncSnapshot) => {
    setSync(st);
    if (st.selected) {
      setBook(st.selected.book);
      setChapter(st.selected.chapter);
      setVerse(st.selected.verseStart);
    }
  }, []);

  const connectCloud = useCallback(
    (roomId: string, pairingToken: string, pwd = '') => {
      const cleanRoom = roomId.trim();
      const cleanTok = pairingToken.trim().toUpperCase();
      if (!cleanRoom || !cleanTok) return;
      teardownTransports();
      setConn(retryCountRef.current > 0 ? 'reconnecting' : 'connecting');
      setStatusMsg('');

      const peer = new Peer({
        debug: 0,
        config: {
          iceServers: [
            { urls: 'stun:stun.l.google.com:19302' },
            { urls: 'stun:stun1.l.google.com:19302' },
          ],
        },
      });
      peerRef.current = peer;
      let rejected = false;

      peer.on('open', () => {
        if (!activeRef.current || peerRef.current !== peer) return;
        const dc = peer.connect(cleanRoom, { reliable: true });
        dataConnRef.current = dc;

        dc.on('open', () => {
          if (!activeRef.current || dataConnRef.current !== dc) return;
          dc.send({
            type: 'auth',
            token: cleanTok,
            password: pwd,
            deviceLabel: getFriendlyDeviceLabel(),
          });
        });

        dc.on('data', (raw) => {
          let msg: Record<string, unknown> | null = null;
          try {
            msg = typeof raw === 'string' ? JSON.parse(raw) : (raw as Record<string, unknown>);
          } catch {
            return;
          }
          if (!msg || typeof msg.type !== 'string') return;
          if (msg.type === 'auth-ok') {
            retryCountRef.current = 0;
            setConn('connected');
            setStatusMsg('');
            try {
              localStorage.setItem('cf_remote_token', cleanTok);
              localStorage.setItem('cf_remote_cloud', cleanRoom);
            } catch {
              // ignore
            }
            return;
          }
          if (msg.type === 'auth-error') {
            rejected = true;
            const code = Number(msg.code || 4001);
            const text = String(msg.message || '');
            if (code === 4001) {
              setConn('unauthorized');
              setStatusMsg(text || 'Invalid pairing code.');
            } else if (code === 4003) {
              setConn('disabled');
              setStatusMsg(text || 'Remote Host Mode is disabled on the laptop.');
            } else if (code === 4004) {
              setConn('expired');
              setStatusMsg(text || 'Pairing session expired.');
            } else if (code === 4005) {
              setConn('disconnected');
              setStatusMsg(text || 'Disconnected by host operator.');
            } else if (code === 4006) {
              setConn('password-required');
              setStatusMsg(text || 'Host password required.');
            } else {
              setConn('disconnected');
              setStatusMsg(text || 'Connection rejected.');
            }
            return;
          }
          if (msg.type === 'sync-state' && msg.state) {
            applySyncSnapshot(msg.state as RemoteSyncSnapshot);
          }
        });

        dc.on('close', () => {
          if (!activeRef.current || rejected || dataConnRef.current !== dc) return;
          setConn('reconnecting');
          const delay = Math.min(8000, 1200 * Math.pow(1.5, retryCountRef.current));
          retryCountRef.current += 1;
          reconnectTimerRef.current = window.setTimeout(() => connectCloud(cleanRoom, cleanTok, pwd), delay);
        });
      });

      peer.on('error', (err) => {
        if (!activeRef.current || rejected || peerRef.current !== peer) return;
        const msg = err instanceof Error ? err.message : String(err);
        setConn('disconnected');
        setStatusMsg(`Could not reach laptop host (${msg}). Confirm the laptop has Remote Control ON.`);
      });
    },
    [applySyncSnapshot, teardownTransports]
  );

  const connect = useCallback(
    (pairingToken: string, pwd = '', targetRoom = cloudRoom) => {
      const clean = pairingToken.trim().toUpperCase();
      if (!clean) return;
      if (targetRoom.trim()) {
        connectCloud(targetRoom.trim(), clean, pwd);
        return;
      }
      teardownTransports();

      const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
      const pwdPart = pwd ? `&password=${encodeURIComponent(pwd)}` : '';
      const wsUrl = `${proto}://${window.location.host}/ws/remote?role=remote&token=${encodeURIComponent(clean)}${pwdPart}`;
      setConn(retryCountRef.current > 0 ? 'reconnecting' : 'connecting');
      setStatusMsg('');

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!activeRef.current) return;
        retryCountRef.current = 0;
        setConn('connected');
        try {
          localStorage.setItem('cf_remote_token', clean);
          localStorage.removeItem('cf_remote_cloud');
        } catch {
          // ignore
        }
        ws.send(JSON.stringify({ type: 'command', command: { cmdId: `sync-${Date.now()}`, type: 'request-state' } }));
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data));
          if (msg?.type === 'sync-state' && msg.state) {
            applySyncSnapshot(msg.state as RemoteSyncSnapshot);
          }
        } catch {
          // ignore
        }
      };

      ws.onclose = (ev) => {
        if (!activeRef.current) return;
        if (ev.code === 4001) {
          setConn('unauthorized');
          setStatusMsg('Invalid pairing code. Check the laptop Remote Control screen.');
          return;
        }
        if (ev.code === 4003) {
          setConn('disabled');
          setStatusMsg('Remote Host Mode is disabled on the laptop.');
          return;
        }
        if (ev.code === 4004) {
          setConn('expired');
          setStatusMsg('Pairing session expired. Scan the fresh QR code on the laptop.');
          return;
        }
        if (ev.code === 4005) {
          setConn('disconnected');
          setStatusMsg('Disconnected by host operator.');
          return;
        }
        if (ev.code === 4006) {
          setConn('password-required');
          setStatusMsg(pwd ? 'Incorrect host password. Try again.' : 'This laptop requires a host password.');
          return;
        }
        setConn('reconnecting');
        const delay = Math.min(8000, 1000 * Math.pow(1.5, retryCountRef.current));
        retryCountRef.current += 1;
        reconnectTimerRef.current = window.setTimeout(() => connect(clean, pwd, targetRoom), delay);
      };
    },
    [applySyncSnapshot, cloudRoom, connectCloud, teardownTransports]
  );

  useEffect(() => {
    activeRef.current = true;
    if (token) connect(token, password, cloudRoom);
    return () => {
      activeRef.current = false;
      teardownTransports();
    };
  }, [token, password, cloudRoom, connect, teardownTransports]);

  const handleQueryChange = (val: string) => {
    if (val.endsWith(' ')) {
      const candidate = val.trim();
      if (/^(?:[1-3]\s*)?[A-Za-z.]+$/.test(candidate)) {
        const expanded = tryExpandBookPrefix(candidate);
        if (expanded) {
          setQuery(`${expanded.name} `);
          return;
        }
      }
    }
    setQuery(val);
  };

  const handleRemoteSearchSubmit = (e: React.FormEvent, displayNow = false) => {
    e.preventDefault();
    if (!query.trim()) return;
    sendCommand({
      type: displayNow ? 'display-scripture' : 'search',
      query: query.trim(),
    });
  };

  const bookMeta = BIBLE_BOOKS.find((b) => b.name === book) || BIBLE_BOOKS[0];
  const suggestions = query.trim().length >= 2 ? getReferenceSuggestions(query, 5) : [];

  const connBadge: Record<ConnState, { label: string; cls: string }> = {
    connected: { label: 'CONNECTED', cls: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300' },
    connecting: { label: 'CONNECTING…', cls: 'border-sky-500/40 bg-sky-500/15 text-sky-300' },
    reconnecting: { label: 'RECONNECTING…', cls: 'border-amber-500/40 bg-amber-500/15 text-amber-300' },
    unauthorized: { label: 'INVALID CODE', cls: 'border-red-500/45 bg-red-500/15 text-red-300' },
    'password-required': { label: 'PASSWORD NEEDED', cls: 'border-amber-400/50 bg-amber-500/15 text-amber-200' },
    expired: { label: 'EXPIRED', cls: 'border-red-500/45 bg-red-500/15 text-red-300' },
    disabled: { label: 'HOST DISABLED', cls: 'border-slate-500/40 bg-slate-500/15 text-slate-300' },
    disconnected: { label: 'NOT PAIRED', cls: 'border-charcoal-600 bg-charcoal-850 text-slate-400' },
  };

  return (
    <div className="min-h-screen bg-obsidian text-slate-100 flex flex-col">
      <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-charcoal-750 bg-charcoal-900/95 px-4 py-3 backdrop-blur-md">
        <Logo size="sm" badge="REMOTE" />
        <div className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] font-semibold ${connBadge[conn].cls}`}>
          {conn === 'connected' ? <Radio className="h-3 w-3 animate-pulse" /> : <WifiOff className="h-3 w-3" />}
          {connBadge[conn].label}
        </div>
      </header>

      <main className="mx-auto w-full max-w-lg flex-1 p-4 space-y-4">
        {/* Pairing Screen when not paired or invalid code / password required */}
        {conn !== 'connected' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              retryCountRef.current = 0;
              const nextRoom = cloudRoomInput.trim();
              const nextTok = tokenInput.trim().toUpperCase();
              setCloudRoom(nextRoom);
              setToken(nextTok);
              setPassword(passwordInput);
              connect(nextTok, passwordInput, nextRoom);
            }}
            className="rounded-2xl border border-charcoal-750 bg-charcoal-900 p-4 space-y-3"
          >
            <h1 className="text-sm font-semibold text-white">Pair with Laptop Host</h1>
            <p className="text-xs text-slate-400 leading-relaxed">
              Scan the QR code in <strong>ChurchFlow AI → Remote</strong> on the host laptop, or enter the Pairing Code (and Room ID when pairing over Cloud P2P). No app install needed.
            </p>
            <div className="space-y-2">
              <input
                value={cloudRoomInput}
                onChange={(e) => setCloudRoomInput(e.target.value)}
                placeholder="Cloud Room ID (optional, e.g. cfai-a1b2c3 — leave blank for LAN)"
                className="w-full rounded-xl border border-charcoal-600 bg-charcoal-950 px-3 py-2 font-mono text-xs text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
              />
              <input
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value.toUpperCase())}
                placeholder="Pairing Code (e.g. A3F9C1)"
                maxLength={12}
                className="w-full rounded-xl border border-charcoal-600 bg-charcoal-950 px-3 py-2.5 font-mono text-base tracking-[0.2em] uppercase text-white focus:border-indigo-500 focus:outline-none"
              />
              <input
                type="password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Host Password (only if required by laptop)"
                className="w-full rounded-xl border border-charcoal-600 bg-charcoal-950 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
              >
                Connect
              </button>
            </div>
            {statusMsg && <p className="text-xs text-amber-300">{statusMsg}</p>}
          </form>
        )}

        {/* Current Host Sync Card */}
        <section className="rounded-2xl border border-charcoal-750 bg-charcoal-900 p-4 space-y-3">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-mono uppercase tracking-wider text-slate-400">
              On Air · {sync?.translation || '—'}
            </span>
            <div className="flex items-center gap-1.5 font-mono text-[9.5px]">
              <span
                className={`rounded px-1.5 py-0.5 border ${
                  sync?.projectionOn
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : 'border-charcoal-600 bg-charcoal-850 text-slate-400'
                }`}
              >
                {sync?.projectionOn ? 'PROJ ON' : 'PROJ OFF'}
              </span>
              <span
                className={`rounded px-1.5 py-0.5 border ${
                  sync?.screenOn !== false
                    ? 'border-indigo-400/40 bg-indigo-500/15 text-indigo-200'
                    : 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                }`}
              >
                {sync?.screenOn !== false ? 'SCRN ON' : 'SCRN OFF'}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-charcoal-750 bg-charcoal-950 p-3.5">
            <div className="text-sm font-semibold text-indigo-300">
              {sync?.displayed?.reference || sync?.selected?.reference || 'Waiting for laptop sync…'}
            </div>
            <p className="mt-1 font-serif text-sm leading-relaxed text-slate-200 line-clamp-4">
              {sync?.displayed?.text || sync?.selected?.text || 'Connect to control the laptop projector.'}
            </p>
          </div>

          {/* Primary PROJECTOR action button (opens/activates actual Main Congregation Display on laptop/HDMI) */}
          <button
            type="button"
            disabled={conn !== 'connected'}
            onClick={() => sendCommand({ type: 'open-projector' })}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-accent-blue to-purple-600 py-3 text-sm font-bold tracking-wide text-white shadow-lg hover:brightness-110 active:scale-[0.99] transition disabled:opacity-40"
          >
            <MonitorPlay className="h-4 w-4" />
            PROJECTOR
          </button>

          {sync?.projectorStatus?.message && (
            <p
              role="status"
              className={`rounded-lg border px-2.5 py-1.5 text-[11px] leading-snug ${
                sync.projectorStatus.level === 'error'
                  ? 'border-red-500/40 bg-red-500/10 text-red-200'
                  : sync.projectorStatus.level === 'warning'
                    ? 'border-amber-400/40 bg-amber-500/10 text-amber-200'
                    : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              }`}
            >
              {sync.projectorStatus.message}
            </p>
          )}

          {/* Projection ON/OFF & Screen ON/OFF */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={conn !== 'connected'}
              onClick={() => sendCommand({ type: 'projection-on' })}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-semibold disabled:opacity-40 ${
                sync?.projectionOn
                  ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200'
                  : 'border-charcoal-600 bg-charcoal-850 text-slate-200'
              }`}
            >
              <Tv className="h-4 w-4" />
              Projection ON
            </button>
            <button
              type="button"
              disabled={conn !== 'connected'}
              onClick={() => sendCommand({ type: 'projection-off' })}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-charcoal-600 bg-charcoal-850 py-2.5 text-xs font-semibold text-slate-200 disabled:opacity-40"
            >
              <Tv className="h-4 w-4 text-slate-500" />
              Projection OFF
            </button>
            <button
              type="button"
              disabled={conn !== 'connected'}
              onClick={() => sendCommand({ type: 'screen-on' })}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-semibold disabled:opacity-40 ${
                sync?.screenOn !== false
                  ? 'border-indigo-400/50 bg-indigo-500/20 text-indigo-200'
                  : 'border-charcoal-600 bg-charcoal-850 text-slate-200'
              }`}
            >
              <Eye className="h-4 w-4" />
              Screen ON
            </button>
            <button
              type="button"
              disabled={conn !== 'connected'}
              onClick={() => sendCommand({ type: 'screen-off' })}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-charcoal-600 bg-charcoal-850 py-2.5 text-xs font-semibold text-amber-200 disabled:opacity-40"
            >
              <EyeOff className="h-4 w-4" />
              Screen OFF
            </button>
          </div>
        </section>

        {/* AI Scripture Detection (Live synced from laptop — zero refresh needed) */}
        <section
          aria-label="AI Scripture Detection"
          className="rounded-2xl border border-amber-400/35 bg-amber-400/[0.04] p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              <span className="text-xs font-semibold uppercase tracking-wider text-amber-200">
                AI Scripture Detection
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {sync?.activeTopic && (
                <span className="rounded border border-purple-400/40 bg-purple-500/15 px-1.5 py-0.5 font-mono text-[9.5px] text-purple-200">
                  {sync.activeTopic}
                </span>
              )}
              <span className="font-mono text-[9.5px] text-amber-200/80">
                {sync?.aiDetections?.length || 0} live
              </span>
            </div>
          </div>

          {!sync?.aiDetections || sync.aiDetections.length === 0 ? (
            <p className="text-xs text-slate-400">
              Live suggestions from the preacher&apos;s speech appear here automatically as ChurchFlow AI detects references and stories.
            </p>
          ) : (
            <div className="max-h-72 overflow-y-auto space-y-2">
              {sync.aiDetections.map((det) => {
                const isDisplayed =
                  sync.displayed?.reference === det.reference && sync.projectionOn;
                const isFav = (sync.favorites || []).includes(
                  `${det.translation.toUpperCase()}::${det.reference.toLowerCase()}`
                );
                const statusLabel = isDisplayed ? 'DISPLAYED' : det.status.toUpperCase();
                const statusCls = isDisplayed
                  ? 'border-emerald-500/45 bg-emerald-500/20 text-emerald-200'
                  : det.status === 'approved'
                    ? 'border-sky-400/45 bg-sky-500/20 text-sky-200'
                    : det.status === 'rejected'
                      ? 'border-red-500/40 bg-red-500/15 text-red-200'
                      : 'border-amber-400/50 bg-amber-400/20 text-amber-100';
                const kindLabel =
                  det.detectionType === 'exact_reference'
                    ? 'EXPLICIT REF'
                    : det.detectionType === 'bible_story'
                      ? 'AI STORY'
                      : det.detectionType === 'exact_quotation'
                        ? 'QUOTATION'
                        : 'CONTEXT';
                return (
                  <div
                    key={det.id}
                    className={`rounded-xl border p-3 space-y-2 ${
                      det.status === 'rejected'
                        ? 'border-charcoal-750 bg-charcoal-950/60 opacity-60'
                        : 'border-amber-400/35 bg-charcoal-950'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-semibold text-amber-200">
                          {det.reference}{' '}
                          <span className="font-mono text-[9.5px] text-indigo-300">{det.translation}</span>
                        </span>
                        <span className="rounded border border-yellow-400/40 bg-yellow-400/10 px-1.5 py-0.5 font-mono text-[9px] text-yellow-200">
                          {kindLabel}
                        </span>
                        <span className="font-mono text-[9.5px] text-emerald-300">{det.confidence}%</span>
                      </div>
                      <span className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold ${statusCls}`}>
                        {statusLabel}
                      </span>
                    </div>

                    {det.storyOrTopic && (
                      <div className="font-mono text-[9.5px] text-purple-200">
                        Topic/Story: {det.storyOrTopic}
                      </div>
                    )}
                    <p className="line-clamp-2 font-serif text-xs text-slate-200">{det.text}</p>
                    <p className="text-[10.5px] text-slate-400">{det.reason}</p>

                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <button
                        type="button"
                        disabled={conn !== 'connected' || sync.operatorMode === 'manual'}
                        onClick={() => sendCommand({ type: 'approve-detection', detectionId: det.id })}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/45 bg-emerald-500/15 px-2.5 py-1 text-[10.5px] font-semibold text-emerald-200 disabled:opacity-40"
                      >
                        <Check className="h-3 w-3" />
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={conn !== 'connected'}
                        onClick={() => sendCommand({ type: 'reject-detection', detectionId: det.id })}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-500/15 px-2 py-1 text-[10.5px] text-red-200 disabled:opacity-40"
                      >
                        <X className="h-3 w-3" />
                        Reject
                      </button>
                      <button
                        type="button"
                        disabled={conn !== 'connected'}
                        onClick={() => sendCommand({ type: 'display-detection', detectionId: det.id })}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[10.5px] font-semibold text-white disabled:opacity-40"
                      >
                        <MonitorPlay className="h-3 w-3" />
                        Display
                      </button>
                      <button
                        type="button"
                        disabled={conn !== 'connected'}
                        onClick={() => sendCommand({ type: 'open-detection', detectionId: det.id })}
                        className="inline-flex items-center gap-1 rounded-lg border border-charcoal-600 bg-charcoal-850 px-2 py-1 text-[10.5px] text-slate-200 disabled:opacity-40"
                      >
                        <BookOpen className="h-3 w-3" />
                        Open
                      </button>
                      <button
                        type="button"
                        disabled={conn !== 'connected'}
                        onClick={() =>
                          sendCommand({
                            type: 'toggle-favorite',
                            detectionId: det.id,
                            book: det.book,
                            chapter: det.chapter,
                            verseStart: det.verseStart,
                            verseEnd: det.verseEnd,
                            translation: det.translation,
                          })
                        }
                        aria-label={isFav ? `Remove ${det.reference} from favourites` : `Add ${det.reference} to favourites`}
                        className={`ml-auto rounded-lg border p-1.5 disabled:opacity-40 ${
                          isFav
                            ? 'border-amber-400/50 bg-amber-400/20 text-amber-300'
                            : 'border-charcoal-600 bg-charcoal-850 text-slate-400 hover:text-amber-300'
                        }`}
                      >
                        <Star className={`h-3 w-3 ${isFav ? 'fill-amber-300' : ''}`} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Search for Scripture */}
        <section className="rounded-2xl border border-charcoal-750 bg-charcoal-900 p-4 space-y-3">
          <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-200">
            <Search className="h-3.5 w-3.5 text-indigo-400" />
            Search for Scripture
          </label>
          <form onSubmit={(e) => handleRemoteSearchSubmit(e, false)} className="flex gap-2">
            <input
              type="search"
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              placeholder="GEN 21 4, PHIL 4 13, grace…"
              className="flex-1 rounded-xl border border-charcoal-600 bg-charcoal-950 px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={conn !== 'connected'}
              className="rounded-xl border border-charcoal-600 bg-charcoal-800 px-3.5 py-2.5 text-xs font-semibold text-white disabled:opacity-40"
            >
              Search
            </button>
          </form>

          <button
            type="button"
            disabled={conn !== 'connected' || (!query.trim() && !sync?.selected)}
            onClick={(e) =>
              query.trim()
                ? handleRemoteSearchSubmit(e as unknown as React.FormEvent, true)
                : sendCommand({
                    type: 'display-scripture',
                    book: sync?.selected?.book,
                    chapter: sync?.selected?.chapter,
                    verseStart: sync?.selected?.verseStart,
                    verseEnd: sync?.selected?.verseEnd,
                  })
            }
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-accent-blue to-purple-600 py-3 text-sm font-semibold text-white disabled:opacity-40"
          >
            <MonitorPlay className="h-4 w-4" />
            Display Scripture on Projector
          </button>

          {suggestions.length > 0 && (
            <div className="rounded-xl border border-charcoal-700 bg-charcoal-950 divide-y divide-charcoal-800">
              {suggestions.map((s) => (
                <button
                  key={`${s.label}-${s.kind}`}
                  type="button"
                  disabled={conn !== 'connected'}
                  onClick={() => {
                    setQuery(s.label);
                    sendCommand({
                      type: 'select-verse',
                      book: s.book,
                      chapter: s.chapter,
                      verseStart: s.verseStart,
                      verseEnd: s.verseEnd,
                    });
                  }}
                  className="flex w-full items-center justify-between px-3 py-2.5 text-left text-xs text-slate-200 hover:bg-charcoal-850"
                >
                  <span className="font-medium">{s.label}</span>
                  <span className="font-mono text-[9.5px] uppercase text-indigo-300">{s.kind}</span>
                </button>
              ))}
            </div>
          )}

          {/* Remote Search Results from Laptop DB */}
          {sync?.searchResults && sync.searchResults.length > 0 && (
            <div className="max-h-56 overflow-y-auto rounded-xl border border-charcoal-700 bg-charcoal-950 divide-y divide-charcoal-800">
              {sync.searchResults.map((v) => (
                <div key={v.id} className="p-2.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-indigo-300">
                      {v.book} {v.chapter}:{v.verse}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        sendCommand({
                          type: 'display-scripture',
                          book: v.book,
                          chapter: v.chapter,
                          verseStart: v.verse,
                          verseEnd: v.verse,
                        })
                      }
                      className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                    >
                      Display
                    </button>
                  </div>
                  <p className="line-clamp-2 font-serif text-xs text-slate-300">{v.text}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Book / Chapter / Verse Selectors + Big Thumb Nav Buttons */}
        <section className="rounded-2xl border border-charcoal-750 bg-charcoal-900 p-4 space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <select
              aria-label="Remote Bible Book"
              value={book}
              onChange={(e) => {
                setBook(e.target.value);
                setChapter(1);
                setVerse(1);
                sendCommand({ type: 'select-verse', book: e.target.value, chapter: 1, verseStart: 1 });
              }}
              className="rounded-lg border border-charcoal-600 bg-charcoal-950 px-2 py-2 text-xs text-white"
            >
              {BIBLE_BOOKS.map((b) => (
                <option key={b.name} value={b.name}>
                  {b.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Remote Bible Chapter"
              value={chapter}
              onChange={(e) => {
                const ch = Number(e.target.value);
                setChapter(ch);
                setVerse(1);
                sendCommand({ type: 'select-verse', book, chapter: ch, verseStart: 1 });
              }}
              className="rounded-lg border border-charcoal-600 bg-charcoal-950 px-2 py-2 text-xs text-white"
            >
              {Array.from({ length: bookMeta.chapters }, (_, i) => i + 1).map((c) => (
                <option key={c} value={c}>
                  Ch {c}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              max={176}
              aria-label="Remote Bible Verse"
              value={verse}
              onChange={(e) => {
                const vn = Math.max(1, Number(e.target.value) || 1);
                setVerse(vn);
                sendCommand({ type: 'select-verse', book, chapter, verseStart: vn });
              }}
              className="rounded-lg border border-charcoal-600 bg-charcoal-950 px-2 py-2 text-xs text-white"
            />
          </div>

          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              disabled={conn !== 'connected'}
              onClick={() => sendCommand({ type: 'prev-chapter' })}
              className="flex flex-col items-center justify-center rounded-xl border border-charcoal-600 bg-charcoal-850 py-3 text-[10px] font-medium text-slate-300 disabled:opacity-40"
            >
              <ChevronsLeft className="h-4 w-4 mb-0.5" />
              Prev Ch
            </button>
            <button
              type="button"
              disabled={conn !== 'connected'}
              onClick={() => sendCommand({ type: 'prev-verse' })}
              className="flex flex-col items-center justify-center rounded-xl border border-charcoal-600 bg-charcoal-800 py-3 text-[10px] font-semibold text-white disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4 mb-0.5" />
              Prev
            </button>
            <button
              type="button"
              disabled={conn !== 'connected'}
              onClick={() => sendCommand({ type: 'next-verse' })}
              className="flex flex-col items-center justify-center rounded-xl border border-charcoal-600 bg-charcoal-800 py-3 text-[10px] font-semibold text-white disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4 mb-0.5" />
              Next
            </button>
            <button
              type="button"
              disabled={conn !== 'connected'}
              onClick={() => sendCommand({ type: 'next-chapter' })}
              className="flex flex-col items-center justify-center rounded-xl border border-charcoal-600 bg-charcoal-850 py-3 text-[10px] font-medium text-slate-300 disabled:opacity-40"
            >
              <ChevronsRight className="h-4 w-4 mb-0.5" />
              Next Ch
            </button>
          </div>
        </section>

        {/* Private Stage Note Sender (shows ONLY on Preacher Stage Display, NEVER Congregation!) */}
        <section className="rounded-2xl border border-amber-400/30 bg-amber-500/[0.04] p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-amber-300">
              Send Private Stage Note
            </span>
            <span className="font-mono text-[9.5px] text-amber-200/80">Stage Only</span>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!stageNoteText.trim()) return;
              sendCommand({
                type: 'stage-note-add',
                noteText: stageNoteText.trim(),
                noteHighlighted: stageNoteHi,
              });
              setStageNoteText('');
              setStageNoteHi(false);
            }}
            className="space-y-2"
          >
            <input
              type="text"
              value={stageNoteText}
              onChange={(e) => setStageNoteText(e.target.value)}
              placeholder="e.g. 5 minutes left · mention announcement…"
              className="w-full rounded-xl border border-charcoal-600 bg-charcoal-950 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
            />
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-[11px] text-amber-200">
                <input
                  type="checkbox"
                  checked={stageNoteHi}
                  onChange={(e) => setStageNoteHi(e.target.checked)}
                  className="accent-amber-400"
                />
                Highlight
              </label>
              <button
                type="submit"
                disabled={conn !== 'connected' || !stageNoteText.trim()}
                className="rounded-xl bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-40"
              >
                Send to Stage
              </button>
            </div>
          </form>
          {sync?.stageNotes && sync.stageNotes.length > 0 && (
            <div className="space-y-1 pt-1">
              {sync.stageNotes.slice(0, 4).map((n) => (
                <div
                  key={n.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-charcoal-750 bg-charcoal-950 px-2.5 py-1.5 text-[11px] text-slate-200"
                >
                  <span className={n.completed ? 'line-through text-slate-500 truncate' : 'truncate'}>
                    {n.text}
                  </span>
                  <button
                    type="button"
                    onClick={() => sendCommand({ type: 'stage-note-delete', noteId: n.id })}
                    className="shrink-0 text-[10px] text-red-300"
                  >
                    Del
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <footer className="pb-4 text-center text-[10.5px] text-slate-500">
          ChurchFlow AI Remote · by <strong className="font-mono text-indigo-300">JOJO TEAMS</strong>
        </footer>
      </main>
    </div>
  );
};
