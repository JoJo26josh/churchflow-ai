import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import QRCode from 'qrcode';
import { WebSocketServer } from 'ws';
import { z } from 'zod';

// Lightweight login-free local server for ChurchFlow AI v2.
// - Keeps optional AI/Speech API keys protected server-side
// - Hosts a REAL LAN WebSocket Remote Control relay (/ws/remote) with pairing token & QR code
// - Serves the built SPA plus the downloadable Electron desktop package ZIP

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';

// Runtime config (env vars or local .churchflow-ai-config.json written via Settings UI; gitignored)
const CONFIG_PATH = path.resolve(process.cwd(), '.churchflow-ai-config.json');

function readAiConfig() {
  let fileCfg = {};
  if (fs.existsSync(CONFIG_PATH)) {
    try {
      fileCfg = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
    } catch {
      fileCfg = {};
    }
  }
  return {
    deepgramApiKey: process.env.DEEPGRAM_API_KEY || fileCfg.deepgramApiKey || '',
    openAiApiKey: process.env.OPENAI_API_KEY || fileCfg.openAiApiKey || '',
    openAiBaseUrl: (process.env.OPENAI_BASE_URL || fileCfg.openAiBaseUrl || 'https://api.openai.com/v1').replace(/\/$/, ''),
    openAiModel: process.env.OPENAI_MODEL || fileCfg.openAiModel || 'gpt-4o-mini',
  };
}

// ============== REAL LAN REMOTE CONTROL HOST STATE ==============
let remoteEnabled = true;
let pairingCode = crypto.randomBytes(3).toString('hex').toUpperCase(); // 6-char random hex token
let lastSyncState = null;
const processedCmdIds = new Set();
const hostSockets = new Set();
const remoteSockets = new Set();

function getLanIpv4Addresses() {
  const nets = os.networkInterfaces();
  const out = [];
  for (const list of Object.values(nets)) {
    if (!list) continue;
    for (const addr of list) {
      if (addr.family === 'IPv4' && !addr.internal) {
        out.push(addr.address);
      }
    }
  }
  // Prefer private RFC-1918 LAN addresses first (192.168.*, 10.*, 172.16-31.*)
  out.sort((a, b) => {
    const score = (ip) => (ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : ip.startsWith('172.') ? 2 : 3);
    return score(a) - score(b);
  });
  return Array.from(new Set(out));
}

async function buildRemoteHostInfo() {
  const ips = getLanIpv4Addresses();
  const urls = ips.map((ip) => `http://${ip}:${PORT}/#/remote?token=${pairingCode}`);
  const fallbackUrl = `http://127.0.0.1:${PORT}/#/remote?token=${pairingCode}`;
  const primaryUrl = urls[0] || fallbackUrl;
  let qrDataUrl = '';
  if (remoteEnabled) {
    try {
      qrDataUrl = await QRCode.toDataURL(primaryUrl, {
        width: 240,
        margin: 1,
        color: { dark: '#0f172a', light: '#ffffff' },
      });
    } catch {
      qrDataUrl = '';
    }
  }
  return {
    hostSupported: true,
    enabled: remoteEnabled,
    port: PORT,
    lanUrls: urls,
    primaryUrl,
    qrDataUrl,
    pairingCode,
    connectedClients: remoteSockets.size,
  };
}

function broadcastRemoteCount() {
  const payload = JSON.stringify({ type: 'remote-clients', count: remoteSockets.size });
  for (const ws of hostSockets) {
    if (ws.readyState === 1) ws.send(payload);
  }
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'churchflow-ai-v2',
    mode: 'single-operator-local',
    remoteHostSupported: true,
    desktopZipAvailable: fs.existsSync(DESKTOP_ZIP),
  });
});

app.get('/api/remote/info', async (_req, res) => {
  res.json(await buildRemoteHostInfo());
});

app.post('/api/remote/toggle', async (req, res) => {
  const schema = z.object({
    enabled: z.boolean().optional(),
    regenerateCode: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ error: 'Invalid remote host request.' });

  if (typeof parsed.data.enabled === 'boolean') remoteEnabled = parsed.data.enabled;
  if (parsed.data.regenerateCode) {
    pairingCode = crypto.randomBytes(3).toString('hex').toUpperCase();
    // Disconnect existing remotes so old token is immediately revoked
    for (const ws of remoteSockets) {
      try {
        ws.close(4002, 'Pairing code rotated by host');
      } catch {
        // ignore
      }
    }
    remoteSockets.clear();
  }
  if (!remoteEnabled) {
    for (const ws of remoteSockets) {
      try {
        ws.close(4003, 'Remote host disabled');
      } catch {
        // ignore
      }
    }
    remoteSockets.clear();
  }
  broadcastRemoteCount();
  res.json(await buildRemoteHostInfo());
});

app.get('/api/ai/status', (_req, res) => {
  const cfg = readAiConfig();
  res.json({
    hasDeepgramKey: Boolean(cfg.deepgramApiKey),
    hasOpenAiKey: Boolean(cfg.openAiApiKey),
    openAiModel: cfg.openAiModel,
    mode: 'local-server',
  });
});

app.post('/api/ai/config', (req, res) => {
  const schema = z.object({
    deepgramApiKey: z.string().max(300).optional(),
    openAiApiKey: z.string().max(300).optional(),
    openAiBaseUrl: z.string().url().max(300).optional(),
    openAiModel: z.string().min(1).max(120).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid AI configuration.' });
  }
  const existing = readAiConfig();
  const next = {
    deepgramApiKey: parsed.data.deepgramApiKey ?? existing.deepgramApiKey,
    openAiApiKey: parsed.data.openAiApiKey ?? existing.openAiApiKey,
    openAiBaseUrl: parsed.data.openAiBaseUrl ?? existing.openAiBaseUrl,
    openAiModel: parsed.data.openAiModel ?? existing.openAiModel,
  };
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(next, null, 2), { mode: 0o600 });
  res.json({
    hasDeepgramKey: Boolean(next.deepgramApiKey),
    hasOpenAiKey: Boolean(next.openAiApiKey),
    openAiModel: next.openAiModel,
    mode: 'local-server',
  });
});

