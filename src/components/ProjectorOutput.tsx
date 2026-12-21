import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, Radio } from 'lucide-react';
import { loadPersistedOutputState, subscribeLiveOutput } from '../engines/presentationEngine';
import type { LiveOutputState } from '../types/app';
import { SlideCanvas } from './SlideCanvas';

// Dedicated distraction-free 16:9 Projector Output route (/#/output).
// Driven instantly by Electron IPC (secondary display window) or BroadcastChannel/localStorage.

export const ProjectorOutput: React.FC = () => {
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
    const unsubscribe = subscribeLiveOutput((next) => setLiveState(next));
    revealBriefly();

    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.key === 'Escape' && window.churchflowDesktop) {
        window.churchflowDesktop.closeProjector().catch(() => {});
      }
    };
    document.addEventListener('fullscreenchange', onFs);
    window.addEventListener('keydown', onKey);
    return () => {
      unsubscribe();
      document.removeEventListener('fullscreenchange', onFs);
      window.removeEventListener('keydown', onKey);
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [revealBriefly, toggleFullscreen]);

  const projOn = liveState.projectionOn ?? liveState.isLive;
  const screenOn = liveState.screenOn ?? !liveState.isBlanked;
  const isStandby = !projOn || !liveState.scripture;

  return (
    <div
      ref={rootRef}
      onMouseMove={revealBriefly}
      onTouchStart={revealBriefly}
      onDoubleClick={toggleFullscreen}
      className={`fixed inset-0 bg-black flex items-center justify-center overflow-hidden ${
        showBar ? 'cursor-default' : 'cursor-none'
      }`}
    >
      <div
        className="relative"
        style={{
          width: 'min(100vw, 177.7778vh)',
          height: 'min(100vh, 56.25vw)',
        }}
      >
        <SlideCanvas
          scripture={liveState.scripture}
          theme={liveState.theme}
          isLive={projOn}
          isBlanked={!screenOn}
          blankMode="black"
          isStandby={screenOn && isStandby}
          transitionKey={`${liveState.scripture?.reference}-${liveState.scripture?.translation}-${liveState.theme.id}`}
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
          16:9 SYNC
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
