import Peer, { type DataConnection } from 'peerjs';
import QRCode from 'qrcode';
import type { RemoteCommand, RemoteDeviceInfo, RemoteHostInfo, RemoteSyncSnapshot } from '../types/app';

// Real browser-to-browser encrypted WebRTC DataChannel remote host powered by PeerJS.
// Enables QR phone/iPad control directly on static cloud hosts like https://churchflowai.vercel.app
// with ZERO backend server required and ZERO app install for phones/iPads.
// Note: Uses PeerJS public signaling server (0.peerjs.com) solely for the initial WebRTC handshake;
// all remote commands, scripture state, and private stage notes flow directly peer-to-peer over DTLS.

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

function randomCode(len = 6): string {
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
}

function randomRoomId(): string {
  const bytes = new Uint8Array(5);
  crypto.getRandomValues(bytes);
  return `cfai-${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

interface ConnectedPeer {
  id: string;
  conn: DataConnection;
  label: string;
  ip: string;
  connectedAt: string;
}

export interface CloudRemoteHostCallbacks {
  onCommand: (cmd: RemoteCommand) => void;
  onStatusChange: (info: RemoteHostInfo) => void;
  getSnapshot: () => RemoteSyncSnapshot;
}

export class CloudRemoteHost {
  private peer: Peer | null = null;
  private roomId = '';
  private pairingCode = '';
  private passwordSalt = '';
  private passwordHash = '';
  private expiresAt: number | null = null;
  private enabled = false;
  private qrDataUrl = '';
  private statusMessage = '';
  private clients = new Map<string, ConnectedPeer>();
  private callbacks: CloudRemoteHostCallbacks;

  constructor(callbacks: CloudRemoteHostCallbacks) {
    this.callbacks = callbacks;
  }

  private buildPrimaryUrl(): string {
    const base = `${window.location.origin}${window.location.pathname}`;
    return `${base}#/remote?cloud=${encodeURIComponent(this.roomId)}&token=${encodeURIComponent(this.pairingCode)}`;
  }

  private async refreshQr(): Promise<void> {
    if (!this.roomId || !this.pairingCode) {
      this.qrDataUrl = '';
      return;
    }
    try {
      this.qrDataUrl = await QRCode.toDataURL(this.buildPrimaryUrl(), {
        width: 320,
        margin: 1,
        errorCorrectionLevel: 'M',
        color: { dark: '#0b0e14', light: '#ffffff' },
      });
    } catch {
      this.qrDataUrl = '';
    }
  }

  public getInfo(): RemoteHostInfo {
    const primaryUrl = this.enabled && this.roomId ? this.buildPrimaryUrl() : '';
    const devices: RemoteDeviceInfo[] = Array.from(this.clients.values()).map((c) => ({
      id: c.id,
      label: c.label,
      ip: c.ip,
      connectedAt: c.connectedAt,
      lastSeenAt: new Date().toISOString(),
    }));
    return {
      hostSupported: true,
      mode: 'cloud-p2p',
      cloudRoomId: this.roomId || undefined,
      statusMessage: this.statusMessage || undefined,
      enabled: this.enabled,
      port: 0,
      lanUrls: primaryUrl ? [primaryUrl] : [],
      primaryUrl,
      qrDataUrl: this.enabled ? this.qrDataUrl : '',
      pairingCode: this.enabled ? this.pairingCode : '',
      passwordEnabled: Boolean(this.passwordHash),
      expiresAt: this.expiresAt ? new Date(this.expiresAt).toISOString() : null,
      connectedClients: devices.length,
      devices,
    };
  }

  private emit(): void {
    this.callbacks.onStatusChange(this.getInfo());
  }

  public async enable(): Promise<RemoteHostInfo> {
    if (this.enabled && this.peer && !this.peer.destroyed) {
      return this.getInfo();
    }
    this.disconnectAllInternal(4005, 'Host restarted');
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }

    this.roomId = this.roomId || randomRoomId();
    this.pairingCode = this.pairingCode || randomCode(6);
    this.expiresAt = Date.now() + SESSION_TTL_MS;
    this.enabled = true;
    this.statusMessage = 'Connecting to WebRTC signaling…';
    await this.refreshQr();
    this.emit();

    const peer = new Peer(this.roomId, {
      debug: 0,
      config: {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
        ],
      },
    });
    this.peer = peer;

    peer.on('open', () => {
      if (this.peer !== peer) return;
      this.statusMessage = 'Cloud P2P ready — scan QR on phone or iPad.';
      this.emit();
    });

    peer.on('connection', (conn) => {
      this.handleIncomingConnection(conn);
    });

    peer.on('error', (err) => {
      if (this.peer !== peer) return;
      const detail = err instanceof Error ? err.message : String(err);
      this.statusMessage = `Signaling unavailable (${detail}). Check internet or run npm start on local Wi-Fi.`;
      this.emit();
    });

    peer.on('disconnected', () => {
      if (this.peer !== peer || !this.enabled) return;
      this.statusMessage = 'Signaling interrupted — attempting reconnect…';
      this.emit();
      try {
        peer.reconnect();
      } catch {
        // ignore
      }
    });

    return this.getInfo();
  }

  private handleIncomingConnection(conn: DataConnection): void {
    let authed = false;
    const peerKey = conn.connectionId || `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const authTimeout = window.setTimeout(() => {
      if (!authed) {
        try {
          conn.send({ type: 'auth-error', code: 4001, message: 'Authentication timed out.' });
          conn.close();
        } catch {
          // ignore
        }
      }
    }, 10000);

    conn.on('data', async (raw) => {
      let msg: Record<string, unknown> | null = null;
      try {
        msg = typeof raw === 'string' ? JSON.parse(raw) : (raw as Record<string, unknown>);
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      if (!authed) {
        if (msg.type !== 'auth') return;
        if (!this.enabled) {
          conn.send({ type: 'auth-error', code: 4003, message: 'Host disabled.' });
          conn.close();
          return;
        }
        if (this.expiresAt && Date.now() > this.expiresAt) {
          conn.send({ type: 'auth-error', code: 4004, message: 'Pairing session expired.' });
          conn.close();
          return;
        }
        const suppliedToken = String(msg.token || '').trim().toUpperCase();
        if (suppliedToken !== this.pairingCode) {
          conn.send({ type: 'auth-error', code: 4001, message: 'Invalid pairing code.' });
          conn.close();
          return;
        }
        if (this.passwordHash) {
          const suppliedPwd = String(msg.password || '');
          const hash = suppliedPwd ? await hashPassword(suppliedPwd, this.passwordSalt) : '';
          if (hash !== this.passwordHash) {
            conn.send({
              type: 'auth-error',
              code: 4006,
              message: suppliedPwd ? 'Incorrect host password.' : 'This laptop requires a host password.',
            });
            conn.close();
            return;
          }
        }

        window.clearTimeout(authTimeout);
        authed = true;
        const label = String(msg.deviceLabel || 'Mobile Browser').slice(0, 48);
        this.clients.set(peerKey, {
          id: peerKey,
          conn,
          label,
          ip: 'WebRTC P2P',
          connectedAt: new Date().toISOString(),
        });
        conn.send({ type: 'auth-ok' });
        conn.send({ type: 'sync-state', state: this.callbacks.getSnapshot() });
        this.emit();
        return;
      }

      if (msg.type === 'command' && msg.command) {
        const cmd = msg.command as RemoteCommand;
        if (cmd.type === 'request-state') {
          conn.send({ type: 'sync-state', state: this.callbacks.getSnapshot() });
          return;
        }
        this.callbacks.onCommand(cmd);
      }
    });

    const cleanup = () => {
      window.clearTimeout(authTimeout);
      if (this.clients.delete(peerKey)) {
        this.emit();
      }
    };
    conn.on('close', cleanup);
    conn.on('error', cleanup);
  }

  public broadcastState(snapshot: RemoteSyncSnapshot): void {
    if (!this.enabled || this.clients.size === 0) return;
    const payload = { type: 'sync-state', state: snapshot };
    for (const c of this.clients.values()) {
      try {
        if (c.conn.open) c.conn.send(payload);
      } catch {
        // ignore broken conn
      }
    }
  }

  public async regenerateCode(): Promise<RemoteHostInfo> {
    this.pairingCode = randomCode(6);
    this.expiresAt = Date.now() + SESSION_TTL_MS;
    await this.refreshQr();
    this.emit();
    return this.getInfo();
  }

  public async setPassword(password: string): Promise<RemoteHostInfo> {
    this.passwordSalt = randomCode(12);
    this.passwordHash = await hashPassword(password, this.passwordSalt);
    this.disconnectAllInternal(4006, 'Host password enabled — please reconnect.');
    this.emit();
    return this.getInfo();
  }

  public async clearPassword(): Promise<RemoteHostInfo> {
    this.passwordSalt = '';
    this.passwordHash = '';
    this.emit();
    return this.getInfo();
  }

  private disconnectAllInternal(code: number, message: string): void {
    for (const c of this.clients.values()) {
      try {
        if (c.conn.open) {
          c.conn.send({ type: 'auth-error', code, message });
          c.conn.close();
        }
      } catch {
        // ignore
      }
    }
    this.clients.clear();
  }

  public disconnectAll(): RemoteHostInfo {
    this.disconnectAllInternal(4005, 'Disconnected by host operator.');
    this.emit();
    return this.getInfo();
  }

  public async revokeAccess(): Promise<RemoteHostInfo> {
    this.disconnectAllInternal(4005, 'Remote access revoked by host operator.');
    this.disable();
    this.roomId = randomRoomId();
    this.pairingCode = randomCode(6);
    this.passwordSalt = '';
    this.passwordHash = '';
    this.expiresAt = null;
    await this.refreshQr();
    this.emit();
    return this.getInfo();
  }

  public disable(): RemoteHostInfo {
    this.disconnectAllInternal(4003, 'Remote Host Mode is disabled on the laptop.');
    this.enabled = false;
    this.statusMessage = 'Cloud P2P disabled.';
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
    this.emit();
    return this.getInfo();
  }

  public destroy(): void {
    this.disconnectAllInternal(4003, 'Host closed.');
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
  }
}
