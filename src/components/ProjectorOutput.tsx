import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, Radio } from 'lucide-react';
import { loadPersistedOutputState, subscribeLiveOutput } from '../engines/presentationEngine';
import {
  formatOutputDimensions,
  getEffectiveOutputDimensions,
  loadOutputsConfig,
  subscribeOutputsConfig,
} from '../services/outputsStore';
import type { LiveOutputState, OutputScreenConfig } from '../types/app';
import { SlideCanvas } from './SlideCanvas';

// Dedicated distraction-free Projector Output route (/#/output?outputId=<id>).
// Supports MULTIPLE simultaneous displays, custom aspect ratios / pixel dimensions
// (e.g. 8×6, 10×7, 16×9, 4×3, 21×9, portrait 9×16), fit modes, independent vs duplicate
// scripture routing, and automatic display scaling. NEVER renders private stage notes.

function getOutputIdFromHash(): string {
  try {
    const hash = window.location.hash || '';
    const qIdx = hash.indexOf('?');
    if (qIdx !== -1) {
      const params = new URLSearchParams(hash.slice(qIdx + 1));
      const id = params.get('outputId');
      if (id) return id.trim();
    }
  } catch {
    // ignore
  }
  return 'main-projector';
}

export const ProjectorOutput: React.FC = () => {
  const [outputId, setOutputId] = useState<string>(getOutputIdFromHash);
  const [outputs, setOutputs] = useState<OutputScreenConfig[]>(() => loadOutputsConfig());
  const [liveState, setLiveState] = useState<LiveOutputState>(() => loadPersistedOutputState());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showBar, setShowBar] = useState(true);
  const timerRef = useRef<number | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const revealBriefly = useCallback(() => {
    setShowBar(true);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setShowBar(false), 2400);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await (rootRef.current || document.documentElement).requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore if blocked by iframe sandbox
    }
  }, []);

  useEffect(() => {
    const unsubLive = subscribeLiveOutput((next) => setLiveState(next));
    const unsubOut = subscribeOutputsConfig((list) => setOutputs(list));
    const onHash = () => setOutputId(getOutputIdFromHash());
    revealBriefly();

    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.key === 'Escape' && window.churchflowDesktop) {
        window.churchflowDesktop.closeOutput(getOutputIdFromHash()).catch(() => {});
      }
    };
    window.addEventListener('hashchange', onHash);
    document.addEventListener('fullscreenchange', onFs);
    window.addEventListener('keydown', onKey);
    return () => {
      unsubLive();
      unsubOut();
      window.removeEventListener('hashchange', onHash);
      document.removeEventListener('fullscreenchange', onFs);
      window.removeEventListener('keydown', onKey);
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [revealBriefly, toggleFullscreen]);

  const outputCfg =
    outputs.find((o) => o.id === outputId) ||
    outputs.find((o) => o.mode !== 'stage') ||
    null;

  const { w, h } = outputCfg
    ? getEffectiveOutputDimensions(outputCfg)
    : { w: 16, h: 9 };
  const ratio = w / h;
  const fitMode = outputCfg?.fitMode || 'contain';

  // Route content cleanly: Independent outputs display their own assigned scripture;
  // Duplicate/Congregation outputs follow the live main presentation. Private stage notes NEVER appear here.
  const activeScripture =
    outputCfg?.mode === 'independent' && outputCfg.independentScripture
      ? outputCfg.independentScripture
      : liveState.scripture;

  const projOn = liveState.projectionOn ?? liveState.isLive;
  const screenOn = liveState.screenOn ?? !liveState.isBlanked;
  const isStandby = !projOn || !activeScripture;

  const boxStyle: React.CSSProperties =
    fitMode === 'fill'
      ? { width: '100vw', height: '100vh' }
      : fitMode === 'cover'
        ? {
            width: `max(100vw, ${(ratio * 100).toFixed(4)}vh)`,
            height: `max(100vh, ${(100 / ratio).toFixed(4)}vw)`,
          }
        : {
            width: `min(100vw, ${(ratio * 100).toFixed(4)}vh)`,
            height: `min(100vh, ${(100 / ratio).toFixed(4)}vw)`,
          };

  return (
    <div
      ref={rootRef}
      onMouseMove={revealBriefly}
      onTouchStart={revealBriefly}
      onDoubleClick={toggleFullscreen}
      data-output-id={outputId}
      data-output-mode={outputCfg?.mode || 'congregation'}
      data-output-ratio={`${w}x${h}`}
      className={`fixed inset-0 bg-black flex items-center justify-center overflow-hidden ${
        showBar ? 'cursor-default' : 'cursor-none'
      }`}
    >
      <div className="relative" style={boxStyle}>
        <SlideCanvas
          scripture={activeScripture}
          theme={liveState.theme}
          isLive={projOn}
          isBlanked={!screenOn}
          blankMode="black"
          isStandby={screenOn && isStandby}
          outputWidth={w}
          outputHeight={h}
          autoScale={outputCfg?.autoScale ?? true}
          scaleMultiplier={outputCfg?.scaleMultiplier ?? 1}
          disableAspectVideo
          transitionKey={`${outputId}-${activeScripture?.reference}-${activeScripture?.translation}-${liveState.theme.id}`}
          className="h-full w-full"
        />
      </div>

      {/* Auto-hiding minimal display bar */}
      <div
        className={`fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-full border border-white/15 bg-black/75 px-3 py-1.5 backdrop-blur-md transition-opacity duration-300 ${
          showBar ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <span className="flex items-center gap-1.5 font-mono text-[10px] text-emerald-400">
          <Radio className="h-3 w-3" />
          {outputCfg ? `${outputCfg.name.toUpperCase()} · ${formatOutputDimensions(outputCfg)}` : '16:9 SYNC'}
        </span>
        <span className="h-3 w-px bg-white/15" />
        <button
          type="button"
          onClick={toggleFullscreen}
          className="flex items-center gap-1.5 text-[11px] font-medium text-slate-200 hover:text-white"
        >
          {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          {isFullscreen ? 'Exit' : 'Fullscreen'}
        </button>
      </div>
    </div>
  );
};
