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
} from 'lucide-react';
import {
  getAvailableBooks,
  getChapterVerses,
  getChaptersForBook,
  lookupScriptureGroup,
  searchBibleVerses,
  stepScripturePosition,
} from '../services/bibleDb';
import { parseBibleReference } from '../lib/bibleData';
import type {
  BibleDbStatus,
  BibleTranslation,
  BibleVerse,
  ScriptureGroup,
} from '../types/app';

interface ManualBibleNavProps {
  translations: BibleTranslation[];
  selectedTranslation: string;
  selectedBook: string;
  selectedChapter: number;
  selectedVerse: number;
  dbStatus: BibleDbStatus;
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
  const [kwInput, setKwInput] = useState('');
  const [kwResults, setKwResults] = useState<BibleVerse[]>([]);
  const [searchingKw, setSearchingKw] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const activeVerseRef = useRef<HTMLButtonElement | null>(null);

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

  const handleJumpReference = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = refInput.trim();
    if (!raw) return;
    const parsed = parseBibleReference(raw);
    if (!parsed) {
      onNotify(`Could not parse "${raw}". Try e.g. "Genesis 13:1" or "John 3:16".`, 'error');
      return;
    }
    const startVerse = Number(parsed.verseSpec.split('-')[0]) || 1;
    const grp = await lookupScriptureGroup(selectedTranslation, parsed.book, parsed.chapter, startVerse);
    if (!grp) {
      // Fallback: try first verse of that chapter
      const chVs = await getChapterVerses(selectedTranslation, parsed.book, parsed.chapter);
      if (chVs.length === 0) {
        onNotify(`${parsed.book} ${parsed.chapter} is not available in ${selectedTranslation}.`, 'error');
        return;
      }
      const firstGrp = await lookupScriptureGroup(selectedTranslation, parsed.book, parsed.chapter, chVs[0].verse);
      if (firstGrp) {
        onChangePosition({
          translation: selectedTranslation,
          book: firstGrp.book,
          chapter: firstGrp.chapter,
          verse: firstGrp.verseStart,
        });
        onSelectVersePreview(firstGrp);
        onNotify(`Verse ${startVerse} not found; loaded ${firstGrp.reference}.`, 'info');
      }
      return;
    }
    onChangePosition({
      translation: selectedTranslation,
      book: grp.book,
      chapter: grp.chapter,
      verse: grp.verseStart,
    });
    onSelectVersePreview(grp);
    setRefInput('');
  };

  const handleKeywordSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = kwInput.trim();
    if (!q) {
      setKwResults([]);
      return;
    }
    setSearchingKw(true);
    try {
      const res = await searchBibleVerses(selectedTranslation, q, undefined, 16);
      setKwResults(res);
      if (res.length === 0) {
        onNotify(`No verses in ${selectedTranslation} matched "${q}".`, 'info');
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

        {/* Search Bible Reference & Search Keywords */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <form onSubmit={handleJumpReference} className="flex gap-1.5">
            <input
              type="text"
              value={refInput}
              onChange={(e) => setRefInput(e.target.value)}
              placeholder="Jump to reference (e.g. Genesis 13:18)…"
              className="flex-1 rounded-lg border border-charcoal-600 bg-charcoal-950 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg border border-charcoal-600 bg-charcoal-800 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-charcoal-750"
            >
              Go
            </button>
          </form>

          <form onSubmit={handleKeywordSearch} className="flex gap-1.5">
            <input
              type="search"
              value={kwInput}
              onChange={(e) => {
                setKwInput(e.target.value);
                if (!e.target.value.trim()) setKwResults([]);
              }}
              placeholder="Search scripture keywords…"
              className="flex-1 rounded-lg border border-charcoal-600 bg-charcoal-950 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={searchingKw}
              className="inline-flex items-center gap-1 rounded-lg border border-charcoal-600 bg-charcoal-800 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-charcoal-750 disabled:opacity-50"
            >
              <Search className="h-3 w-3" />
              Find
            </button>
          </form>
        </div>

        {/* Keyword search results strip (only when searching) */}
        {kwResults.length > 0 && (
          <div className="max-h-36 overflow-y-auto rounded-lg border border-indigo-400/30 bg-indigo-500/[0.06] p-2 space-y-1">
            <div className="flex items-center justify-between px-1 pb-1">
              <span className="font-mono text-[10px] text-indigo-300">
                {kwResults.length} keyword match{kwResults.length === 1 ? '' : 'es'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setKwResults([]);
                  setKwInput('');
                }}
                className="text-[10px] text-slate-400 hover:text-white"
              >
                Close
              </button>
            </div>
            {kwResults.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={async () => {
                  await handleSelectVerseRow(v);
                  setKwResults([]);
                }}
                className="flex w-full items-start gap-2 rounded-md px-2 py-1 text-left hover:bg-charcoal-800/80"
              >
                <span className="shrink-0 font-mono text-[10.5px] font-semibold text-indigo-300">
                  {v.book} {v.chapter}:{v.verse}
                </span>
                <span className="line-clamp-1 text-[11.5px] text-slate-200">{v.text}</span>
              </button>
            ))}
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
              return (
                <button
                  key={v.id}
                  ref={isSelected ? activeVerseRef : null}
                  type="button"
                  onClick={() => handleSelectVerseRow(v)}
                  className={`flex w-full items-start gap-2.5 px-3 py-2 text-left transition-colors ${
                    isSelected
                      ? 'bg-indigo-500/20 text-white border-l-2 border-indigo-400'
                      : 'text-slate-300 hover:bg-charcoal-850/90 border-l-2 border-transparent'
                  }`}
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
