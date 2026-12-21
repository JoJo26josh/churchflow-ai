import React, { useState } from 'react';
import { X, Upload, Trash2, Download, Check, ArrowLeftRight, BookOpen } from 'lucide-react';
import {
  AUTHORIZED_LICENSED_CATALOG,
  compareAcrossTranslations,
  deleteCustomTranslation,
  ensureTranslationReady,
  importCustomTranslation,
  searchBibleVerses,
  updateSingleVerse,
} from '../services/bibleDb';
import { parseBibleReference } from '../lib/bibleData';
import type { BibleTranslation, BibleVerse, ScriptureGroup } from '../types/app';

interface TranslationsModalProps {
  open: boolean;
  onClose: () => void;
  translations: BibleTranslation[];
  defaultTranslation: string;
  onSetDefault: (code: string) => void;
  onChanged: () => Promise<void>;
  onSendToProjector: (grp: ScriptureGroup) => void;
  notify: (msg: string, kind?: 'success' | 'error' | 'info') => void;
}

export const TranslationsModal: React.FC<TranslationsModalProps> = ({
  open,
  onClose,
  translations,
  defaultTranslation,
  onSetDefault,
  onChanged,
  onSendToProjector,
  notify,
}) => {
  const [tab, setTab] = useState<'library' | 'import' | 'compare'>('library');

  // Import state
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [format, setFormat] = useState<'json' | 'csv' | 'txt'>('json');
  const [rawText, setRawText] = useState('');
  const [authorized, setAuthorized] = useState(false);
  const [importing, setImporting] = useState(false);

  // Compare state
  const [compareRef, setCompareRef] = useState('John 3:16');
  const [compareResults, setCompareResults] = useState<ScriptureGroup[]>([]);

  // Quick edit verse state
  const [editQuery, setEditQuery] = useState('');
  const [editResults, setEditResults] = useState<BibleVerse[]>([]);
  const [editingVerse, setEditingVerse] = useState<BibleVerse | null>(null);

  if (!open) return null;

  const handleFile = async (file: File) => {
    const text = await file.text();
    setRawText(text);
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.csv')) setFormat('csv');
    else if (lower.endsWith('.txt')) setFormat('txt');
    else setFormat('json');
  };

  const handleDownloadSample = () => {
    const sample = JSON.stringify(
      [
        {
          book: 'John',
          chapter: 3,
          verse: 16,
          text: 'For God so loved the world, that he gave his one and only Son, that whoever believes in him should not perish, but have eternal life.',
        },
        {
          book: 'Psalms',
          chapter: 23,
          verse: 1,
          text: 'Yahweh is my shepherd: I shall lack nothing.',
        },
      ],
      null,
      2
    );
    const blob = new Blob([sample], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'churchflow-bible-template.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authorized) {
      notify('Please confirm this Bible text is public domain or licensed for church projection.', 'error');
      return;
    }
    setImporting(true);
    try {
      const res = await importCustomTranslation({ code, name, description, rawText, format });
      await onChanged();
      notify(
        `Imported ${res.importedCount} verses into ${res.translation.code}${res.skippedCount ? ` (${res.skippedCount} skipped)` : ''}`,
        'success'
      );
      setCode('');
      setName('');
      setDescription('');
      setRawText('');
      setAuthorized(false);
      setTab('library');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Import failed', 'error');
    } finally {
      setImporting(false);
    }
  };

  const handleCompare = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseBibleReference(compareRef);
    if (!parsed) {
      notify('Enter a valid reference like "John 3:16" or "Psalms 23:1-3".', 'error');
      return;
    }
    const range = parsed.verseSpec.split('-').map((n) => parseInt(n.trim(), 10));
    const res = await compareAcrossTranslations(parsed.book, parsed.chapter, range[0] || 1, range[1] || range[0] || 1);
    setCompareResults(res);
    if (res.length === 0) notify('Reference not found in local database.', 'info');
  };

  const handleSearchEdit = async () => {
    const res = await searchBibleVerses(defaultTranslation, editQuery, undefined, 10);
    setEditResults(res);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Bible Translations Manager"
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-charcoal-600 bg-charcoal-900 shadow-broadcast">
        <div className="flex items-center justify-between border-b border-charcoal-750 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-4 w-4 text-indigo-400" />
            <div>
              <h2 className="text-sm font-semibold text-white">Bible Translations &amp; Library</h2>
              <p className="text-[11px] text-slate-400">
                Stored offline in local IndexedDB. Import authorized TXT, CSV, or JSON Bible databases.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-charcoal-800 hover:text-white"
            aria-label="Close translations manager"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex gap-1 border-b border-charcoal-750 bg-charcoal-950 px-5 py-2">
          {([
            { id: 'library', label: 'Translations' },
            { id: 'import', label: 'Import Custom Bible' },
            { id: 'compare', label: 'Compare Translations' },
          ] as const).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === t.id ? 'bg-charcoal-800 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'library' && (
            <div className="space-y-5">
              <div className="space-y-2.5">
                {translations.map((tr) => {
                  const isDef = tr.code === defaultTranslation;
                  return (
                    <div
                      key={tr.code}
                      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${
                        isDef ? 'border-indigo-400/60 bg-indigo-500/[0.06]' : 'border-charcoal-750 bg-charcoal-850'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-charcoal-750 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-300">
                            {tr.code}
                          </span>
                          <span className="text-sm font-semibold text-white">{tr.name}</span>
                          {tr.isBuiltin && (
                            <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[9px] text-emerald-300">
                              PUBLIC DOMAIN
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-slate-400">{tr.description}</p>
                        <p className="mt-1 font-mono text-[10px] text-slate-500">
                          {tr.verseCount > 0 ? `${tr.verseCount.toLocaleString()} verses indexed locally` : 'Ready offline — loads full 66-book Bible on first select'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isDef}
                          onClick={async () => {
                            try {
                              await ensureTranslationReady(tr.code);
                              await onChanged();
                              onSetDefault(tr.code);
                            } catch (err) {
                              notify(err instanceof Error ? err.message : `Failed to load ${tr.code}`, 'error');
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-charcoal-600 bg-charcoal-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-charcoal-750 disabled:opacity-60"
                        >
                          {isDef ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                              Default
                            </>
                          ) : (
                            'Set Default'
                          )}
                        </button>
                        {!tr.isBuiltin && (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await deleteCustomTranslation(tr.code);
                                if (isDef) onSetDefault('KJV');
                                await onChanged();
                                notify(`Deleted translation ${tr.code}`, 'info');
                              } catch (err) {
                                notify(err instanceof Error ? err.message : 'Delete failed', 'error');
                              }
                            }}
                            className="rounded-lg border border-red-500/30 bg-red-500/10 p-1.5 text-red-300 hover:bg-red-500/20"
                            title="Delete custom translation"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Authorized / Licensed Translations (Bring Your Own Copy — never scraped or bundled without license) */}
              <div className="space-y-2.5 border-t border-charcoal-750 pt-4">
                <div>
                  <h3 className="text-xs font-semibold text-white">Licensed Translations (Bring Your Own Authorized Copy)</h3>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    NKJV, ESV, NIV, and AMP are copyrighted and are never scraped or illegally bundled. Import a licensed TXT, CSV, or JSON copy you own, or use an authorized publisher API.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {AUTHORIZED_LICENSED_CATALOG.filter(
                    (cat) => !translations.some((t) => t.code.toUpperCase() === cat.code)
                  ).map((cat) => (
                    <div
                      key={cat.code}
                      className="flex flex-col justify-between gap-2 rounded-xl border border-charcoal-750 bg-charcoal-900/70 p-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-charcoal-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                            {cat.code}
                          </span>
                          <span className="text-xs font-medium text-white truncate">{cat.name}</span>
                        </div>
                        <p className="mt-1 text-[10.5px] leading-snug text-slate-400">{cat.integrationNote}</p>
                        <p className="mt-0.5 font-mono text-[9.5px] text-slate-500">{cat.publisher}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setCode(cat.code);
                          setName(cat.name);
                          setDescription(`Licensed ${cat.code} import (${cat.publisher})`);
                          setTab('import');
                        }}
                        className="w-fit rounded-md border border-indigo-400/40 bg-indigo-500/10 px-2.5 py-1 text-[10.5px] font-medium text-indigo-200 hover:bg-indigo-500/20"
                      >
                        Import Licensed Copy →
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Inline verse editor */}
              <div className="space-y-2.5 border-t border-charcoal-750 pt-4">
                <h3 className="text-xs font-semibold text-white">Edit Local Verse Text ({defaultTranslation})</h3>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={editQuery}
                    onChange={(e) => setEditQuery(e.target.value)}
                    placeholder="Find verse to edit (e.g., John 3:16)"
                    className="flex-1 rounded-lg border border-charcoal-600 bg-charcoal-850 px-3 py-1.5 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={handleSearchEdit}
                    className="rounded-lg bg-charcoal-800 border border-charcoal-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-charcoal-750"
                  >
                    Find
                  </button>
                </div>
                {editResults.map((v) => (
                  <div key={v.id} className="rounded-lg border border-charcoal-700 bg-charcoal-850 p-3 text-xs">
                    {editingVerse?.id === v.id ? (
                      <div className="space-y-2">
                        <textarea
                          rows={2}
                          value={editingVerse.text}
                          onChange={(e) => setEditingVerse({ ...editingVerse, text: e.target.value })}
                          className="w-full rounded border border-charcoal-600 bg-charcoal-900 p-2 text-xs text-white"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingVerse(null)}
                            className="text-slate-400 hover:text-white"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await updateSingleVerse(editingVerse);
                              setEditingVerse(null);
                              await handleSearchEdit();
                              notify(`Updated ${v.book} ${v.chapter}:${v.verse}`, 'success');
                            }}
                            className="rounded bg-indigo-600 px-2.5 py-1 text-white"
                          >
                            Save Verse
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="font-semibold text-indigo-300">
                            {v.book} {v.chapter}:{v.verse}
                          </span>
                          <p className="mt-0.5 text-slate-300">{v.text}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setEditingVerse({ ...v })}
                          className="shrink-0 text-indigo-400 hover:text-indigo-200"
                        >
                          Edit
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'import' && (
            <form onSubmit={handleImport} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs text-slate-300">Short Code</label>
                  <input
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="e.g., WEB"
                    className="w-full rounded-lg border border-charcoal-600 bg-charcoal-850 px-3 py-2 font-mono text-xs uppercase text-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs text-slate-300">Translation Name</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., World English Bible (Public Domain)"
                    className="w-full rounded-lg border border-charcoal-600 bg-charcoal-850 px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-charcoal-600 bg-charcoal-850 p-3">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-indigo-300 hover:text-indigo-200">
                  <Upload className="h-4 w-4" />
                  Select .json, .csv, or .txt Bible file
                  <input type="file" accept=".json,.csv,.txt" className="sr-only" onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} />
                </label>
                <div className="flex items-center gap-3">
                  <select
                    value={format}
                    onChange={(e) => setFormat(e.target.value as 'json' | 'csv' | 'txt')}
                    className="rounded border border-charcoal-600 bg-charcoal-900 px-2 py-1 text-[11px] font-mono text-slate-200"
                  >
                    <option value="json">JSON</option>
                    <option value="csv">CSV</option>
                    <option value="txt">TXT</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleDownloadSample}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Sample JSON
                  </button>
                </div>
              </div>

              <textarea
                rows={7}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder={'TXT example: Genesis 1:1 | In the beginning God created...\nCSV headers: reference,text OR book,chapter,verse,text'}
                className="w-full rounded-lg border border-charcoal-600 bg-charcoal-850 p-3 font-mono text-xs text-slate-200 placeholder:text-slate-500"
              />

              <div className="rounded-lg border border-charcoal-750 bg-charcoal-900/80 p-3 text-[10.5px] leading-relaxed text-slate-400">
                <div className="mb-1 font-semibold text-slate-200">Controlled Book Abbreviation Validation</div>
                <p>
                  Imported books are validated against the canonical 66-book Bible list and standard abbreviations (invalid book names or out-of-range chapters are safely skipped):
                </p>
                <p className="mt-1 font-mono text-[10px] text-indigo-300">
                  GEN=Genesis · EXO=Exodus · JOS=Joshua · PSA=Psalms · MAT=Matthew · JHN=John · ROM=Romans · 1CO=1 Corinthians · PHP=Philippians · REV=Revelation
                </p>
              </div>

              <label className="flex cursor-pointer items-start gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={authorized}
                  onChange={(e) => setAuthorized(e.target.checked)}
                  className="mt-0.5 rounded border-charcoal-600 bg-charcoal-850 text-indigo-500"
                />
                <span>I confirm this Bible text is public domain or authorized for projection in our church.</span>
              </label>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={importing}
                  className="rounded-lg bg-gradient-to-r from-accent-blue to-purple-600 px-4 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
                >
                  {importing ? 'Validating & Importing…' : 'Import Translation'}
                </button>
              </div>
            </form>
          )}

          {tab === 'compare' && (
            <div className="space-y-4">
              <form onSubmit={handleCompare} className="flex gap-2">
                <input
                  value={compareRef}
                  onChange={(e) => setCompareRef(e.target.value)}
                  placeholder="Reference e.g., John 3:16 or Psalms 23:1-3"
                  className="flex-1 rounded-lg border border-charcoal-600 bg-charcoal-850 px-3 py-2 text-xs text-white"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  Compare
                </button>
              </form>

              {compareResults.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  Enter a reference above to compare it across all installed translations.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {compareResults.map((grp) => (
                    <div key={`${grp.translation}-${grp.reference}`} className="rounded-xl border border-charcoal-700 bg-charcoal-850 p-4 flex flex-col justify-between gap-3">
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-white">{grp.reference}</span>
                          <span className="rounded bg-charcoal-750 px-1.5 py-0.5 font-mono text-[10px] text-indigo-300">
                            {grp.translation}
                          </span>
                        </div>
                        <p className="mt-2 font-serif text-sm leading-relaxed text-slate-200">{grp.text}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onSendToProjector(grp);
                          onClose();
                        }}
                        className="self-start rounded-md border border-indigo-400/35 bg-indigo-500/15 px-2.5 py-1 text-[11px] font-medium text-indigo-200 hover:bg-indigo-500/25"
                      >
                        Display {grp.translation} on Projector
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
