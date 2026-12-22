import React from 'react';
import type { LiveOutputState, ScriptureTheme } from '../types/app';

export interface SlideCanvasProps {
  scripture: LiveOutputState['scripture'];
  theme: ScriptureTheme;
  isLive?: boolean;
  isBlanked?: boolean;
  blankMode?: 'black' | 'background';
  isStandby?: boolean;
  churchLabel?: string;
  className?: string;
  transitionKey?: string;
  emptyLabel?: string;
  outputWidth?: number;
  outputHeight?: number;
  autoScale?: boolean;
  scaleMultiplier?: number;
  disableAspectVideo?: boolean;
}

function getFontFamilyClass(family: ScriptureTheme['fontFamily']): string {
  if (family === 'sans') return 'font-sans';
  if (family === 'display') return 'font-sans tracking-[-0.025em]';
  return 'font-serif';
}

function getShadowStyle(shadow: ScriptureTheme['textShadow']): string {
  if (shadow === 'none') return 'none';
  if (shadow === 'soft') return '0 2px 12px rgba(0,0,0,0.55)';
  return '0 3px 22px rgba(0,0,0,0.78), 0 1px 4px rgba(0,0,0,0.9)';
}

// Responsive automatic display scaling tuned for ANY aspect ratio (16:9, 4:3, 8:6, 10:7, 21:9, portrait 9:16)
// and any scripture length so text fills comfortably without ever overflowing or cropping.
function computeAdaptiveSize(
  text: string,
  base: number,
  options?: { outputWidth?: number; outputHeight?: number; autoScale?: boolean; scaleMultiplier?: number; refLen?: number }
): { fontCss: string; refScale: number; lineHeightAdj: number } {
  const mult = Math.max(0.55, Math.min(1.65, options?.scaleMultiplier ?? 1));
  if (options?.autoScale === false) {
    const manualCqw = Math.max(1.2, Math.min(9.5, base * mult));
    return { fontCss: `${manualCqw}cqw`, refScale: mult, lineHeightAdj: 0 };
  }

  const len = Math.max(1, text.trim().length);
  const w = Math.max(1, options?.outputWidth ?? 16);
  const h = Math.max(1, options?.outputHeight ?? 9);
  const ratio = w / h; // <1 portrait, ~1.33 4:3/8:6, ~1.78 16:9, ~2.33 21:9

  let size = base;
  if (len > 480) size = Math.max(1.75, base * 0.56);
  else if (len > 340) size = Math.max(1.95, base * 0.66);
  else if (len > 240) size = Math.max(2.15, base * 0.78);
  else if (len > 150) size = Math.max(2.45, base * 0.88);
  else if (len < 65 && ratio <= 1.9) size = Math.min(base * 1.12, base + 0.45);

  // Adapt cleanly for ultrawide (height-constrained!) vs square/portrait (width-constrained!) displays
  const portraitBoost = ratio < 0.85 ? 1.38 : ratio < 1.15 ? 1.15 : 1.0;
  const widthFactor = Math.max(1.15, Math.min(7.8, size * mult * portraitBoost));

  // Height budget in cqh so ultrawide 21:9 & very long verses NEVER clip vertically!
  const estCharsPerLine = Math.max(18, Math.round(36 * Math.min(2.2, ratio)));
  const estLines = Math.max(1, Math.ceil(len / estCharsPerLine));
  const refReserve = (options?.refLen ?? 12) > 22 ? 15 : 12;
  const maxCqhPerLine = Math.max(2.6, (78 - refReserve) / (estLines * 1.34));
  const heightCapCqh = Math.min(maxCqhPerLine, ratio > 1.9 ? 7.2 : 9.8) * mult;

  const lineHeightAdj = estLines >= 6 ? -0.14 : estLines >= 4 ? -0.08 : 0;
  return {
    fontCss: `min(${widthFactor.toFixed(2)}cqw, ${heightCapCqh.toFixed(2)}cqh)`,
    refScale: ratio < 0.85 ? mult * 1.15 : ratio > 2.0 ? mult * 0.88 : mult,
    lineHeightAdj,
  };
}

