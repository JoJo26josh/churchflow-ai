import React from 'react';

export const Logo: React.FC<{ compact?: boolean; size?: 'sm' | 'md' | 'lg'; badge?: string }> = ({
  compact = false,
  size = 'md',
  badge = 'AI',
}) => {
  const iconBox =
    size === 'lg' ? 'h-10 w-10 rounded-xl' : size === 'sm' ? 'h-7 w-7 rounded-lg' : 'h-8 w-8 rounded-lg';
  const svgSize = size === 'lg' ? 'w-5 h-5' : size === 'sm' ? 'w-4 h-4' : 'w-[18px] h-[18px]';

  return (
    <div className="flex items-center gap-2.5 select-none">
      <div
        className={`${iconBox} relative flex items-center justify-center border border-indigo-400/25 bg-gradient-to-br from-indigo-500/20 via-charcoal-800 to-purple-600/20 shadow-inner shrink-0`}
      >
        <svg viewBox="0 0 32 32" className={svgSize} aria-hidden="true">
          <defs>
            <linearGradient id="cf-logo-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#60a5fa" />
              <stop offset="55%" stopColor="#6366f1" />
              <stop offset="100%" stopColor="#a78bfa" />
            </linearGradient>
          </defs>
          <path d="M16 5v22M9 12h14" stroke="url(#cf-logo-grad)" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="16" cy="12" r="1.4" fill="#f8fafc" />
        </svg>
      </div>
      {!compact && (
        <div className="leading-none">
          <div className="flex items-center gap-1.5">
            <span className="font-sans font-semibold tracking-tight text-slate-100 text-[15px]">
              ChurchFlow
            </span>
            <span className="rounded bg-indigo-500/15 border border-indigo-400/30 px-1 py-0.5 font-mono text-[9px] font-semibold tracking-wider text-indigo-300 uppercase">
              {badge}
            </span>
          </div>
          <p className="mt-0.5 text-[9.5px] font-medium tracking-wider uppercase text-slate-500">
            Live Scripture Engine
          </p>
        </div>
      )}
    </div>
  );
};
