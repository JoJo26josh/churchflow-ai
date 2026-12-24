const { app, BrowserWindow, ipcMain, screen, session, desktopCapturer, safeStorage } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

// Keep a single instance running for church media computers
if (!app.requestSingleInstanceLock()) {
  app.quit();
}

let mainWindow = null;
let projectorWindow = null;
let stageWindow = null;
const outputWindows = new Map();
let lastLiveState = null;

function getConfigFile() {
  return path.join(app.getPath('userData'), 'churchflow-ai-config.json');
}

function readConfig() {
  try {
    const file = getConfigFile();
    if (!fs.existsSync(file)) return {};
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    const decrypt = (val) => {
      if (!val) return '';
      if (raw._encrypted && safeStorage.isEncryptionAvailable()) {
        try {
          return safeStorage.decryptString(Buffer.from(val, 'base64'));
        } catch {
          return '';
        }
      }
      return val;
    };
    return {
      deepgramApiKey: decrypt(raw.deepgramApiKey),
      openAiApiKey: decrypt(raw.openAiApiKey),
      openAiBaseUrl: raw.openAiBaseUrl || 'https://api.openai.com/v1',
      openAiModel: raw.openAiModel || 'gpt-4o-mini',
    };
  } catch {
    return {};
  }
}

function writeConfig(cfg) {
  const canEncrypt = safeStorage.isEncryptionAvailable();
  const enc = (val) => {
    if (!val) return '';
    return canEncrypt ? safeStorage.encryptString(val).toString('base64') : val;
  };
  const payload = {
    _encrypted: canEncrypt,
    deepgramApiKey: enc(cfg.deepgramApiKey),
    openAiApiKey: enc(cfg.openAiApiKey),
    openAiBaseUrl: cfg.openAiBaseUrl || 'https://api.openai.com/v1',
    openAiModel: cfg.openAiModel || 'gpt-4o-mini',
  };
  fs.writeFileSync(getConfigFile(), JSON.stringify(payload, null, 2), { mode: 0o600 });
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1480,
    height: 920,
    minWidth: 1080,
    minHeight: 700,
    title: 'ChurchFlow AI — Real-Time Bible Detection & Projection',
    backgroundColor: '#090b10',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false, // Keep audio meter & STT responsive even when unfocused!
    },
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));

  mainWindow.on('closed', () => {
    mainWindow = null;
    if (projectorWindow && !projectorWindow.isDestroyed()) {
      projectorWindow.close();
      projectorWindow = null;
    }
  });
}

function resolveTargetDisplay(displayId) {
  const allDisplays = screen.getAllDisplays();
  const primary = screen.getPrimaryDisplay();
  return (
    (typeof displayId === 'number' && allDisplays.find((d) => d.id === displayId)) ||
    allDisplays.find((d) => d.id !== primary.id) ||
    primary
  );
}

function broadcastDisplaysChanged() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const primaryId = screen.getPrimaryDisplay().id;
  const list = screen.getAllDisplays().map((d) => ({
    id: d.id,
    label: d.label || `Display ${d.id}`,
    bounds: d.bounds,
    isPrimary: d.id === primaryId,
  }));
  mainWindow.webContents.send('churchflow:displays-changed', list);
}