app.get('/api/ai/deepgram-token', (_req, res) => {
  const cfg = readAiConfig();
  if (!cfg.deepgramApiKey) {
    return res.status(400).json({
      error: 'No Deepgram API key configured. Open Settings → AI Keys or set DEEPGRAM_API_KEY.',
    });
  }
  res.json({ apiKey: cfg.deepgramApiKey });
});

app.post('/api/ai/analyze', async (req, res) => {
  const cfg = readAiConfig();
  if (!cfg.openAiApiKey) {
    return res.json({ usedAi: false, suggestions: [] });
  }

  const schema = z.object({
    sentence: z.string().min(4).max(1000),
    context: z.array(z.string().max(600)).max(10).default([]),
    availableBooks: z.array(z.string()).max(100).default([]),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid analysis request.' });

  try {
    const prompt = `You are a real-time church Bible reference assistant. Analyze the pastor's latest spoken sentence using prior context. Return ONLY a JSON object: {"suggestions": [{"reference": "Book Ch:V1-V2", "confidence": 0-100, "type": "exact_reference"|"exact_quotation"|"bible_story"|"semantic_match"|"related_teaching", "reason": "short explanation"}]}. Never invent invalid references. If no strong biblical match exists, return {"suggestions": []}. Prefer references in these books when available: ${parsed.data.availableBooks.join(', ')}.`;
    const resp = await fetch(`${cfg.openAiBaseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.openAiApiKey}`,
      },
      body: JSON.stringify({
        model: cfg.openAiModel,
        temperature: 0.1,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: prompt },
          {
            role: 'user',
            content: `Recent context:\n${parsed.data.context.join('\n')}\n\nLatest sentence:\n"${parsed.data.sentence}"`,
          },
        ],
      }),
    });
    if (!resp.ok) {
      return res.json({ usedAi: false, suggestions: [] });
    }
    const data = await resp.json();
    const content = data.choices?.[0]?.message?.content || '{}';
    const json = JSON.parse(content);
    res.json({ usedAi: true, suggestions: Array.isArray(json.suggestions) ? json.suggestions.slice(0, 5) : [] });
  } catch {
    res.json({ usedAi: false, suggestions: [] });
  }
});

// Downloadable Desktop App package (complete Electron project + prebuilt dist/ + CI workflows + 1-click build scripts)
const DESKTOP_ZIP = path.resolve(process.cwd(), 'release', 'ChurchFlow-AI-Desktop-v2.0.0.zip');
app.get('/api/download/desktop', (_req, res) => {
  if (!fs.existsSync(DESKTOP_ZIP)) {
    return res.status(404).json({ error: 'Desktop package not generated yet.' });
  }
  res.download(DESKTOP_ZIP, 'ChurchFlow-AI-Desktop-v2.0.0.zip');
});

// Serve built frontend statically
const DIST_DIR = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws/remote' });

wss.on('connection', (ws, req) => {
  const url = new URL(req.url || '/ws/remote', `http://${req.headers.host || 'localhost'}`);
  const role = url.searchParams.get('role');
  const token = (url.searchParams.get('token') || '').trim().toUpperCase();

  if (role === 'host') {
    hostSockets.add(ws);
    ws.send(JSON.stringify({ type: 'remote-clients', count: remoteSockets.size }));
    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw));
        if (msg?.type === 'sync-state' && msg.state) {
          lastSyncState = msg.state;
          const out = JSON.stringify({ type: 'sync-state', state: lastSyncState });
          for (const rws of remoteSockets) {
            if (rws.readyState === 1) rws.send(out);
          }
        }
      } catch {
        // ignore malformed host message
      }
    });
    ws.on('close', () => {
      hostSockets.delete(ws);
    });
    return;
  }

  if (role === 'remote') {
    if (!remoteEnabled) {
      ws.close(4003, 'Remote host mode is currently disabled on the laptop.');
      return;
    }
    if (!token || token !== pairingCode) {
      ws.close(4001, 'Invalid pairing code.');
      return;
    }
    remoteSockets.add(ws);
    broadcastRemoteCount();
    if (lastSyncState) {
      ws.send(JSON.stringify({ type: 'sync-state', state: lastSyncState }));
    }
    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw));
        if (msg?.type === 'command' && msg.command?.cmdId && msg.command?.type) {
          const cid = String(msg.command.cmdId);
          if (processedCmdIds.has(cid)) return;
          processedCmdIds.add(cid);
          if (processedCmdIds.size > 400) {
            const first = processedCmdIds.values().next().value;
            if (first) processedCmdIds.delete(first);
          }
          const out = JSON.stringify({ type: 'command', command: msg.command });
          for (const hws of hostSockets) {
            if (hws.readyState === 1) hws.send(out);
          }
        }
      } catch {
        // ignore malformed remote command
      }
    });
    ws.on('close', () => {
      remoteSockets.delete(ws);
      broadcastRemoteCount();
    });
    return;
  }

  ws.close(4000, 'Missing role');
});

server.listen(PORT, HOST, () => {
  const ips = getLanIpv4Addresses();
  console.log(`ChurchFlow AI v2 listening on http://${HOST}:${PORT}`);
  if (ips.length > 0) {
    console.log(`LAN Remote Control ready at http://${ips[0]}:${PORT}/#/remote?token=${pairingCode}`);
  }
});
