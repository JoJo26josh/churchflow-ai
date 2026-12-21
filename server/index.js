import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

// Lightweight login-free local proxy server for ChurchFlow AI v2.
// Keeps optional AI/Speech API keys protected server-side and serves the built SPA
// plus the downloadable Electron desktop package ZIP.

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

// Runtime config (env vars or local .ai-config.json written via Settings UI; git/public safe)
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

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'churchflow-ai-v2',
    mode: 'single-operator-local',
    desktopZipAvailable: fs.existsSync(DESKTOP_ZIP),
  });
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

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
app.listen(PORT, HOST, () => {
  console.log(`ChurchFlow AI v2 listening on http://${HOST}:${PORT}`);
});
