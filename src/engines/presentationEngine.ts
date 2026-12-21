import { BUILTIN_THEMES } from '../data/themes';
import type { LiveOutputState } from '../types/app';

// Cross-window Presentation Engine Sync.
// Automatically uses native Electron IPC (direct to dedicated secondary-monitor BrowserWindow)
// when running as the downloadable desktop app, and falls back seamlessly to
// BroadcastChannel + localStorage inside web browsers / installed PWAs.

const CHANNEL_NAME = 'churchflow-projector-v2';
const STORAGE_KEY = 'churchflow_live_output_v2';

export function getDefaultLiveOutputState(): LiveOutputState {
  return {
    scripture: null,
    theme: BUILTIN_THEMES[0],
    isLive: false,
    isBlanked: false,
    blankMode: 'black',
    updatedAt: Date.now(),
  };
}

export function loadPersistedOutputState(): LiveOutputState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LiveOutputState;
      if (parsed && parsed.theme) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return getDefaultLiveOutputState();
}

export function publishLiveOutput(state: LiveOutputState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota issues
  }
  if (window.churchflowDesktop) {
    window.churchflowDesktop.sendLiveState(state);
  }
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      ch.postMessage(state);
      ch.close();
    } catch {
      // ignore
    }
  }
}

export function subscribeLiveOutput(onState: (state: LiveOutputState) => void): () => void {
  const cleanups: Array<() => void> = [];

  if (window.churchflowDesktop) {
    cleanups.push(window.churchflowDesktop.onLiveState(onState));
  }

  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      ch.onmessage = (ev) => {
        if (ev.data?.theme) onState(ev.data as LiveOutputState);
      };
      cleanups.push(() => ch.close());
    } catch {
      // ignore
    }
  }

  const onStorage = (ev: StorageEvent) => {
    if (ev.key === STORAGE_KEY && ev.newValue) {
      try {
        const parsed = JSON.parse(ev.newValue) as LiveOutputState;
        if (parsed?.theme) onState(parsed);
      } catch {
        // ignore
      }
    }
  };
  window.addEventListener('storage', onStorage);
  cleanups.push(() => window.removeEventListener('storage', onStorage));

  return () => cleanups.forEach((fn) => fn());
}

export async function openProjectorDisplay(displayId?: number): Promise<{ usedNative: boolean; blocked?: boolean }> {
  if (window.churchflowDesktop) {
    await window.churchflowDesktop.openProjector(displayId);
    return { usedNative: true };
  }
  const win = window.open(
    `${window.location.origin}${window.location.pathname}#/output`,
    'ChurchFlowProjectorOutput',
    'width=1280,height=720,menubar=no,toolbar=no,location=no,status=no'
  );
  if (!win) return { usedNative: false, blocked: true };
  win.focus();
  return { usedNative: false };
}
