import type { StageDisplayState, StageNote, StageTimerState } from '../types/app';

// Isolated Stage Display sync channel (churchflow-stage-v1).
// STRICTLY SEPARATE from the congregation projector channel (churchflow-projector-v2)
// so private stage notes, clocks, timers, and reminders can NEVER appear on /#/output.

const STAGE_CHANNEL = 'churchflow-stage-v1';
const STAGE_STORAGE_KEY = 'churchflow_stage_v1';

export function getDefaultStageTimer(): StageTimerState {
  return {
    mode: 'countdown',
    durationSec: 25 * 60, // 25 minutes default sermon timer
    elapsedSec: 0,
    running: false,
    startedAtMs: null,
    warn1Sec: 5 * 60, // amber warning at 5 min left
    warn2Sec: 60, // red urgent warning at 1 min left
  };
}

export function getDefaultStageState(): StageDisplayState {
  return {
    config: {
      showClock: true,
      clockFormat: '12h',
      showTimer: true,
      showCurrentRef: true,
      showCurrentText: true,
      showUpcoming: true,
      showNotes: true,
    },
    timer: getDefaultStageTimer(),
    notes: [],
    currentScripture: null,
    upcomingScripture: null,
    updatedAt: Date.now(),
  };
}

export function loadPersistedStageState(): StageDisplayState {
  try {
    const raw = localStorage.getItem(STAGE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StageDisplayState;
      if (parsed && parsed.config && parsed.timer && Array.isArray(parsed.notes)) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  return getDefaultStageState();
}

export function publishStageState(state: StageDisplayState): void {
  const stamped: StageDisplayState = { ...state, updatedAt: Date.now() };
  try {
    localStorage.setItem(STAGE_STORAGE_KEY, JSON.stringify(stamped));
  } catch {
    // ignore quota errors
  }
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const ch = new BroadcastChannel(STAGE_CHANNEL);
      ch.postMessage(stamped);
      ch.close();
    } catch {
      // ignore
    }
  }
}

export function subscribeStageState(onState: (state: StageDisplayState) => void): () => void {
  const cleanups: Array<() => void> = [];

  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const ch = new BroadcastChannel(STAGE_CHANNEL);
      ch.onmessage = (ev) => {
        if (ev.data?.config && ev.data?.timer) onState(ev.data as StageDisplayState);
      };
      cleanups.push(() => ch.close());
    } catch {
      // ignore
    }
  }

  const onStorage = (ev: StorageEvent) => {
    if (ev.key === STAGE_STORAGE_KEY && ev.newValue) {
      try {
        const parsed = JSON.parse(ev.newValue) as StageDisplayState;
        if (parsed?.config && parsed?.timer) onState(parsed);
      } catch {
        // ignore
      }
    }
  };
  window.addEventListener('storage', onStorage);
  cleanups.push(() => window.removeEventListener('storage', onStorage));

  return () => cleanups.forEach((fn) => fn());
}

export function openStageDisplay(): { blocked: boolean } {
  const win = window.open(
    `${window.location.origin}${window.location.pathname}#/stage`,
    'ChurchFlowStageDisplay',
    'width=1280,height=720,menubar=no,toolbar=no,location=no,status=no'
  );
  if (!win) return { blocked: true };
  win.focus();
  return { blocked: false };
}

export function computeTimerDisplay(timer: StageTimerState, nowMs = Date.now()): {
  elapsedSec: number;
  displaySec: number;
  overtime: boolean;
  urgency: 'normal' | 'warn1' | 'warn2' | 'overtime';
} {
  const liveDelta = timer.running && timer.startedAtMs ? Math.max(0, (nowMs - timer.startedAtMs) / 1000) : 0;
  const elapsedSec = timer.elapsedSec + liveDelta;

  if (timer.mode === 'countup') {
    return {
      elapsedSec,
      displaySec: Math.floor(elapsedSec),
      overtime: false,
      urgency: 'normal',
    };
  }

  const remaining = timer.durationSec - elapsedSec;
  if (remaining < 0) {
    return {
      elapsedSec,
      displaySec: Math.floor(Math.abs(remaining)),
      overtime: true,
      urgency: 'overtime',
    };
  }
  const remInt = Math.ceil(remaining);
  let urgency: 'normal' | 'warn1' | 'warn2' = 'normal';
  if (remInt <= timer.warn2Sec) urgency = 'warn2';
  else if (remInt <= timer.warn1Sec) urgency = 'warn1';
  return { elapsedSec, displaySec: remInt, overtime: false, urgency };
}

export function formatDurationMMSS(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function makeStageNote(text: string, author: StageNote['author'], highlighted = false): StageNote {
  return {
    id: `sn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    text: text.trim(),
    highlighted,
    completed: false,
    author,
    updatedAt: new Date().toISOString(),
  };
}
