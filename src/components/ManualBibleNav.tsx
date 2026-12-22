import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Plus,
  MonitorPlay,
  Search,
  Database,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Star,
} from 'lucide-react';
import { makeFavoriteId } from '../services/favoritesStore';
import {
  getAvailableBooks,
  getChapterVerses,
  getChaptersForBook,
  lookupScriptureGroup,
  searchBibleVerses,
  stepScripturePosition,
} from '../services/bibleDb';
import { getReferenceSuggestions, parseBibleReference, tryExpandBookPrefix } from '../lib/bibleData';
import type {
  BibleDbStatus,
  BibleTranslation,
  BibleVerse,
  FavoriteScripture,
  ScriptureGroup,
} from '../types/app';

interface ManualBibleNavProps {
  translations: BibleTranslation[];
  selectedTranslation: string;
  selectedBook: string;
  selectedChapter: number;
  selectedVerse: number;
  dbStatus: BibleDbStatus;
  favorites: FavoriteScripture[];
  onToggleFavorite: (entry: {
    reference: string;
    book: string;
    chapter: number;
    verseStart: number;
    verseEnd: number;
    translation: string;
    text: string;
  }) => void;
  onRetryDb: () => Promise<void>;
  onChangePosition: (pos: {
    translation: string;
    book: string;
    chapter: number;
    verse: number;
  }) => void;
  onSelectVersePreview: (grp: ScriptureGroup) => void;
  onAddToQueue: (grp: ScriptureGroup) => void;
  onDisplayOnProjector: (grp: ScriptureGroup) => void;
  onNotify: (msg: string, kind?: 'success' | 'error' | 'info') => void;
}

