import type { OutputScreenConfig } from '../types/app';

// Persistent Multi-Output Screen Configuration Store.
// Syncs live across Dashboard, all /#/output?outputId=... windows, and /#/stage windows
// via localStorage + BroadcastChannel('churchflow-outputs-v1').

const OUTPUTS_KEY = 'churchflow_outputs_v1';
const OUTPUTS_CHANNEL = 'churchflow-outputs-v1';

export const ASPECT_PRESETS: Array<{
  label: string;
  sizeMode: 'ratio' | 'pixels';
  width: number;
  height: number;
  orientation: 'landscape' | 'portrait';
}> = [
  { label: '16 × 9 (HD/LED)', sizeMode: 'ratio', width: 16, height: 9, orientation: 'landscape' },
  { label: '16 × 10 (Widescreen)', sizeMode: 'ratio', width: 16, height: 10, orientation: 'landscape' },
  { label: '4 × 3 (Projector)', sizeMode: 'ratio', width: 4, height: 3, orientation: 'landscape' },
  { label: '8 × 6 (Hall Wall)', sizeMode: 'ratio', width: 8, height: 6, orientation: 'landscape' },
  { label: '10 × 7 (Stage Screen)', sizeMode: 'ratio', width: 10, height: 7, orientation: 'landscape' },
  { label: '21 × 9 (Ultrawide)', sizeMode: 'ratio', width: 21, height: 9, orientation: 'landscape' },
  { label: '9 × 16 (Portrait LED)', sizeMode: 'ratio', width: 9, height: 16, orientation: 'portrait' },
  { label: '1920 × 1080 px', sizeMode: 'pixels', width: 1920, height: 1080, orientation: 'landscape' },
  { label: '1280 × 800 px', sizeMode: 'pixels', width: 1280, height: 800, orientation: 'landscape' },
  { label: '1024 × 768 px', sizeMode: 'pixels', width: 1024, height: 768, orientation: 'landscape' },
];

export function getDefaultOutputs(): OutputScreenConfig[] {
  return [
    {
      id: 'main-projector',
      name: 'Main Congregation Projector',
      type: 'congregation',
      mode: 'congregation',
      displayId: null,
      enabled: true,
      sizeMode: 'ratio',
      width: 16,
      height: 9,
      orientation: 'landscape',
      fitMode: 'contain',
      autoScale: true,
      scaleMultiplier: 1,
      alwaysOnTop: true,
      fullscreen: true,
      independentScripture: null,
    },
    {
      id: 'stage-monitor',
      name: 'Preacher Stage Display',
      type: 'stage',
      mode: 'stage',
      displayId: null,
      enabled: false,
      sizeMode: 'ratio',
      width: 16,
      height: 9,
      orientation: 'landscape',
      fitMode: 'contain',
      autoScale: true,
      scaleMultiplier: 1,
      alwaysOnTop: false,
      fullscreen: true,
      independentScripture: null,
    },
  ];
}

export function getEffectiveOutputDimensions(cfg: Pick<OutputScreenConfig, 'width' | 'height' | 'orientation'>): {
  w: number;
  h: number;
} {
  const rawW = Math.max(1, Number(cfg.width) || 16);
  const rawH = Math.max(1, Number(cfg.height) || 9);
  if (cfg.orientation === 'portrait' && rawW > rawH) return { w: rawH, h: rawW };
  if (cfg.orientation === 'landscape' && rawH > rawW) return { w: rawH, h: rawW };
  return { w: rawW, h: rawH };
}

export function formatOutputDimensions(cfg: OutputScreenConfig): string {
  const { w, h } = getEffectiveOutputDimensions(cfg);
  return cfg.sizeMode === 'pixels' ? `${Math.round(w)}×${Math.round(h)} px` : `${w}×${h}`;
}

export function createNewOutputConfig(base?: Partial<OutputScreenConfig>, index = 1): OutputScreenConfig {
  const id = `out-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  return {
    id,
    name: base?.name || `Output Screen ${index}`,
    type: base?.type || 'secondary',
    mode: base?.mode || 'duplicate',
    displayId: base?.displayId ?? null,
    enabled: base?.enabled ?? true,
    sizeMode: base?.sizeMode || 'ratio',
    width: base?.width || 16,
    height: base?.height || 9,
    orientation: base?.orientation || 'landscape',
    fitMode: base?.fitMode || 'contain',
    autoScale: base?.autoScale ?? true,
    scaleMultiplier: base?.scaleMultiplier ?? 1,
    alwaysOnTop: base?.alwaysOnTop ?? (base?.mode !== 'stage'),
    fullscreen: base?.fullscreen ?? true,
    duplicateOfId: base?.duplicateOfId ?? 'main-projector',
    independentScripture: base?.independentScripture ?? null,
  };
}

let outputsBc: BroadcastChannel | null = null;
function getChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  if (!outputsBc) {
    outputsBc = new BroadcastChannel(OUTPUTS_CHANNEL);
  }
  return outputsBc;
}

export function loadOutputsConfig(): OutputScreenConfig[] {
  try {
    const raw = localStorage.getItem(OUTPUTS_KEY);
    if (!raw) return getDefaultOutputs();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // ignore storage errors
  }
  return getDefaultOutputs();
}

export function saveOutputsConfig(list: OutputScreenConfig[]): void {
  try {
    localStorage.setItem(OUTPUTS_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
  try {
    getChannel()?.postMessage({ type: 'outputs-updated', outputs: list });
  } catch {
    // ignore
  }
}

export function subscribeOutputsConfig(cb: (list: OutputScreenConfig[]) => void): () => void {
  const ch = getChannel();
  const onMsg = (ev: MessageEvent) => {
    if (ev.data?.type === 'outputs-updated' && Array.isArray(ev.data.outputs)) {
      cb(ev.data.outputs);
    }
  };
  const onStorage = (ev: StorageEvent) => {
    if (ev.key === OUTPUTS_KEY && ev.newValue) {
      try {
        const parsed = JSON.parse(ev.newValue);
        if (Array.isArray(parsed)) cb(parsed);
      } catch {
        // ignore
      }
    }
  };
  ch?.addEventListener('message', onMsg);
  window.addEventListener('storage', onStorage);
  return () => {
    ch?.removeEventListener('message', onMsg);
    window.removeEventListener('storage', onStorage);
  };
}