export const SlideCanvas: React.FC<SlideCanvasProps> = ({
  scripture,
  theme,
  isBlanked = false,
  blankMode = 'black',
  isStandby = false,
  churchLabel = 'ChurchFlow AI',
  className = '',
  transitionKey,
  emptyLabel = 'No scripture displayed',
  outputWidth,
  outputHeight,
  autoScale = true,
  scaleMultiplier = 1,
  disableAspectVideo = false,
}) => {
  const aspectCls = disableAspectVideo ? '' : 'aspect-video';
  const renderBackground = (overrideOpacity?: number) => {
    const scrim = overrideOpacity ?? theme.overlayOpacity ?? 0.3;
    if (theme.backgroundType === 'image' && theme.backgroundImage) {
      return (
        <>
          <img
            src={theme.backgroundImage}
            alt=""
            className="absolute inset-0 h-full w-full object-cover select-none pointer-events-none"
            draggable={false}
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{ backgroundColor: `rgba(5, 7, 12, ${scrim})` }}
          />
        </>
      );
    }
    if (theme.backgroundType === 'gradient' && theme.backgroundGradient) {
      return (
        <>
          <div
            className="absolute inset-0"
            style={{ backgroundColor: theme.backgroundColor, backgroundImage: theme.backgroundGradient }}
          />
          {scrim > 0 && (
            <div
              className="absolute inset-0 pointer-events-none"
              style={{ backgroundColor: `rgba(5, 7, 12, ${scrim * 0.65})` }}
            />
          )}
        </>
      );
    }
    return <div className="absolute inset-0" style={{ backgroundColor: theme.backgroundColor || '#090b10' }} />;
  };

  if (isBlanked && blankMode === 'black') {
    return (
      <div
        className={`relative w-full ${aspectCls} overflow-hidden bg-black ${className}`}
        style={{ containerType: 'size' }}
        data-projector-state="blanked-black"
      />
    );
  }

  if (isBlanked && blankMode === 'background') {
    return (
      <div
        className={`relative w-full ${aspectCls} overflow-hidden bg-black ${className}`}
        style={{ containerType: 'size' }}
        data-projector-state="blanked-bg"
      >
        {renderBackground(0.18)}
      </div>
    );
  }

  if (isStandby) {
    return (
      <div
        className={`relative w-full ${aspectCls} overflow-hidden bg-[#050608] flex items-center justify-center ${className}`}
        style={{ containerType: 'size' }}
        data-projector-state="standby"
      >
        <div className="flex flex-col items-center gap-[1.8cqw] opacity-35 select-none">
          <div
            className="flex items-center justify-center rounded-[1.4cqw] border border-white/10 bg-white/[0.03]"
            style={{ width: '5.5cqw', height: '5.5cqw' }}
          >
            <svg viewBox="0 0 32 32" className="w-[3cqw] h-[3cqw]">
              <defs>
                <linearGradient id="cf-st-g" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#60a5fa" />
                  <stop offset="100%" stopColor="#a78bfa" />
                </linearGradient>
              </defs>
              <path d="M16 5v22M9 12h14" stroke="url(#cf-st-g)" strokeWidth="2.6" strokeLinecap="round" />
            </svg>
          </div>
          <span
            className="font-sans font-medium uppercase tracking-[0.22em] text-slate-300"
            style={{ fontSize: '1.2cqw' }}
          >
            {churchLabel}
          </span>
        </div>
      </div>
    );
  }

  if (!scripture) {
    return (
      <div
        className={`relative w-full ${aspectCls} overflow-hidden bg-[#080a0f] flex items-center justify-center ${className}`}
        style={{ containerType: 'size' }}
        data-projector-state="empty"
      >
        {renderBackground(0.45)}
        <span className="relative z-10 text-slate-400 font-medium" style={{ fontSize: '2cqw' }}>
          {emptyLabel}
        </span>
      </div>
    );
  }

  const sizing = computeAdaptiveSize(scripture.text, theme.fontSize, {
    outputWidth,
    outputHeight,
    autoScale,
    scaleMultiplier,
    refLen: scripture.reference.length,
  });
  const effectiveLineHeight = Math.max(1.12, theme.lineHeight + sizing.lineHeightAdj);
  const alignClass =
    theme.textAlign === 'left' ? 'text-left items-start' : theme.textAlign === 'right' ? 'text-right items-end' : 'text-center items-center';
  const vClass =
    theme.layout === 'lower-third' || theme.verticalAlign === 'bottom'
      ? 'justify-end pb-[6cqh]'
      : theme.verticalAlign === 'top'
        ? 'justify-start pt-[8cqh]'
        : 'justify-center';
  const animClass =
    theme.transition === 'instant' || theme.animation === 'none'
      ? ''
      : theme.animation === 'rise'
        ? 'animate-slide-in'
        : 'animate-fade-in';

  const shadowCss = getShadowStyle(theme.textShadow);

  const innerContent = (
    <>
      <div
        className={getFontFamilyClass(theme.fontFamily)}
        style={{
          fontSize: sizing.fontCss,
          fontWeight: theme.fontWeight,
          lineHeight: effectiveLineHeight,
          color: theme.textColor,
          textShadow: shadowCss,
          textWrap: 'balance',
          overflowWrap: 'anywhere',
          maxWidth: theme.layout === 'lower-third' ? '100%' : '94%',
          ...(theme.scriptureBgColor
            ? {
                backgroundColor: theme.scriptureBgColor,
                padding: '1.2cqh 2cqw',
                borderRadius: '0.8cqw',
              }
            : {}),
        }}
      >
        {scripture.text}
      </div>

      <div
        className={`mt-[3.2cqh] flex flex-wrap items-center gap-[1.1cqw] ${
          (theme.referenceAlign || theme.textAlign) === 'center'
            ? 'justify-center'
            : (theme.referenceAlign || theme.textAlign) === 'right'
              ? 'justify-end'
              : 'justify-start'
        }`}
        style={{
          width: '100%',
        }}
      >
        <span
          className={`${getFontFamilyClass(theme.referenceFontFamily || 'sans')} uppercase`}
          style={{
            fontSize: `min(${((theme.referenceFontSize ?? Math.max(1.45, Math.min(2.15, theme.fontSize * 0.52))) * sizing.refScale).toFixed(2)}cqw, ${(4.6 * sizing.refScale).toFixed(2)}cqh)`,
            fontWeight: theme.referenceFontWeight || '600',
            letterSpacing: `${theme.referenceLetterSpacing ?? 0.08}em`,
            color: theme.referenceColor,
            textShadow: shadowCss,
            ...(theme.referenceBgColor
              ? {
                  backgroundColor: theme.referenceBgColor,
                  padding: '0.35cqh 1.1cqw',
                  borderRadius: '0.5cqw',
                }
              : {}),
          }}
        >
          {scripture.reference}
        </span>
        {theme.showTranslation && scripture.translation && (
          <span
            className="rounded-[0.4cqw] border border-white/25 bg-black/40 px-[0.8cqw] py-[0.22cqw] font-mono font-medium uppercase tracking-[0.1em]"
            style={{
              fontSize: `min(${(1.15 * sizing.refScale).toFixed(2)}cqw, 2.8cqh)`,
              color: theme.referenceColor,
            }}
          >
            {scripture.translation}
          </span>
        )}
      </div>
    </>
  );

  return (
    <div
      className={`relative w-full ${aspectCls} overflow-hidden bg-black select-none ${className}`}
      style={{ containerType: 'size' }}
      data-projector-state="active"
    >
      {renderBackground()}

      <div
        key={transitionKey || `${scripture.reference}-${scripture.translation}`}
        className={`relative z-10 flex h-full w-full flex-col px-[7cqw] py-[5cqh] ${vClass} ${alignClass} ${animClass}`}
      >
        {theme.layout === 'lower-third' ? (
          <div
            className={`w-full rounded-[1cqw] border border-white/15 bg-black/72 px-[3.2cqw] py-[2.4cqh] backdrop-blur-md flex flex-col ${alignClass}`}
          >
            {innerContent}
          </div>
        ) : theme.layout === 'card' ? (
          <div
            className={`w-full max-w-[92%] rounded-[1.4cqw] border border-white/12 bg-black/45 px-[4.2cqw] py-[4.5cqh] backdrop-blur-sm flex flex-col ${alignClass}`}
          >
            {innerContent}
          </div>
        ) : (
          innerContent
        )}
      </div>
    </div>
  );
};