export const ManualBibleNav: React.FC<ManualBibleNavProps> = ({
  translations,
  selectedTranslation,
  selectedBook,
  selectedChapter,
  selectedVerse,
  dbStatus,
  favorites,
  onToggleFavorite,
  onRetryDb,
  onChangePosition,
  onSelectVersePreview,
  onAddToQueue,
  onDisplayOnProjector,
  onNotify,
}) => {
  const [books, setBooks] = useState<Array<{ name: string; chapterCount: number }>>([]);
  const [chapters, setChapters] = useState<number[]>([]);
  const [verses, setVerses] = useState<BibleVerse[]>([]);
  const [loadingChapter, setLoadingChapter] = useState(false);
  const [navError, setNavError] = useState<string | null>(null);

  const [refInput, setRefInput] = useState('');
  const [kwResults, setKwResults] = useState<BibleVerse[]>([]);
  const [searchingKw, setSearchingKw] = useState(false);
  const [showRefSugs, setShowRefSugs] = useState(false);
  const [refSugIdx, setRefSugIdx] = useState(0);
  const [enterArmedKey, setEnterArmedKey] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);

  const activeVerseRef = useRef<HTMLButtonElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Load book list whenever translation or DB readiness updates
  useEffect(() => {
    let active = true;
    getAvailableBooks(selectedTranslation).then((list) => {
      if (!active) return;
      setBooks(list);
      if (list.length > 0 && !list.some((b) => b.name.toLowerCase() === selectedBook.toLowerCase())) {
        onChangePosition({
          translation: selectedTranslation,
          book: list[0].name,
          chapter: 1,
          verse: 1,
        });
      }
    });
    return () => {
      active = false;
    };
  }, [selectedTranslation, dbStatus.readiness, dbStatus.verseCount]);

  // Load chapters for selected book
  useEffect(() => {
    let active = true;
    getChaptersForBook(selectedTranslation, selectedBook).then((chs) => {
      if (!active) return;
      setChapters(chs);
      if (chs.length > 0 && !chs.includes(selectedChapter)) {
        onChangePosition({
          translation: selectedTranslation,
          book: selectedBook,
          chapter: chs[0],
          verse: 1,
        });
      }
    });
    return () => {
      active = false;
    };
  }, [selectedTranslation, selectedBook, dbStatus.readiness, dbStatus.verseCount]);

  // Load all verses for selected chapter
  useEffect(() => {
    let active = true;
    setLoadingChapter(true);
    setNavError(null);
    getChapterVerses(selectedTranslation, selectedBook, selectedChapter)
      .then((vs) => {
        if (!active) return;
        setVerses(vs);
        if (vs.length === 0) {
          setNavError(
            `${selectedBook} chapter ${selectedChapter} is not available in ${selectedTranslation}. Try another chapter or import the full translation.`
          );
        } else {
          const clampedVerse = vs.some((v) => v.verse === selectedVerse) ? selectedVerse : vs[0].verse;
          if (clampedVerse !== selectedVerse) {
            onChangePosition({
              translation: selectedTranslation,
              book: selectedBook,
              chapter: selectedChapter,
              verse: clampedVerse,
            });
          }
        }
      })
      .catch((err) => {
        if (!active) return;
        setNavError(err instanceof Error ? err.message : 'Unable to load chapter verses from local database.');
      })
      .finally(() => {
        if (active) setLoadingChapter(false);
      });
    return () => {
      active = false;
    };
  }, [selectedTranslation, selectedBook, selectedChapter, dbStatus.readiness, dbStatus.verseCount]);

  // Keep active verse scrolled into view inside the chapter panel
  useEffect(() => {
    activeVerseRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [selectedVerse, selectedChapter, selectedBook, verses.length]);

  const currentVerseObj = verses.find((v) => v.verse === selectedVerse) || verses[0] || null;

  const getCurrentGroup = async (): Promise<ScriptureGroup | null> => {
    if (!currentVerseObj) {
      onNotify(`No verse loaded for ${selectedBook} ${selectedChapter}.`, 'error');
      return null;
    }
    const grp = await lookupScriptureGroup(
      selectedTranslation,
      currentVerseObj.book,
      currentVerseObj.chapter,
      currentVerseObj.verse
    );
    if (!grp) {
      onNotify('Selected verse could not be read from the local Bible database.', 'error');
      return null;
    }
    return grp;
  };

  const handleSelectVerseRow = async (v: BibleVerse) => {
    onChangePosition({
      translation: selectedTranslation,
      book: v.book,
      chapter: v.chapter,
      verse: v.verse,
    });
    const grp = await lookupScriptureGroup(selectedTranslation, v.book, v.chapter, v.verse);
    if (grp) onSelectVersePreview(grp);
  };

  const handleStep = async (direction: 'prev-verse' | 'next-verse' | 'prev-chapter' | 'next-chapter') => {
    const grp = await stepScripturePosition(
      selectedTranslation,
      selectedBook,
      selectedChapter,
      selectedVerse,
      selectedVerse,
      direction
    );
    if (!grp) {
      onNotify(
        direction.startsWith('next')
          ? `Reached the end of ${selectedTranslation}.`
          : `Already at the start of ${selectedTranslation}.`,
        'info'
      );
      return;
    }
    onChangePosition({
      translation: grp.translation,
      book: grp.book,
      chapter: grp.chapter,
      verse: grp.verseStart,
    });
    onSelectVersePreview(grp);
  };

  const resolveAndApplyGroup = async (
    grp: ScriptureGroup,
    displayNow: boolean,
    keepFocus = true
  ) => {
    const key = `${grp.translation}|${grp.book}|${grp.chapter}|${grp.verseStart}|${grp.verseEnd}`;
    onChangePosition({
      translation: grp.translation,
      book: grp.book,
      chapter: grp.chapter,
      verse: grp.verseStart,
    });
    onSelectVersePreview(grp);
    if (displayNow) {
      onDisplayOnProjector(grp);
      setEnterArmedKey(null);
      setShowRefSugs(false);
    } else {
      setEnterArmedKey(key);
      setShowRefSugs(false);
      onNotify(`Selected ${grp.reference} — press Enter again to display on projector.`, 'info');
    }
    if (keepFocus) searchInputRef.current?.focus();
  };

  const handleSpeedInputChange = (val: string) => {
    // Disarm pending double-Enter immediately when query changes so old verses can NEVER display!
    setEnterArmedKey(null);
    setRefSugIdx(0);
    setShowRefSugs(true);

    // Instant ambiguity-safe abbreviation expansion on Space: "GEN " -> "Genesis ", "JOS " -> "Joshua ", "PHIL " -> "Philippians "
    if (val.endsWith(' ')) {
      const candidate = val.trim();
      if (/^(?:[1-3]\s*)?[A-Za-z.]+$/.test(candidate)) {
        const expanded = tryExpandBookPrefix(candidate);
        if (expanded) {
          setRefInput(`${expanded.name} `);
          return;
        }
      }
    }
    setRefInput(val);
    if (!val.trim()) setKwResults([]);
  };

  const handleUnifiedSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = refInput.trim();
    if (!raw) return;

    const sugs = getReferenceSuggestions(raw, 6);
    const activeSug = showRefSugs && sugs[refSugIdx] ? sugs[refSugIdx] : null;
    const parsed = parseBibleReference(raw);

    // 1) Try exact reference first (or active dropdown suggestion)
    if (parsed || (activeSug && activeSug.kind !== 'book')) {
      const targetBook = activeSug ? activeSug.book : parsed!.book;
      const targetCh = activeSug ? activeSug.chapter : parsed!.chapter;
      const range = parsed ? parsed.verseSpec.split('-').map((n) => parseInt(n.trim(), 10)) : [1, 1];
      const vStart = activeSug ? activeSug.verseStart : range[0] || 1;
      const vEnd = activeSug ? activeSug.verseEnd : range[1] || vStart;

      const grp = await lookupScriptureGroup(selectedTranslation, targetBook, targetCh, vStart, vEnd);
      if (grp) {
        const key = `${grp.translation}|${grp.book}|${grp.chapter}|${grp.verseStart}|${grp.verseEnd}`;
        if (enterArmedKey === key) {
          await resolveAndApplyGroup(grp, true, true);
        } else {
          await resolveAndApplyGroup(grp, false, true);
        }
        return;
      }
      // Fallback: first valid verse of chapter
      const chVs = await getChapterVerses(selectedTranslation, targetBook, targetCh);
      if (chVs.length > 0) {
        const firstGrp = await lookupScriptureGroup(selectedTranslation, targetBook, targetCh, chVs[0].verse);
        if (firstGrp) {
          const key = `${firstGrp.translation}|${firstGrp.book}|${firstGrp.chapter}|${firstGrp.verseStart}|${firstGrp.verseEnd}`;
          await resolveAndApplyGroup(firstGrp, enterArmedKey === key, true);
          return;
        }
      }
      onNotify(`${targetBook} ${targetCh} is not available in ${selectedTranslation}.`, 'error');
      return;
    }

    // 2) If query expands uniquely to a book (e.g., "GEN" or "JOS"), open its chapter 1 verse 1 / fill name
    const uniqueBook = activeSug?.kind === 'book' ? activeSug.book : tryExpandBookPrefix(raw)?.name;
    if (uniqueBook && !raw.includes(' ') && raw.toLowerCase() !== uniqueBook.toLowerCase()) {
      setRefInput(`${uniqueBook} `);
      const grp = await lookupScriptureGroup(selectedTranslation, uniqueBook, 1, 1);
      if (grp) {
        onChangePosition({ translation: selectedTranslation, book: uniqueBook, chapter: 1, verse: 1 });
        onSelectVersePreview(grp);
      }
      setShowRefSugs(true);
      searchInputRef.current?.focus();
      return;
    }

    // 3) Otherwise search words, phrases, people & stories across active Bible DB
    if (kwResults.length > 0 && enterArmedKey) {
      const top = kwResults[0];
      const topKey = `${top.translation}|${top.book}|${top.chapter}|${top.verse}|${top.verse}`;
      if (enterArmedKey === topKey) {
        const grp = await lookupScriptureGroup(top.translation, top.book, top.chapter, top.verse);
        if (grp) {
          await resolveAndApplyGroup(grp, true, true);
          return;
        }
      }
    }

    setSearchingKw(true);
    try {
      const res = await searchBibleVerses(selectedTranslation, raw, undefined, 16);
      setKwResults(res);
      setShowRefSugs(false);
      if (res.length > 0) {
        const first = res[0];
        const grp = await lookupScriptureGroup(first.translation, first.book, first.chapter, first.verse);
        if (grp) await resolveAndApplyGroup(grp, false, true);
      } else {
        onNotify(`No scriptures in ${selectedTranslation} matched "${raw}".`, 'info');
      }
    } finally {
      setSearchingKw(false);
    }
  };

  const handleRetry = async () => {
    setRetrying(true);
    try {
      await onRetryDb();
    } finally {
      setRetrying(false);
    }
  };

  const isFullReady = dbStatus.readiness === 'ready';
  const isLoading = dbStatus.readiness === 'loading-full' || dbStatus.readiness === 'initializing';

  return (
    <section
      aria-label="Manual Bible Navigation"
      className="shrink-0 rounded-xl border border-charcoal-750 bg-charcoal-900 overflow-hidden"
    >
      {/* Header + Database Readiness Status */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-charcoal-750 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <BookOpen className="h-3.5 w-3.5 text-indigo-400" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            Manual Bible Navigation
          </h2>
          <span className="hidden sm:inline font-mono text-[10px] text-slate-500">
            {selectedBook} | Chapter {selectedChapter} | Verse {selectedVerse}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {isFullReady ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 font-mono text-[9.5px] text-emerald-300">
              <CheckCircle2 className="h-2.5 w-2.5" />
              DB Ready · {dbStatus.verseCount.toLocaleString()} verses
            </span>
          ) : isLoading ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-indigo-400/35 bg-indigo-500/10 px-2 py-0.5 font-mono text-[9.5px] text-indigo-300">
              <Database className="h-2.5 w-2.5 animate-pulse" />
              Loading KJV…
            </span>
          ) : (
            <button
              type="button"
              onClick={handleRetry}
              disabled={retrying}
              className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-mono text-[9.5px] text-amber-200 hover:bg-amber-500/25"
              title={dbStatus.error || 'Click to retry loading full KJV Bible'}
            >
              <RefreshCw className={`h-2.5 w-2.5 ${retrying ? 'animate-spin' : ''}`} />
              {dbStatus.verseCount} verses · Retry Full KJV
            </button>
          )}
        </div>
      </div>

      {/* Warning banner only if full KJV failed to load */}
      {dbStatus.readiness === 'starter-only' && dbStatus.error && (
        <div className="flex items-start gap-2 border-b border-amber-500/25 bg-amber-500/[0.08] px-4 py-2 text-[11px] text-amber-200">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span>{dbStatus.error}</span>
        </div>
      )}

      <div className="space-y-3 p-3.5">
        {/* 4 Separate Selectors: Translation | Book | Chapter | Verse */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <label className="space-y-1">
            <span className="block font-mono text-[10px] uppercase tracking-wider text-slate-400">
              Translation
            </span>
            <select
              aria-label="Bible Translation"
              value={selectedTranslation}
              onChange={(e) =>
                onChangePosition({
                  translation: e.target.value,
                  book: selectedBook,
                  chapter: selectedChapter,
                  verse: selectedVerse,
                })
              }
              className="w-full rounded-lg border border-charcoal-600 bg-charcoal-950 px-2.5 py-1.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
            >
              {translations.map((tr) => (
                <option key={tr.code} value={tr.code}>
                  {tr.code}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="block font-mono text-[10px] uppercase tracking-wider text-slate-400">
              Book
            </span>
            <select
              aria-label="Bible Book"
              value={selectedBook}
              onChange={(e) =>
                onChangePosition({
                  translation: selectedTranslation,
                  book: e.target.value,
                  chapter: 1,
                  verse: 1,
                })
              }
              className="w-full rounded-lg border border-charcoal-600 bg-charcoal-950 px-2.5 py-1.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
            >
              {books.map((b) => (
                <option key={b.name} value={b.name}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="block font-mono text-[10px] uppercase tracking-wider text-slate-400">
              Chapter
            </span>
            <select
              aria-label="Bible Chapter"
              value={selectedChapter}
              onChange={(e) =>
                onChangePosition({
                  translation: selectedTranslation,
                  book: selectedBook,
                  chapter: Number(e.target.value),
                  verse: 1,
                })
              }
              className="w-full rounded-lg border border-charcoal-600 bg-charcoal-950 px-2.5 py-1.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
            >
              {chapters.map((ch) => (
                <option key={ch} value={ch}>
                  Chapter {ch}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="block font-mono text-[10px] uppercase tracking-wider text-slate-400">
              Verse
            </span>
            <select
              aria-label="Bible Verse"
              value={selectedVerse}
              onChange={async (e) => {
                const vNum = Number(e.target.value);
                onChangePosition({
                  translation: selectedTranslation,
                  book: selectedBook,
                  chapter: selectedChapter,
                  verse: vNum,
                });
                const grp = await lookupScriptureGroup(selectedTranslation, selectedBook, selectedChapter, vNum);
                if (grp) onSelectVersePreview(grp);
              }}
              className="w-full rounded-lg border border-charcoal-600 bg-charcoal-950 px-2.5 py-1.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
            >
              {verses.map((v) => (
                <option key={v.verse} value={v.verse}>
                  Verse {v.verse}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Unified Search for Scripture (abbreviations, GEN 21 4, words, phrases + Double-Enter display) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="mbn-search-scripture" className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
              Search for Scripture
            </label>
            {enterArmedKey && (
              <span className="font-mono text-[10px] text-amber-300">
                Press Enter again → Display on Projector
              </span>
            )}
          </div>
          <form onSubmit={handleUnifiedSearchSubmit} className="relative flex gap-1.5">
            <input
              ref={searchInputRef}
              id="mbn-search-scripture"
              type="search"
              autoComplete="off"
              value={refInput}
              onFocus={() => setShowRefSugs(true)}
              onBlur={() => window.setTimeout(() => setShowRefSugs(false), 160)}
              onChange={(e) => handleSpeedInputChange(e.target.value)}
              onKeyDown={(e) => {
                const sugs = getReferenceSuggestions(refInput, 6);
                if (e.key === 'ArrowDown' && sugs.length > 0) {
                  e.preventDefault();
                  setShowRefSugs(true);
                  setRefSugIdx((i) => Math.min(sugs.length - 1, i + 1));
                } else if (e.key === 'ArrowUp' && sugs.length > 0) {
                  e.preventDefault();
                  setRefSugIdx((i) => Math.max(0, i - 1));
                } else if (e.key === 'Escape') {
                  setShowRefSugs(false);
                } else if (e.key === 'Tab' && refInput.trim()) {
                  const exp = tryExpandBookPrefix(refInput.trim());
                  if (exp) {
                    e.preventDefault();
                    setRefInput(`${exp.name} `);
                  }
                }
              }}
              placeholder="GEN 21 4, JOS 1 9, PHIL 4 13, or words…"
              className="flex-1 rounded-lg border border-charcoal-600 bg-charcoal-950 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={searchingKw}
              className="inline-flex items-center gap-1 rounded-lg border border-charcoal-600 bg-charcoal-800 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-charcoal-750 disabled:opacity-50"
            >
              <Search className="h-3 w-3" />
              {enterArmedKey ? 'Show' : 'Go'}
            </button>
            {showRefSugs && refInput.trim().length >= 2 && (() => {
              const sugs = getReferenceSuggestions(refInput, 6);
              if (sugs.length === 0) return null;
              return (
                <div
                  role="listbox"
                  aria-label="Manual Search Suggestions"
                  className="absolute left-0 right-0 top-full z-20 mt-1 max-h-48 overflow-y-auto rounded-lg border border-charcoal-600 bg-charcoal-950 shadow-xl"
                >
                  {sugs.map((s, idx) => (
                    <button
                      key={`${s.label}-${s.kind}`}
                      type="button"
                      role="option"
                      aria-selected={idx === refSugIdx}
                      onMouseDown={async (e) => {
                        e.preventDefault();
                        if (s.kind === 'book') {
                          setRefInput(`${s.book} `);
                          setShowRefSugs(true);
                          searchInputRef.current?.focus();
                        } else {
                          const grp = await lookupScriptureGroup(selectedTranslation, s.book, s.chapter, s.verseStart, s.verseEnd);
                          if (grp) {
                            setRefInput(s.label);
                            await resolveAndApplyGroup(grp, false, true);
                          }
                        }
                      }}
                      className={`flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[11.5px] ${
                        idx === refSugIdx ? 'bg-indigo-600/30 text-white' : 'text-slate-300 hover:bg-charcoal-800'
                      }`}
                    >
                      <span className="font-medium">{s.label}</span>
                      <span className="font-mono text-[9.5px] uppercase text-indigo-300">{s.kind}</span>
                    </button>
                  ))}
                </div>
              );
            })()}
          </form>
        </div>

        {/* Search results strip (only when searching phrases/words) */}
        {kwResults.length > 0 && (
          <div className="max-h-36 overflow-y-auto rounded-lg border border-indigo-400/30 bg-indigo-500/[0.06] p-2 space-y-1">
            <div className="flex items-center justify-between px-1 pb-1">
              <span className="font-mono text-[10px] text-indigo-300">
                {kwResults.length} scripture match{kwResults.length === 1 ? '' : 'es'} (click to select · double-click to display)
              </span>
              <button
                type="button"
                onClick={() => {
                  setKwResults([]);
                  setRefInput('');
                  setEnterArmedKey(null);
                }}
                className="text-[10px] text-slate-400 hover:text-white"
              >
                Close
              </button>
            </div>
            {kwResults.map((v) => {
              const refStr = `${v.book} ${v.chapter}:${v.verse}`;
              const isFav = favorites.some((f) => f.id === makeFavoriteId(selectedTranslation, refStr));
              return (
                <div key={v.id} className="flex items-center gap-1 rounded-md px-1 hover:bg-charcoal-800/80">
                  <button
                    type="button"
                    onClick={async () => {
                      const grp = await lookupScriptureGroup(selectedTranslation, v.book, v.chapter, v.verse);
                      if (grp) await resolveAndApplyGroup(grp, false, true);
                    }}
                    onDoubleClick={async () => {
                      const grp = await lookupScriptureGroup(selectedTranslation, v.book, v.chapter, v.verse);
                      if (grp) await resolveAndApplyGroup(grp, true, true);
                    }}
                    className="flex flex-1 items-start gap-2 px-1 py-1 text-left"
                  >
                    <span className="shrink-0 font-mono text-[10.5px] font-semibold text-indigo-300">
                      {refStr}
                    </span>
                    <span className="line-clamp-1 text-[11.5px] text-slate-200">{v.text}</span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite({
                        reference: refStr,
                        book: v.book,
                        chapter: v.chapter,
                        verseStart: v.verse,
                        verseEnd: v.verse,
                        translation: selectedTranslation,
                        text: v.text,
                      });
                    }}
                    aria-label={isFav ? `Remove ${refStr} from favourites` : `Add ${refStr} to favourites`}
                    title={isFav ? 'Remove from Favourites' : 'Save to Favourites'}
                    className={`shrink-0 rounded p-1 ${isFav ? 'text-amber-300' : 'text-slate-500 hover:text-amber-300'}`}
                  >
                    <Star className={`h-3 w-3 ${isFav ? 'fill-amber-300' : ''}`} />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Central Scrollable Chapter Verses Panel */}
        <div
          aria-label={`${selectedBook} Chapter ${selectedChapter} Verses`}
          className="max-h-60 overflow-y-auto rounded-lg border border-charcoal-750 bg-charcoal-950/90 divide-y divide-charcoal-800/80"
        >
          {loadingChapter ? (
            <p className="p-6 text-center text-xs text-slate-400">
              Loading {selectedBook} {selectedChapter}…
            </p>
          ) : navError ? (
            <div className="flex flex-col items-center gap-2 p-6 text-center">
              <AlertTriangle className="h-5 w-5 text-amber-400" />
              <p className="text-xs text-amber-200">{navError}</p>
            </div>
          ) : (
            verses.map((v) => {
              const isSelected = v.verse === selectedVerse;
              const refStr = `${v.book} ${v.chapter}:${v.verse}`;
              const isFav = favorites.some((f) => f.id === makeFavoriteId(selectedTranslation, refStr));
              return (
                <div
                  key={v.id}
                  className={`flex items-start gap-1 pr-2 transition-colors ${
                    isSelected
                      ? 'bg-indigo-500/20 text-white border-l-2 border-indigo-400'
                      : 'text-slate-300 hover:bg-charcoal-850/90 border-l-2 border-transparent'
                  }`}
                >
                  <button
                    ref={isSelected ? activeVerseRef : null}
                    type="button"
                    onClick={() => handleSelectVerseRow(v)}
                    aria-selected={isSelected}
                    className="flex flex-1 items-start gap-2.5 px-3 py-2 text-left"
                  >
                    <span
                      className={`mt-0.5 w-6 shrink-0 font-mono text-[11px] font-semibold tabular-nums ${
                        isSelected ? 'text-indigo-300' : 'text-slate-500'
                      }`}
                    >
                      {v.verse}
                    </span>
                    <span className="font-serif text-[13px] leading-relaxed">{v.text}</span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite({
                        reference: refStr,
                        book: v.book,
                        chapter: v.chapter,
                        verseStart: v.verse,
                        verseEnd: v.verse,
                        translation: selectedTranslation,
                        text: v.text,
                      });
                    }}
                    aria-label={isFav ? `Remove ${refStr} from favourites` : `Add ${refStr} to favourites`}
                    title={isFav ? 'Remove from Favourites' : 'Save to Favourites'}
                    className={`mt-2 shrink-0 rounded p-1 transition ${
                      isFav ? 'text-amber-300' : 'text-slate-500 hover:text-amber-300'
                    }`}
                  >
                    <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-amber-300' : ''}`} />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Navigation & Action Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => handleStep('prev-chapter')}
              className="inline-flex items-center gap-1 rounded-md border border-charcoal-600 bg-charcoal-850 px-2 py-1.5 text-[11px] font-medium text-slate-300 hover:bg-charcoal-800 hover:text-white"
              title="Previous Chapter"
            >
              <ChevronsLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Prev Ch</span>
            </button>
            <button
              type="button"
              onClick={() => handleStep('prev-verse')}
              className="inline-flex items-center gap-1 rounded-md border border-charcoal-600 bg-charcoal-850 px-2 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-charcoal-800 hover:text-white"
              title="Previous Verse (crosses chapters automatically)"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev Verse
            </button>
            <button
              type="button"
              onClick={() => handleStep('next-verse')}
              className="inline-flex items-center gap-1 rounded-md border border-charcoal-600 bg-charcoal-850 px-2 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-charcoal-800 hover:text-white"
              title="Next Verse (crosses chapters automatically)"
            >
              Next Verse
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleStep('next-chapter')}
              className="inline-flex items-center gap-1 rounded-md border border-charcoal-600 bg-charcoal-850 px-2 py-1.5 text-[11px] font-medium text-slate-300 hover:bg-charcoal-800 hover:text-white"
              title="Next Chapter"
            >
              <span className="hidden sm:inline">Next Ch</span>
              <ChevronsRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={!currentVerseObj}
              onClick={async () => {
                const grp = await getCurrentGroup();
                if (grp) onAddToQueue(grp);
              }}
              className="inline-flex items-center gap-1 rounded-md border border-charcoal-600 bg-charcoal-800 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-charcoal-750 disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5 text-indigo-400" />
              Add to Queue
            </button>
            <button
              type="button"
              disabled={!currentVerseObj}
              onClick={async () => {
                const grp = await getCurrentGroup();
                if (grp) onDisplayOnProjector(grp);
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-gradient-to-r from-accent-blue to-purple-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:brightness-110 disabled:opacity-40"
            >
              <MonitorPlay className="h-3.5 w-3.5" />
              Display on Projector
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