function openOrFocusOutputWindow(opts) {
  const outputId = String(opts?.outputId || 'main-projector');
  const route = opts?.route === 'stage' ? '/stage' : `/output?outputId=${encodeURIComponent(outputId)}`;
  const fullscreen = opts?.fullscreen !== false;
  const alwaysOnTop = opts?.alwaysOnTop !== undefined ? Boolean(opts.alwaysOnTop) : opts?.route !== 'stage';
  const title = String(opts?.name || (opts?.route === 'stage' ? 'ChurchFlow AI — Stage Display' : 'ChurchFlow AI — Projector Output'));
  const target = resolveTargetDisplay(opts?.displayId);
  const isPrimary = target.id === screen.getPrimaryDisplay().id;

  const existing = outputWindows.get(outputId);
  if (existing && !existing.isDestroyed()) {
    existing.setBounds(target.bounds);
    existing.setFullScreen(fullscreen && (!isPrimary || opts?.forceFullscreenPrimary !== false));
    existing.setAlwaysOnTop(alwaysOnTop, alwaysOnTop ? 'screen-saver' : 'normal');
    existing.show();
    existing.focus();
    return { ok: true, displayId: target.id, outputId };
  }

  const useFullscreen = fullscreen && (!isPrimary || opts?.forceFullscreenPrimary === true);
  const win = new BrowserWindow({
    x: target.bounds.x,
    y: target.bounds.y,
    width: useFullscreen ? target.bounds.width : Math.min(1280, target.bounds.width),
    height: useFullscreen ? target.bounds.height : Math.min(720, target.bounds.height),
    fullscreen: useFullscreen,
    frame: !useFullscreen,
    alwaysOnTop,
    backgroundColor: opts?.route === 'stage' ? '#05080f' : '#000000',
    title,
    icon: path.join(__dirname, 'assets', 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  if (alwaysOnTop) {
    // 'screen-saver' level keeps Windows taskbar & ordinary windows behind active projection
    win.setAlwaysOnTop(true, 'screen-saver');
  }
  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'), { hash: route });

  win.webContents.on('did-finish-load', () => {
    if (lastLiveState && !win.isDestroyed()) {
      win.webContents.send('churchflow:live-state', lastLiveState);
    }
  });

  win.on('closed', () => {
    outputWindows.delete(outputId);
    if (outputId === 'main-projector') projectorWindow = null;
    if (outputId === 'stage-monitor') stageWindow = null;
  });

  outputWindows.set(outputId, win);
  if (outputId === 'main-projector') projectorWindow = win;
  if (outputId === 'stage-monitor') stageWindow = win;
  return { ok: true, displayId: target.id, outputId };
}

function openProjectorOnDisplay(displayId) {
  const res = openOrFocusOutputWindow({
    outputId: 'main-projector',
    displayId,
    route: 'output',
    fullscreen: true,
    alwaysOnTop: true,
    name: 'ChurchFlow AI — Main Congregation Projector',
  });
  return res.displayId;
}

app.whenReady().then(() => {
  // Automatically allow microphone / audio input permissions for this single-operator local desktop app
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
    if (permission === 'media' || permission === 'display-capture' || permission === 'audioCapture') {
      callback(true);
      return;
    }
    callback(false);
  });

  // Enable system audio loopback via desktopCapturer when requested
  if (session.defaultSession.setDisplayMediaRequestHandler) {
    session.defaultSession.setDisplayMediaRequestHandler((_request, callback) => {
      desktopCapturer.getSources({ types: ['screen'] }).then((sources) => {
        if (sources[0]) {
          callback({ video: sources[0], audio: 'loopback' });
        } else {
          callback({});
        }
      }).catch(() => callback({}));
    });
  }

  createMainWindow();

  screen.on('display-added', broadcastDisplaysChanged);
  screen.on('display-removed', () => {
    broadcastDisplaysChanged();
    // Keep open outputs alive on valid displays when an external monitor disconnects
    for (const [id, win] of outputWindows.entries()) {
      if (!win || win.isDestroyed()) continue;
      const target = resolveTargetDisplay(null);
      if (win.isVisible()) {
        win.setBounds(target.bounds);
        if (lastLiveState) win.webContents.send('churchflow:live-state', lastLiveState);
      }
      if (id === 'main-projector') projectorWindow = win;
    }
  });
  screen.on('display-metrics-changed', broadcastDisplaysChanged);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// ================= IPC BRIDGE =================
ipcMain.handle('churchflow:get-displays', () => {
  const primaryId = screen.getPrimaryDisplay().id;
  return screen.getAllDisplays().map((d) => ({
    id: d.id,
    label: d.label || `Display ${d.id}`,
    bounds: d.bounds,
    isPrimary: d.id === primaryId,
  }));
});

ipcMain.handle('churchflow:open-projector', (_ev, displayId) => {
  const id = openProjectorOnDisplay(displayId);
  return { ok: true, displayId: id };
});

ipcMain.handle('churchflow:close-projector', () => {
  if (projectorWindow && !projectorWindow.isDestroyed()) {
    projectorWindow.close();
    projectorWindow = null;
  }
  return { ok: true };
});

ipcMain.handle('churchflow:open-stage', (_ev, displayId) => {
  const all = screen.getAllDisplays();
  const target = all.find((d) => d.id === displayId) || all[0];
  if (stageWindow && !stageWindow.isDestroyed()) {
    stageWindow.setBounds(target.bounds);
    stageWindow.show();
    stageWindow.focus();
    return { ok: true, displayId: target.id };
  }
  stageWindow = new BrowserWindow({
    x: target.bounds.x + 24,
    y: target.bounds.y + 24,
    width: Math.min(1280, target.bounds.width - 48),
    height: Math.min(720, target.bounds.height - 48),
    backgroundColor: '#05080f',
    title: 'ChurchFlow AI — Stage Display',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  stageWindow.setMenuBarVisibility(false);
  stageWindow.loadURL(`file://${path.join(__dirname, '../dist/index.html')}#/stage`);
  stageWindow.on('closed', () => {
    stageWindow = null;
  });
  return { ok: true, displayId: target.id };
});

ipcMain.handle('churchflow:close-stage', () => {
  const win = outputWindows.get('stage-monitor') || stageWindow;
  if (win && !win.isDestroyed()) win.close();
  outputWindows.delete('stage-monitor');
  stageWindow = null;
  return { ok: true };
});

ipcMain.handle('churchflow:open-output', (_ev, opts) => {
  return openOrFocusOutputWindow(opts || {});
});

ipcMain.handle('churchflow:close-output', (_ev, outputId) => {
  const id = String(outputId || '');
  const win = outputWindows.get(id);
  if (win && !win.isDestroyed()) win.close();
  outputWindows.delete(id);
  return { ok: true };
});

ipcMain.handle('churchflow:set-output-visible', (_ev, opts) => {
  const id = String(opts?.outputId || 'main-projector');
  const win = outputWindows.get(id);
  if (!win || win.isDestroyed()) return { ok: false };
  if (opts?.visible) {
    win.show();
    if (opts?.fullscreen !== false) win.setFullScreen(true);
    if (opts?.alwaysOnTop !== undefined) {
      win.setAlwaysOnTop(Boolean(opts.alwaysOnTop), opts.alwaysOnTop ? 'screen-saver' : 'normal');
    }
  } else {
    win.hide();
  }
  return { ok: true };
});

ipcMain.on('churchflow:send-live-state', (_ev, state) => {
  lastLiveState = state;
  for (const win of outputWindows.values()) {
    if (win && !win.isDestroyed()) {
      win.webContents.send('churchflow:live-state', state);
    }
  }
  if (projectorWindow && !projectorWindow.isDestroyed()) {
    projectorWindow.webContents.send('churchflow:live-state', state);
  }
});

ipcMain.handle('churchflow:get-system-audio-sources', async () => {
  const sources = await desktopCapturer.getSources({ types: ['screen', 'window'] });
  return sources.map((s) => ({ id: s.id, name: s.name }));
});

ipcMain.handle('churchflow:get-ai-status', () => {
  const cfg = readConfig();
  return {
    hasDeepgramKey: Boolean(cfg.deepgramApiKey),
    hasOpenAiKey: Boolean(cfg.openAiApiKey),
    openAiModel: cfg.openAiModel || 'gpt-4o-mini',
    mode: 'desktop-ipc',
  };
});

function getLicenseAcceptFile() {
  return path.join(app.getPath('userData'), 'churchflow-ai-license.json');
}

ipcMain.handle('churchflow:get-license-state', () => {
  let accepted = false;
  try {
    const f = getLicenseAcceptFile();
    if (fs.existsSync(f)) {
      const parsed = JSON.parse(fs.readFileSync(f, 'utf8'));
      accepted = Boolean(parsed?.accepted);
    }
  } catch {
    accepted = false;
  }
  let text = '';
  try {
    const licPath = path.join(__dirname, '..', 'LICENSE');
    if (fs.existsSync(licPath)) text = fs.readFileSync(licPath, 'utf8');
  } catch {
    text = '';
  }
  return { accepted, text };
});

ipcMain.handle('churchflow:accept-license', () => {
  try {
    fs.writeFileSync(
      getLicenseAcceptFile(),
      JSON.stringify({ accepted: true, acceptedAt: new Date().toISOString() }, null, 2),
      { mode: 0o600 }
    );
    return { ok: true };
  } catch {
    return { ok: false };
  }
});

ipcMain.handle('churchflow:save-ai-config', (_ev, incoming) => {
  const existing = readConfig();
  const next = {
    deepgramApiKey: incoming?.deepgramApiKey || existing.deepgramApiKey || '',
    openAiApiKey: incoming?.openAiApiKey || existing.openAiApiKey || '',
    openAiBaseUrl: (incoming?.openAiBaseUrl || existing.openAiBaseUrl || 'https://api.openai.com/v1').replace(/\/$/, ''),
    openAiModel: incoming?.openAiModel || existing.openAiModel || 'gpt-4o-mini',
  };
  writeConfig(next);
  return {
    hasDeepgramKey: Boolean(next.deepgramApiKey),
    hasOpenAiKey: Boolean(next.openAiApiKey),
    openAiModel: next.openAiModel,
    mode: 'desktop-ipc',
  };
});

ipcMain.handle('churchflow:deepgram-token', () => {
  const cfg = readConfig();
  if (!cfg.deepgramApiKey) {
    return { error: 'No Deepgram API key configured. Open Settings → AI Keys to enter your key.' };
  }
  return { apiKey: cfg.deepgramApiKey };
});

ipcMain.handle('churchflow:analyze-semantic', async (_ev, payload) => {
  const cfg = readConfig();
  if (!cfg.openAiApiKey) return { suggestions: [] };
  try {
    const prompt = `You are a real-time church Bible reference assistant. Analyze the pastor's latest spoken sentence using prior context. Return ONLY JSON: {"suggestions":[{"reference":"Book Ch:V1-V2","confidence":0-100,"type":"exact_reference"|"exact_quotation"|"bible_story"|"semantic_match"|"related_teaching","reason":"short reason"}]}. Never invent references. Prefer books: ${(payload.availableBooks || []).join(', ')}.`;
    const resp = await fetch(`${cfg.openAiBaseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.openAiApiKey}`,
      },
      body: JSON.stringify({
        model: cfg.openAiModel || 'gpt-4o-mini',
        temperature: 0.1,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: prompt },
          {
            role: 'user',
            content: `Recent context:\n${(payload.context || []).join('\n')}\n\nLatest sentence:\n"${payload.sentence}"`,
          },
        ],
      }),
    });
    if (!resp.ok) return { suggestions: [] };
    const data = await resp.json();
    const json = JSON.parse(data.choices?.[0]?.message?.content || '{}');
    return { suggestions: Array.isArray(json.suggestions) ? json.suggestions.slice(0, 5) : [] };
  } catch {
    return { suggestions: [] };
  }
});
