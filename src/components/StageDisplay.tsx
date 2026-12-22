import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, Clock, AlertTriangle, CheckCircle2, MessageSquare } from 'lucide-react';
import {
  computeTimerDisplay,
  formatDurationMMSS,
  loadPersistedStageState,
  subscribeStageState,
} from '../engines/stageSync';
import type { StageDisplayState } from '../types/app';

// Dedicated Preacher / Worship-Leader Stage Display (/#/stage).
// STRICTLY ISOLATED from the Congregation Projector (/#/output) via churchflow-stage-v1.
// Private notes, clocks, and timers NEVER appear on the congregation screen.

export const StageDisplay: React.FC = () => {
  const [stage, setStage] = useState<StageDisplayState>(() => loadPersistedStageState());
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showHud, setShowHud] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const hudTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const unsub = subscribeStageState((next) => setStage(next));
    const tick = window.setInterval(() => setNowMs(Date.now()), 250);
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      unsub();
      window.clearInterval(tick);
      document.removeEventListener('fullscreenchange', onFs);
    };
  }, []);

  const revealHud = () => {
    setShowHud(true);
    if (hudTimerRef.current) window.clearTimeout(hudTimerRef.current);
    hudTimerRef.current = window.setTimeout(() => setShowHud(false), 2600);
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) await rootRef.current?.requestFullscreen();
      else await document.exitFullscreen();
    } catch {
      // ignore
    }
  };

  const { config, timer, notes, currentScripture, upcomingScripture } = stage;
  const tInfo = computeTimerDisplay(timer, nowMs);
  const clockStr = new Date(nowMs).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: config.clockFormat === '12h',
  });

  const timerColor =
    tInfo.urgency === 'overtime'
      ? 'text-red-400 animate-pulse'
      : tInfo.urgency === 'warn2'
        ? 'text-red-400'
        : tInfo.urgency === 'warn1'
          ? 'text-amber-300'
          : 'text-emerald-300';

  const visibleNotes = notes.filter((n) => n.text.trim().length > 0);
  const hasTopRow = config.showClock || config.showTimer;

  return (
    <div
      ref={rootRef}
      onMouseMove={revealHud}
      onDoubleClick={toggleFullscreen}
      data-stage-display="true"
      className="fixed inset-0 flex flex-col justify-between bg-[#050608] p-6 sm:p-10 text-slate-100 select-none overflow-hidden"
    >
      {/* Top Row: Large Clock & Configurable Timer */}
      {hasTopRow && (
        <header className="grid grid-cols-1 gap-6 sm:grid-cols-2 items-center border-b border-white/10 pb-6 shrink-0">
          {config.showClock ? (
            <div className="space-y-1">
              <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.22em] text-slate-400">
                <Clock className="h-3.5 w-3.5 text-indigo-400" />
                Stage Clock ({config.clockFormat.toUpperCase()})
              </div>
              <div className="font-mono text-5xl sm:text-7xl font-bold tracking-tight text-white tabular-nums">
                {clockStr}
              </div>
            </div>
          ) : (
            <div />
          )}

          {config.showTimer && (
            <div className="space-y-1 sm:text-right">
              <div className="flex items-center gap-2 sm:justify-end font-mono text-xs uppercase tracking-[0.22em] text-slate-400">
                {tInfo.urgency === 'overtime' && <AlertTriangle className="h-4 w-4 text-red-400" />}
                <span>
                  {tInfo.overtime
                    ? 'Over Time'
                    : timer.mode === 'countdown'
                      ? timer.running
                        ? 'Countdown'
                        : 'Timer Paused'
                      : 'Elapsed'}
                </span>
              </div>
              <div
                data-stage-timer="true"
                data-urgency={tInfo.urgency}
                className={`font-mono text-6xl sm:text-8xl font-extrabold tracking-tight tabular-nums ${timerColor}`}
              >
                {tInfo.overtime ? '+' : ''}
                {formatDurationMMSS(tInfo.displaySec)}
              </div>
              {tInfo.urgency === 'warn1' && (
                <div className="font-mono text-xs uppercase tracking-widest text-amber-300">
                  Warning · Approaching End
                </div>
              )}
              {tInfo.urgency === 'warn2' && (
                <div className="font-mono text-xs uppercase tracking-widest text-red-400">
                  Final Minute
                </div>
              )}
            </div>
          )}
        </header>
      )}

      {/* Middle: Current Scripture & Upcoming Passage */}
      <main className="flex-1 grid grid-cols-1 gap-6 lg:grid-cols-12 items-start py-6 min-h-0 overflow-hidden">
        <section
          className={`flex flex-col justify-center gap-4 min-h-0 overflow-y-auto ${
            config.showNotes ? 'lg:col-span-7' : 'lg:col-span-12'
          }`}
        >
          {(config.showCurrentRef || config.showCurrentText) && (
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 sm:p-8 space-y-3">
              <div className="font-mono text-xs uppercase tracking-[0.2em] text-indigo-300">
                Current Scripture {currentScripture ? `· ${currentScripture.translation}` : ''}
              </div>
              {config.showCurrentRef && (
                <h1 className="text-3xl sm:text-5xl font-bold text-white tracking-tight">
                  {currentScripture ? currentScripture.reference : 'No scripture on air'}
                </h1>
              )}
              {config.showCurrentText && currentScripture && (
                <p className="font-serif text-xl sm:text-3xl leading-relaxed text-slate-200">
                  {currentScripture.text}
                </p>
              )}
            </div>
          )}

          {config.showUpcoming && (
            <div className="rounded-xl border border-indigo-400/25 bg-indigo-500/[0.07] p-5 space-y-1.5">
              <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-indigo-300">
                Up Next
              </div>
              {upcomingScripture ? (
                <>
                  <div className="text-xl sm:text-2xl font-semibold text-white">
                    {upcomingScripture.reference}{' '}
                    <span className="font-mono text-xs text-indigo-300">
                      {upcomingScripture.translation}
                    </span>
                  </div>
                  <p className="line-clamp-2 font-serif text-base sm:text-lg text-slate-300">
                    {upcomingScripture.text}
                  </p>
                </>
              ) : (
                <div className="text-sm text-slate-400">No upcoming scripture queued</div>
              )}
            </div>
          )}
        </section>

        {/* Private Stage Notes (Strictly Stage Only — NEVER Congregation!) */}
        {config.showNotes && (
          <aside className="lg:col-span-5 flex flex-col gap-3 max-h-full overflow-y-auto rounded-2xl border border-amber-400/30 bg-amber-500/[0.05] p-5">
            <div className="flex items-center justify-between border-b border-amber-400/20 pb-2.5">
              <span className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.2em] text-amber-300">
                <MessageSquare className="h-3.5 w-3.5" />
                Private Stage Notes
              </span>
              <span className="rounded bg-amber-400/15 px-2 py-0.5 font-mono text-[9.5px] font-bold uppercase text-amber-200">
                Stage Only
              </span>
            </div>

            {visibleNotes.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-400">
                No active reminders from operator.
              </p>
            ) : (
              <div className="space-y-3">
                {visibleNotes.map((n) => (
                  <div
                    key={n.id}
                    className={`rounded-xl border px-4 py-3 text-lg sm:text-2xl leading-snug transition-colors ${
                      n.completed
                        ? 'border-white/10 bg-white/[0.02] text-slate-500 line-through'
                        : n.highlighted
                          ? 'border-amber-400/80 bg-amber-400/20 text-amber-50 font-semibold shadow-lg shadow-amber-500/10'
                          : 'border-white/15 bg-white/[0.06] text-white'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {n.completed && <CheckCircle2 className="h-5 w-5 shrink-0 mt-1 text-emerald-400" />}
                      <span className="flex-1 break-words">{n.text}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </aside>
        )}
      </main>

      {/* Subtle footer tag */}
      <footer className="flex items-center justify-between border-t border-white/10 pt-3 font-mono text-[10px] uppercase tracking-[0.2em] text-slate-500 shrink-0">
        <span>Stage Display · Not Shown to Congregation</span>
        <span>Double-click for Fullscreen</span>
      </footer>

      {/* Auto-hiding fullscreen control HUD */}
      <div
        className={`fixed bottom-4 right-4 flex items-center gap-2 rounded-full border border-white/15 bg-black/80 px-3 py-1.5 text-xs text-white backdrop-blur transition-opacity ${
          showHud ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <span className="font-mono text-[10px] text-emerald-300">STAGE SYNC</span>
        <button
          type="button"
          onClick={toggleFullscreen}
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-white/15"
        >
          {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          {isFullscreen ? 'Exit' : 'Fullscreen'}
        </button>
      </div>
    </div>
  );
};
