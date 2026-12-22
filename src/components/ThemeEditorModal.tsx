import React, { useEffect, useState } from 'react';
import {
  X,
  Check,
  Save,
  Trash2,
  Upload,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Palette,
} from 'lucide-react';
import { BUILTIN_BACKGROUND_IMAGES } from '../data/themes';
import type { ScriptureTheme } from '../types/app';
import { SlideCanvas } from './SlideCanvas';

interface ThemeEditorModalProps {
  open: boolean;
  onClose: () => void;
  themes: ScriptureTheme[];
  activeThemeId: string;
  previewScripture: {
    reference: string;
    translation: string;
    text: string;
    book: string;
    chapter: number;
    verseStart: number;
    verseEnd: number;
  } | null;
  onApplyTheme: (theme: ScriptureTheme) => void;
  onSaveCustomTheme: (theme: ScriptureTheme) => Promise<void>;
  onDeleteCustomTheme: (id: string) => Promise<void>;
}

const SAMPLE_PREVIEW = {
  reference: 'John 3:16',
  translation: 'KJV',
  text: 'For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.',
  book: 'John',
  chapter: 3,
  verseStart: 16,
  verseEnd: 16,
};

export const ThemeEditorModal: React.FC<ThemeEditorModalProps> = ({
  open,
  onClose,
  themes,
  activeThemeId,
  previewScripture,
  onApplyTheme,
  onSaveCustomTheme,
  onDeleteCustomTheme,
}) => {
  const [draft, setDraft] = useState<ScriptureTheme | null>(null);
  const [saving, setSaving] = useState(false);
  const [customName, setCustomName] = useState('');

  useEffect(() => {
    if (!open) return;
    const base = themes.find((t) => t.id === activeThemeId) || themes[0];
    if (base) {
      setDraft({ ...base });
      setCustomName(base.isBuiltin ? `${base.name} Custom` : base.name);
    }
  }, [open, activeThemeId, themes]);

  if (!open || !draft) return null;

  const update = (patch: Partial<ScriptureTheme>) =>
    setDraft((prev) => (prev ? { ...prev, ...patch } : prev));

  const handleImageUpload = (file: File) => {
    if (file.size > 5 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        update({ backgroundType: 'image', backgroundImage: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveAsNew = async () => {
    setSaving(true);
    try {
      const saved: ScriptureTheme = {
        ...draft,
        id: draft.isBuiltin ? `custom-${Date.now()}` : draft.id,
        name: customName.trim() || 'Custom Theme',
        description: 'Operator-saved custom scripture theme.',
        isBuiltin: false,
      };
      await onSaveCustomTheme(saved);
      setDraft(saved);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Scripture Theme Editor"
    >
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-charcoal-600 bg-charcoal-900 shadow-broadcast">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-charcoal-750 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Palette className="h-4 w-4 text-purple-400" />
            <div>
              <h2 className="text-sm font-semibold text-white">Scripture Theme Editor</h2>
              <p className="text-[11px] text-slate-400">
                Edits preview safely here — the live projector is not interrupted until you click Apply.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-charcoal-800 hover:text-white"
            aria-label="Close theme editor"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12">
          {/* Left: Presets & Live Preview */}
          <div className="space-y-4 border-b border-charcoal-750 p-5 lg:col-span-7 lg:border-b-0 lg:border-r">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-400">
                  Live Theme Preview (16:9)
                </span>
                <span className="font-mono text-[10px] text-indigo-300">
                  Draft: {draft.name}
                </span>
              </div>
              <div className="overflow-hidden rounded-xl border border-charcoal-600 shadow-broadcast">
                <SlideCanvas
                  scripture={previewScripture || SAMPLE_PREVIEW}
                  theme={draft}
                  transitionKey={`${draft.id}-${draft.animation}-${draft.layout}`}
                />
              </div>
            </div>

            <div className="space-y-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-400">
                Ready-Made &amp; Saved Themes
              </span>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {themes.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setDraft({ ...t });
                      setCustomName(t.isBuiltin ? `${t.name} Custom` : t.name);
                    }}
                    className={`group relative overflow-hidden rounded-lg border text-left transition-all ${
                      draft.id === t.id
                        ? 'border-indigo-400 ring-1 ring-indigo-500/40'
                        : 'border-charcoal-700 hover:border-charcoal-500'
                    }`}
                  >
                    <SlideCanvas
                      scripture={{ ...SAMPLE_PREVIEW, text: 'In the beginning God created...' }}
                      theme={t}
                    />
                    <div className="flex items-center justify-between gap-1 bg-charcoal-950 px-2 py-1.5">
                      <span className="truncate text-[11px] font-medium text-slate-200">{t.name}</span>
                      {t.id === activeThemeId && (
                        <Check className="h-3 w-3 shrink-0 text-emerald-400" />
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Controls */}
          <div className="space-y-4 overflow-y-auto p-5 lg:col-span-5">
            {/* Background Type & Assets */}
            <div className="space-y-2">
              <label className="block text-[11px] font-semibold text-slate-300">Background</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['image', 'gradient', 'solid'] as const).map((bt) => (
                  <button
                    key={bt}
                    type="button"
                    onClick={() => update({ backgroundType: bt })}
                    className={`rounded-md border py-1.5 text-xs font-medium capitalize ${
                      draft.backgroundType === bt
                        ? 'border-indigo-400 bg-indigo-500/20 text-white'
                        : 'border-charcoal-600 bg-charcoal-850 text-slate-400'
                    }`}
                  >
                    {bt}
                  </button>
                ))}
              </div>

              {draft.backgroundType === 'image' && (
                <div className="space-y-2 pt-1">
                  <div className="grid grid-cols-3 gap-1.5">
                    {BUILTIN_BACKGROUND_IMAGES.map((img) => (
                      <button
                        key={img.path}
                        type="button"
                        onClick={() => update({ backgroundImage: img.path })}
                        className={`aspect-video overflow-hidden rounded border ${
                          draft.backgroundImage === img.path
                            ? 'border-indigo-400 ring-1 ring-indigo-500/50'
                            : 'border-charcoal-600'
                        }`}
                        title={img.label}
                      >
                        <img src={img.path} alt={img.label} className="h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-charcoal-600 bg-charcoal-850 px-3 py-1.5 text-[11px] font-medium text-indigo-300 hover:border-indigo-400/50">
                    <Upload className="h-3.5 w-3.5" />
                    Upload Background Image
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleImageUpload(f);
                      }}
                    />
                  </label>
                </div>
              )}

              {(draft.backgroundType === 'solid' || draft.backgroundType === 'gradient') && (
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="color"
                    value={draft.backgroundColor}
                    onChange={(e) => update({ backgroundColor: e.target.value })}
                    className="h-8 w-11 cursor-pointer rounded border border-charcoal-600 bg-charcoal-850"
                  />
                  <input
                    type="text"
                    value={draft.backgroundColor}
                    onChange={(e) => update({ backgroundColor: e.target.value })}
                    className="flex-1 rounded-md border border-charcoal-600 bg-charcoal-850 px-2.5 py-1.5 font-mono text-xs text-white"
                  />
                </div>
              )}

              <div>
                <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                  <span>Backdrop Darkness</span>
                  <span className="font-mono">{Math.round(draft.overlayOpacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.85}
                  step={0.05}
                  value={draft.overlayOpacity}
                  onChange={(e) => update({ overlayOpacity: Number(e.target.value) })}
                  className="cf-slider w-full"
                />
              </div>
            </div>

            {/* Typography */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] text-slate-300">Font Family</label>
                <select
                  value={draft.fontFamily}
                  onChange={(e) => update({ fontFamily: e.target.value as ScriptureTheme['fontFamily'] })}
                  className="w-full rounded-md border border-charcoal-600 bg-charcoal-850 px-2 py-1.5 text-xs text-white"
                >
                  <option value="serif">Newsreader Serif</option>
                  <option value="sans">Inter Sans</option>
                  <option value="display">Modern Display</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-300">Font Weight</label>
                <select
                  value={draft.fontWeight}
                  onChange={(e) => update({ fontWeight: e.target.value as ScriptureTheme['fontWeight'] })}
                  className="w-full rounded-md border border-charcoal-600 bg-charcoal-850 px-2 py-1.5 text-xs text-white"
                >
                  <option value="400">Regular (400)</option>
                  <option value="500">Medium (500)</option>
                  <option value="600">Semibold (600)</option>
                  <option value="700">Bold (700)</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] text-slate-300">
                <span>Scripture Size Presets</span>
                <span className="font-mono text-indigo-300">{draft.fontSize.toFixed(1)} cqw</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {([
                  ['Small', 2.8],
                  ['Medium', 3.6],
                  ['Large', 4.3],
                  ['XL', 5.0],
                ] as const).map(([lbl, sz]) => (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => update({ fontSize: sz })}
                    className={`rounded border py-1 text-[10.5px] font-medium ${
                      Math.abs(draft.fontSize - sz) < 0.15
                        ? 'border-indigo-400 bg-indigo-500/20 text-white'
                        : 'border-charcoal-600 bg-charcoal-850 text-slate-300 hover:text-white'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                  <span>Font Size</span>
                  <span className="font-mono">{draft.fontSize.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min={2.2}
                  max={5.4}
                  step={0.1}
                  value={draft.fontSize}
                  onChange={(e) => update({ fontSize: Number(e.target.value) })}
                  className="cf-slider w-full"
                />
              </div>
              <div>
                <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                  <span>Line Spacing</span>
                  <span className="font-mono">{draft.lineHeight.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={1.15}
                  max={1.85}
                  step={0.05}
                  value={draft.lineHeight}
                  onChange={(e) => update({ lineHeight: Number(e.target.value) })}
                  className="cf-slider w-full"
                />
              </div>
            </div>

            {/* Colors & Scripture Background */}
            <div className="grid grid-cols-3 gap-2">
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  aria-label="Scripture Color"
                  value={draft.textColor}
                  onChange={(e) => update({ textColor: e.target.value })}
                  className="h-7 w-8 rounded border border-charcoal-600 bg-charcoal-850"
                />
                <span className="text-[10.5px] text-slate-300">Text</span>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  aria-label="Reference Color"
                  value={draft.referenceColor}
                  onChange={(e) => update({ referenceColor: e.target.value })}
                  className="h-7 w-8 rounded border border-charcoal-600 bg-charcoal-850"
                />
                <span className="text-[10.5px] text-slate-300">Reference</span>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  aria-label="Scripture Background Fill"
                  value={draft.scriptureBgColor || '#000000'}
                  onChange={(e) => update({ scriptureBgColor: e.target.value })}
                  className="h-7 w-8 rounded border border-charcoal-600 bg-charcoal-850"
                />
                <button
                  type="button"
                  onClick={() => update({ scriptureBgColor: undefined })}
                  className="text-[10px] text-slate-400 hover:text-white"
                  title="Clear scripture box fill"
                >
                  {draft.scriptureBgColor ? 'Clear' : 'Box BG'}
                </button>
              </div>
            </div>

            {/* Reference Font Customisation */}
            <div className="rounded-lg border border-charcoal-700 bg-charcoal-950/60 p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-indigo-300">
                  Reference Typography
                </span>
                <span className="font-mono text-[10px] text-slate-400">
                  {(draft.referenceFontSize ?? Math.max(1.45, Math.min(2.15, draft.fontSize * 0.52))).toFixed(2)} cqw
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <select
                  aria-label="Reference Font Family"
                  value={draft.referenceFontFamily || 'sans'}
                  onChange={(e) => update({ referenceFontFamily: e.target.value as ScriptureTheme['fontFamily'] })}
                  className="rounded-md border border-charcoal-600 bg-charcoal-850 px-1.5 py-1 text-[11px] text-white"
                >
                  <option value="sans">Sans</option>
                  <option value="serif">Serif</option>
                  <option value="display">Display</option>
                </select>
                <select
                  aria-label="Reference Font Weight"
                  value={draft.referenceFontWeight || '600'}
                  onChange={(e) => update({ referenceFontWeight: e.target.value as ScriptureTheme['fontWeight'] })}
                  className="rounded-md border border-charcoal-600 bg-charcoal-850 px-1.5 py-1 text-[11px] text-white"
                >
                  <option value="400">Regular</option>
                  <option value="500">Medium</option>
                  <option value="600">Semibold</option>
                  <option value="700">Bold</option>
                </select>
                <select
                  aria-label="Reference Alignment"
                  value={draft.referenceAlign || draft.textAlign}
                  onChange={(e) => update({ referenceAlign: e.target.value as ScriptureTheme['textAlign'] })}
                  className="rounded-md border border-charcoal-600 bg-charcoal-850 px-1.5 py-1 text-[11px] text-white"
                >
                  <option value="left">Left</option>
                  <option value="center">Center</option>
                  <option value="right">Right</option>
                </select>
              </div>

              <div className="grid grid-cols-4 gap-1">
                {([
                  ['Small', 1.4],
                  ['Med', 1.8],
                  ['Large', 2.3],
                  ['XL', 2.9],
                ] as const).map(([lbl, sz]) => (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => update({ referenceFontSize: sz })}
                    className={`rounded border py-0.5 text-[10px] ${
                      Math.abs((draft.referenceFontSize ?? 1.8) - sz) < 0.15
                        ? 'border-indigo-400 bg-indigo-500/20 text-white'
                        : 'border-charcoal-700 bg-charcoal-900 text-slate-400 hover:text-white'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="mb-0.5 flex justify-between text-[10px] text-slate-400">
                    <span>Ref Size</span>
                    <span className="font-mono">{(draft.referenceFontSize ?? 1.8).toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    aria-label="Reference Font Size"
                    min={1.1}
                    max={3.6}
                    step={0.1}
                    value={draft.referenceFontSize ?? Math.max(1.45, Math.min(2.15, draft.fontSize * 0.52))}
                    onChange={(e) => update({ referenceFontSize: Number(e.target.value) })}
                    className="cf-slider w-full"
                  />
                </div>
                <div>
                  <div className="mb-0.5 flex justify-between text-[10px] text-slate-400">
                    <span>Spacing</span>
                    <span className="font-mono">{(draft.referenceLetterSpacing ?? 0.08).toFixed(2)}em</span>
                  </div>
                  <input
                    type="range"
                    aria-label="Reference Letter Spacing"
                    min={0}
                    max={0.35}
                    step={0.01}
                    value={draft.referenceLetterSpacing ?? 0.08}
                    onChange={(e) => update({ referenceLetterSpacing: Number(e.target.value) })}
                    className="cf-slider w-full"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="color"
                  aria-label="Reference Background Color"
                  value={draft.referenceBgColor || '#000000'}
                  onChange={(e) => update({ referenceBgColor: e.target.value })}
                  className="h-6 w-8 rounded border border-charcoal-600 bg-charcoal-850"
                />
                <span className="text-[10.5px] text-slate-300">Reference Background</span>
                {draft.referenceBgColor && (
                  <button
                    type="button"
                    onClick={() => update({ referenceBgColor: undefined })}
                    className="ml-auto text-[10px] text-slate-400 hover:text-white"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {/* Alignment / Layout / Shadow / Animation */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] text-slate-300">Text Align</label>
                <div className="grid grid-cols-3 gap-1">
                  {([
                    { id: 'left', icon: AlignLeft },
                    { id: 'center', icon: AlignCenter },
                    { id: 'right', icon: AlignRight },
                  ] as const).map(({ id, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => update({ textAlign: id })}
                      className={`flex justify-center rounded border py-1.5 ${
                        draft.textAlign === id
                          ? 'border-indigo-400 bg-indigo-500/20 text-white'
                          : 'border-charcoal-600 bg-charcoal-850 text-slate-400'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-300">Layout</label>
                <select
                  value={draft.layout}
                  onChange={(e) => update({ layout: e.target.value as ScriptureTheme['layout'] })}
                  className="w-full rounded-md border border-charcoal-600 bg-charcoal-850 px-2 py-1.5 text-xs text-white"
                >
                  <option value="centered">Full Frame</option>
                  <option value="card">Translucent Card</option>
                  <option value="lower-third">Lower-Third</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-[11px] text-slate-300">Position</label>
                <select
                  value={draft.verticalAlign}
                  onChange={(e) => update({ verticalAlign: e.target.value as ScriptureTheme['verticalAlign'] })}
                  className="w-full rounded-md border border-charcoal-600 bg-charcoal-850 px-1.5 py-1.5 text-[11px] text-white"
                >
                  <option value="top">Top</option>
                  <option value="center">Middle</option>
                  <option value="bottom">Bottom</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-300">Shadow</label>
                <select
                  value={draft.textShadow}
                  onChange={(e) => update({ textShadow: e.target.value as ScriptureTheme['textShadow'] })}
                  className="w-full rounded-md border border-charcoal-600 bg-charcoal-850 px-1.5 py-1.5 text-[11px] text-white"
                >
                  <option value="none">None</option>
                  <option value="soft">Soft</option>
                  <option value="strong">Strong</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-300">Animation</label>
                <select
                  value={draft.animation}
                  onChange={(e) => update({ animation: e.target.value as ScriptureTheme['animation'] })}
                  className="w-full rounded-md border border-charcoal-600 bg-charcoal-850 px-1.5 py-1.5 text-[11px] text-white"
                >
                  <option value="fade">Fade</option>
                  <option value="rise">Rise</option>
                  <option value="none">Instant</option>
                </select>
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={draft.showTranslation}
                onChange={(e) => update({ showTranslation: e.target.checked })}
                className="rounded border-charcoal-600 bg-charcoal-850 text-indigo-500"
              />
              Show translation badge (e.g., KJV)
            </label>

            {/* Save Custom */}
            <div className="space-y-2 border-t border-charcoal-750 pt-3">
              <label className="block text-[11px] text-slate-400">Save As Custom Theme</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="My Sanctuary Theme"
                  className="flex-1 rounded-lg border border-charcoal-600 bg-charcoal-850 px-2.5 py-1.5 text-xs text-white"
                />
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveAsNew}
                  className="inline-flex items-center gap-1 rounded-lg border border-charcoal-600 bg-charcoal-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-charcoal-750"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save
                </button>
                {!draft.isBuiltin && (
                  <button
                    type="button"
                    onClick={() => onDeleteCustomTheme(draft.id)}
                    className="rounded-lg border border-red-500/30 bg-red-500/10 p-1.5 text-red-300 hover:bg-red-500/20"
                    title="Delete custom theme"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-charcoal-750 bg-charcoal-950 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-charcoal-600 px-3.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-charcoal-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onApplyTheme(draft);
              onClose();
            }}
            className="rounded-lg bg-gradient-to-r from-accent-blue to-purple-600 px-4 py-1.5 text-xs font-semibold text-white hover:brightness-110"
          >
            Apply Theme to Projector
          </button>
        </div>
      </div>
    </div>
  );
};
