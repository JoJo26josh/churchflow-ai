import { KJV_VERSES } from '../data/kjv';
import { BUILTIN_THEMES } from '../data/themes';
import { BIBLE_BOOKS, parseBibleReference } from '../lib/bibleData';
import type {
  AppPreferences,
  BibleDbStatus,
  BibleTranslation,
  BibleVerse,
  HistoryEntry,
  ScriptureGroup,
  ScriptureTheme,
} from '../types/app';

const DB_NAME = 'churchflow-ai-v2';
const DB_VERSION = 2;

const STORES = {
  TRANSLATIONS: 'translations',
  VERSES: 'verses',
  OVERRIDES: 'overrides',
  THEMES: 'themes',
  PREFS: 'preferences',
  HISTORY: 'history',
} as const;

export const DEFAULT_PREFERENCES: AppPreferences = {
  defaultTranslation: 'KJV',
  activeThemeId: 'theme-dark-worship',
  operatorMode: 'assisted',
  autoDisplayThreshold: 92,
  speechProvider: 'web-speech',
  selectedDeviceId: 'default',
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: false,
  monitorEnabled: false,
  churchLabel: 'ChurchFlow AI',
  navBook: 'Genesis',
  navChapter: 13,
  navVerse: 1,
};

const BOOK_ORDER = new Map(BIBLE_BOOKS.map((b, idx) => [b.name.toLowerCase(), idx]));

// Compact shape stored in public/bibles/kjv.json
interface CompactBibleJson {
  code: string;
  name: string;
  license?: string;
  verseCount: number;
  books: Array<{
    n: string; // canonical book name
    c: string[][]; // chapters -> verses (0-indexed)
  }>;
}

interface StructuredTranslationIndex {
  code: string;
  books: Array<{ name: string; chapterCount: number }>;
  bookMap: Map<string, { name: string; chapters: string[][] }>;
  totalChapters: number;
  totalVerses: number;
  flatVerses: BibleVerse[] | null; // lazily materialized only when needed
}

let dbPromise: Promise<IDBDatabase> | null = null;
const fullKjvState: {
  loaded: boolean;
  loadingPromise: Promise<void> | null;
  index: StructuredTranslationIndex | null;
  status: BibleDbStatus;
} = {
  loaded: false,
  loadingPromise: null,
  index: null,
  status: {
    readiness: 'initializing',
    translationCode: 'KJV',
    bookCount: 0,
    chapterCount: 0,
    verseCount: 0,
    source: 'none',
  },
};

const statusListeners = new Set<(s: BibleDbStatus) => void>();
const customVerseCache = new Map<string, BibleVerse[]>();
const overridesCache = new Map<string, string>(); // key = `${translation}::${book}::${chapter}::${verse}`

function emitStatus(next: BibleDbStatus) {
  fullKjvState.status = next;
  statusListeners.forEach((cb) => cb(next));
}

export function getDbStatus(): BibleDbStatus {
  return fullKjvState.status;
}

export function subscribeDbStatus(cb: (s: BibleDbStatus) => void): () => void {
  statusListeners.add(cb);
  cb(fullKjvState.status);
  return () => statusListeners.delete(cb);
}

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORES.TRANSLATIONS)) {
        db.createObjectStore(STORES.TRANSLATIONS, { keyPath: 'code' });
      }
      if (!db.objectStoreNames.contains(STORES.VERSES)) {
        const vs = db.createObjectStore(STORES.VERSES, { keyPath: 'id' });
        vs.createIndex('by_translation', 'translation', { unique: false });
        vs.createIndex('by_translation_book_chapter', ['translation', 'book', 'chapter'], { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.OVERRIDES)) {
        db.createObjectStore(STORES.OVERRIDES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.THEMES)) {
        db.createObjectStore(STORES.THEMES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.PREFS)) {
        db.createObjectStore(STORES.PREFS, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORES.HISTORY)) {
        db.createObjectStore(STORES.HISTORY, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function idbReq<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

function makeVerseId(code: string, book: string, chapter: number, verse: number) {
  return `${code}::${book}::${chapter}::${verse}`;
}

function applyOverride(code: string, book: string, chapter: number, verse: number, text: string): string {
  const id = makeVerseId(code, book, chapter, verse);
  return overridesCache.get(id) ?? text;
}

function buildIndexFromCompact(data: CompactBibleJson): StructuredTranslationIndex {
  const books: Array<{ name: string; chapterCount: number }> = [];
  const bookMap = new Map<string, { name: string; chapters: string[][] }>();
  let totalChapters = 0;
  let totalVerses = 0;

  for (const b of data.books) {
    books.push({ name: b.n, chapterCount: b.c.length });
    bookMap.set(b.n.toLowerCase(), { name: b.n, chapters: b.c });
    totalChapters += b.c.length;
    for (const ch of b.c) totalVerses += ch.length;
  }

  return {
    code: data.code.toUpperCase(),
    books,
    bookMap,
    totalChapters,
    totalVerses,
    flatVerses: null,
  };
}

function buildStarterFallbackIndex(): StructuredTranslationIndex {
  const bookChMap = new Map<string, Map<number, Map<number, string>>>();
  for (const v of KJV_VERSES) {
    let chMap = bookChMap.get(v.book);
    if (!chMap) {
      chMap = new Map();
      bookChMap.set(v.book, chMap);
    }
    let vMap = chMap.get(v.chapter);
    if (!vMap) {
      vMap = new Map();
      chMap.set(v.chapter, vMap);
    }
    vMap.set(v.verse, v.text);
  }

  const books: Array<{ name: string; chapterCount: number }> = [];
  const bookMap = new Map<string, { name: string; chapters: string[][] }>();
  let totalChapters = 0;
  let totalVerses = 0;

  for (const meta of BIBLE_BOOKS) {
    const chMap = bookChMap.get(meta.name);
    if (!chMap) continue;
    const maxCh = Math.max(...Array.from(chMap.keys()));
    const chapters: string[][] = Array.from({ length: maxCh }, (_, ci) => {
      const vMap = chMap.get(ci + 1);
      if (!vMap) return [];
      const maxV = Math.max(...Array.from(vMap.keys()));
      totalChapters++;
      return Array.from({ length: maxV }, (_, vi) => {
        const t = vMap.get(vi + 1) || '';
        if (t) totalVerses++;
        return t;
      });
    });
    books.push({ name: meta.name, chapterCount: chapters.length });
    bookMap.set(meta.name.toLowerCase(), { name: meta.name, chapters });
  }

  return {
    code: 'KJV',
    books,
    bookMap,
    totalChapters,
    totalVerses,
    flatVerses: null,
  };
}

export async function loadFullKjvBible(forceRetry = false): Promise<BibleDbStatus> {
  if (fullKjvState.loaded && fullKjvState.index?.totalVerses && fullKjvState.index.totalVerses > 30000 && !forceRetry) {
    return fullKjvState.status;
  }
  if (fullKjvState.loadingPromise && !forceRetry) {
    await fullKjvState.loadingPromise;
    return fullKjvState.status;
  }

  const work = (async () => {
    emitStatus({
      readiness: 'loading-full',
      translationCode: 'KJV',
      bookCount: 0,
      chapterCount: 0,
      verseCount: 0,
      source: 'none',
    });

    try {
      const resp = await fetch('./bibles/kjv.json', { cache: forceRetry ? 'reload' : 'default' });
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status} while loading public/bibles/kjv.json`);
      }
      const data = (await resp.json()) as CompactBibleJson;
      if (!data?.books || data.books.length < 60) {
        throw new Error('KJV dataset appears incomplete or corrupted.');
      }
      const index = buildIndexFromCompact(data);
      fullKjvState.index = index;
      fullKjvState.loaded = true;

      // Update KJV translation metadata cleanly in IndexedDB (without bulk-putting 31k rows!)
      const db = await openDb();
      const tx = db.transaction(STORES.TRANSLATIONS, 'readwrite');
      tx.objectStore(STORES.TRANSLATIONS).put({
        code: 'KJV',
        name: 'King James Version (1769)',
        description:
          'Complete 66-book public-domain 1769 Oxford Standard KJV Bible (1,189 chapters, 31,102 verses). Cached offline automatically.',
        isBuiltin: true,
        verseCount: index.totalVerses,
        createdAt: new Date().toISOString(),
      } satisfies BibleTranslation);
      await txDone(tx);

      emitStatus({
        readiness: 'ready',
        translationCode: 'KJV',
        bookCount: index.books.length,
        chapterCount: index.totalChapters,
        verseCount: index.totalVerses,
        source: 'full-json',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to fetch local KJV Bible file.';
      // Fall back honestly to the bundled starter corpus (NEVER claim it is full 31,102 verses!)
      const fallback = buildStarterFallbackIndex();
      fullKjvState.index = fallback;
      fullKjvState.loaded = true;
      emitStatus({
        readiness: 'starter-only',
        translationCode: 'KJV',
        bookCount: fallback.books.length,
        chapterCount: fallback.totalChapters,
        verseCount: fallback.totalVerses,
        error: `Full KJV file unavailable (${msg}). Using bundled starter corpus (${fallback.totalVerses} verses). Click Retry to reload.`,
        source: 'starter-fallback',
      });
    } finally {
      fullKjvState.loadingPromise = null;
    }
  })();

  fullKjvState.loadingPromise = work;
  await work;
  return fullKjvState.status;
}

export async function initBibleDb(): Promise<void> {
  const db = await openDb();

  // Seed built-in themes & prefs + load any user verse overrides
  const tx = db.transaction([STORES.TRANSLATIONS, STORES.OVERRIDES, STORES.THEMES, STORES.PREFS], 'readwrite');
  const transStore = tx.objectStore(STORES.TRANSLATIONS);
  const existingKjv = (await idbReq(transStore.get('KJV'))) as BibleTranslation | undefined;
  if (!existingKjv) {
    transStore.put({
      code: 'KJV',
      name: 'King James Version (1769)',
      description: 'Complete 66-book public-domain 1769 Oxford Standard KJV Bible.',
      isBuiltin: true,
      verseCount: 31102,
      createdAt: new Date().toISOString(),
    } satisfies BibleTranslation);
  }

  const ovRows = (await idbReq(tx.objectStore(STORES.OVERRIDES).getAll())) as Array<{ id: string; text: string }>;
  overridesCache.clear();
  for (const r of ovRows) overridesCache.set(r.id, r.text);

  const themeStore = tx.objectStore(STORES.THEMES);
  for (const theme of BUILTIN_THEMES) {
    const existingTheme = await idbReq(themeStore.get(theme.id));
    if (!existingTheme) themeStore.put(theme);
  }

  const prefStore = tx.objectStore(STORES.PREFS);
  const existingPrefs = await idbReq(prefStore.get('app'));
  if (!existingPrefs) {
    prefStore.put({ key: 'app', value: DEFAULT_PREFERENCES });
  }
  await txDone(tx);

  // Load full 31,102-verse public-domain KJV dataset cleanly
  await loadFullKjvBible(false);
}

export async function getPreferences(): Promise<AppPreferences> {
  const db = await openDb();
  const tx = db.transaction(STORES.PREFS, 'readonly');
  const row = await idbReq(tx.objectStore(STORES.PREFS).get('app'));
  return { ...DEFAULT_PREFERENCES, ...(row?.value || {}) };
}

export async function savePreferences(prefs: Partial<AppPreferences>): Promise<AppPreferences> {
  const current = await getPreferences();
  const merged: AppPreferences = { ...current, ...prefs };
  const db = await openDb();
  const tx = db.transaction(STORES.PREFS, 'readwrite');
  tx.objectStore(STORES.PREFS).put({ key: 'app', value: merged });
  await txDone(tx);
  return merged;
}

export async function listTranslations(): Promise<BibleTranslation[]> {
  const db = await openDb();
  const tx = db.transaction(STORES.TRANSLATIONS, 'readonly');
  const rows = (await idbReq(tx.objectStore(STORES.TRANSLATIONS).getAll())) as BibleTranslation[];
  return rows.sort((a, b) => (a.isBuiltin === b.isBuiltin ? a.code.localeCompare(b.code) : a.isBuiltin ? -1 : 1));
}

function materializeKjvFlat(): BibleVerse[] {
  const idx = fullKjvState.index;
  if (!idx) return [];
  if (idx.flatVerses) return idx.flatVerses;

  const list: BibleVerse[] = [];
  for (const bMeta of idx.books) {
    const entry = idx.bookMap.get(bMeta.name.toLowerCase());
    if (!entry) continue;
    for (let ci = 0; ci < entry.chapters.length; ci++) {
      const ch = entry.chapters[ci];
      for (let vi = 0; vi < ch.length; vi++) {
        const rawText = ch[vi];
        if (!rawText) continue;
        const text = applyOverride('KJV', entry.name, ci + 1, vi + 1, rawText);
        list.push({
          id: makeVerseId('KJV', entry.name, ci + 1, vi + 1),
          translation: 'KJV',
          book: entry.name,
          chapter: ci + 1,
          verse: vi + 1,
          text,
        });
      }
    }
  }
  idx.flatVerses = list;
  return list;
}

export async function getVersesForTranslation(translationCode: string): Promise<BibleVerse[]> {
  const code = translationCode.toUpperCase();
  if (code === 'KJV') {
    if (!fullKjvState.loaded) await loadFullKjvBible(false);
    return materializeKjvFlat();
  }
  const cached = customVerseCache.get(code);
  if (cached) return cached;
  const db = await openDb();
  const tx = db.transaction(STORES.VERSES, 'readonly');
  const idx = tx.objectStore(STORES.VERSES).index('by_translation');
  const rows = (await idbReq(idx.getAll(code))) as BibleVerse[];
  rows.sort((a, b) => {
    const ai = BOOK_ORDER.get(a.book.toLowerCase()) ?? 999;
    const bi = BOOK_ORDER.get(b.book.toLowerCase()) ?? 999;
    if (ai !== bi) return ai - bi;
    if (a.chapter !== b.chapter) return a.chapter - b.chapter;
    return a.verse - b.verse;
  });
  const applied = rows.map((v) => ({ ...v, text: applyOverride(code, v.book, v.chapter, v.verse, v.text) }));
  customVerseCache.set(code, applied);
  return applied;
}

export async function getAvailableBooks(
  translationCode: string
): Promise<Array<{ name: string; chapterCount: number }>> {
  const code = translationCode.toUpperCase();
  if (code === 'KJV') {
    if (!fullKjvState.loaded) await loadFullKjvBible(false);
    return fullKjvState.index?.books || [];
  }
  const all = await getVersesForTranslation(code);
  const map = new Map<string, Set<number>>();
  for (const v of all) {
    let s = map.get(v.book);
    if (!s) {
      s = new Set();
      map.set(v.book, s);
    }
    s.add(v.chapter);
  }
  return Array.from(map.entries())
    .sort((a, b) => (BOOK_ORDER.get(a[0].toLowerCase()) ?? 999) - (BOOK_ORDER.get(b[0].toLowerCase()) ?? 999))
    .map(([name, chs]) => ({ name, chapterCount: Math.max(...Array.from(chs)) }));
}

export async function getChaptersForBook(translationCode: string, book: string): Promise<number[]> {
  const code = translationCode.toUpperCase();
  if (code === 'KJV') {
    if (!fullKjvState.loaded) await loadFullKjvBible(false);
    const b = fullKjvState.index?.bookMap.get(book.toLowerCase());
    if (!b) return [];
    const out: number[] = [];
    for (let i = 0; i < b.chapters.length; i++) {
      if (b.chapters[i].some(Boolean)) out.push(i + 1);
    }
    return out;
  }
  const all = await getVersesForTranslation(code);
  const chs = new Set<number>();
  const target = book.toLowerCase();
  for (const v of all) {
    if (v.book.toLowerCase() === target) chs.add(v.chapter);
  }
  return Array.from(chs).sort((a, b) => a - b);
}

export async function getChapterVerses(
  translationCode: string,
  book: string,
  chapter: number
): Promise<BibleVerse[]> {
  const code = translationCode.toUpperCase();
  if (code === 'KJV') {
    if (!fullKjvState.loaded) await loadFullKjvBible(false);
    const b = fullKjvState.index?.bookMap.get(book.toLowerCase());
    const ch = b?.chapters[chapter - 1];
    if (!b || !ch) return [];
    const out: BibleVerse[] = [];
    for (let i = 0; i < ch.length; i++) {
      const raw = ch[i];
      if (!raw) continue;
      out.push({
        id: makeVerseId('KJV', b.name, chapter, i + 1),
        translation: 'KJV',
        book: b.name,
        chapter,
        verse: i + 1,
        text: applyOverride('KJV', b.name, chapter, i + 1, raw),
      });
    }
    return out;
  }
  const all = await getVersesForTranslation(code);
  const target = book.toLowerCase();
  return all.filter((v) => v.book.toLowerCase() === target && v.chapter === chapter).sort((a, b) => a.verse - b.verse);
}

export function formatVerseGroupRef(book: string, chapter: number, start: number, end: number): string {
  const spec = start === end ? `${start}` : `${start}–${end}`;
  return `${book} ${chapter}:${spec}`;
}

export async function lookupScriptureGroup(
  translationCode: string,
  book: string,
  chapter: number,
  verseStart: number,
  verseEnd?: number
): Promise<ScriptureGroup | null> {
  const chVerses = await getChapterVerses(translationCode, book, chapter);
  if (chVerses.length === 0) return null;

  const start = Math.max(1, verseStart);
  const end = verseEnd ? Math.max(start, verseEnd) : start;
  let picked = chVerses.filter((v) => v.verse >= start && v.verse <= end);

  if (picked.length === 0 && !verseEnd) return null;
  if (picked.length === 0 && verseEnd && verseEnd >= 900) {
    picked = chVerses;
  }
  if (picked.length === 0) return null;

  const actualStart = picked[0].verse;
  const actualEnd = picked[picked.length - 1].verse;
  const verseSpec = actualStart === actualEnd ? `${actualStart}` : `${actualStart}-${actualEnd}`;

  return {
    reference: formatVerseGroupRef(picked[0].book, chapter, actualStart, actualEnd),
    book: picked[0].book,
    chapter,
    verseStart: actualStart,
    verseEnd: actualEnd,
    verseSpec,
    translation: translationCode.toUpperCase(),
    text: picked.length === 1 ? picked[0].text : picked.map((v) => `${v.verse} ${v.text}`).join(' '),
    verses: picked,
  };
}

/**
 * Reliable canonical navigation across verse, chapter, AND book boundaries.
 * Never invents verses; moves strictly between real records present in the DB.
 */
export async function stepScripturePosition(
  translationCode: string,
  book: string,
  chapter: number,
  verseStart: number,
  verseEnd: number,
  direction: 'prev-verse' | 'next-verse' | 'prev-chapter' | 'next-chapter'
): Promise<ScriptureGroup | null> {
  const code = translationCode.toUpperCase();
  const books = await getAvailableBooks(code);
  if (books.length === 0) return null;

  const bIdx = books.findIndex((b) => b.name.toLowerCase() === book.toLowerCase());
  if (bIdx === -1) return null;

  const currentBookName = books[bIdx].name;
  const chapters = await getChaptersForBook(code, currentBookName);
  const cIdx = chapters.indexOf(chapter);
  if (cIdx === -1) return null;

  if (direction === 'next-verse') {
    const chVerses = await getChapterVerses(code, currentBookName, chapter);
    const nextInChapter = chVerses.find((v) => v.verse > verseEnd);
    if (nextInChapter) {
      return lookupScriptureGroup(code, currentBookName, chapter, nextInChapter.verse);
    }
    // End of chapter -> move to first verse of NEXT chapter
    if (cIdx + 1 < chapters.length) {
      const nextChVerses = await getChapterVerses(code, currentBookName, chapters[cIdx + 1]);
      if (nextChVerses[0]) {
        return lookupScriptureGroup(code, currentBookName, chapters[cIdx + 1], nextChVerses[0].verse);
      }
    }
    // End of book -> move to chapter 1 verse 1 of NEXT book
    if (bIdx + 1 < books.length) {
      const nb = books[bIdx + 1].name;
      const nbChs = await getChaptersForBook(code, nb);
      if (nbChs[0]) {
        const nbVerses = await getChapterVerses(code, nb, nbChs[0]);
        if (nbVerses[0]) return lookupScriptureGroup(code, nb, nbChs[0], nbVerses[0].verse);
      }
    }
    return null;
  }

  if (direction === 'prev-verse') {
    const chVerses = await getChapterVerses(code, currentBookName, chapter);
    const prevCandidates = chVerses.filter((v) => v.verse < verseStart);
    if (prevCandidates.length > 0) {
      const prevV = prevCandidates[prevCandidates.length - 1];
      return lookupScriptureGroup(code, currentBookName, chapter, prevV.verse);
    }
    // Start of chapter -> move to FINAL verse of PREVIOUS chapter
    if (cIdx > 0) {
      const prevCh = chapters[cIdx - 1];
      const prevChVerses = await getChapterVerses(code, currentBookName, prevCh);
      const lastV = prevChVerses[prevChVerses.length - 1];
      if (lastV) return lookupScriptureGroup(code, currentBookName, prevCh, lastV.verse);
    }
    // Start of book -> move to FINAL verse of FINAL chapter of PREVIOUS book
    if (bIdx > 0) {
      const pb = books[bIdx - 1].name;
      const pbChs = await getChaptersForBook(code, pb);
      const lastCh = pbChs[pbChs.length - 1];
      if (lastCh) {
        const pbVerses = await getChapterVerses(code, pb, lastCh);
        const lastV = pbVerses[pbVerses.length - 1];
        if (lastV) return lookupScriptureGroup(code, pb, lastCh, lastV.verse);
      }
    }
    return null;
  }

  if (direction === 'next-chapter') {
    if (cIdx + 1 < chapters.length) {
      const nextCh = chapters[cIdx + 1];
      const vs = await getChapterVerses(code, currentBookName, nextCh);
      if (vs[0]) return lookupScriptureGroup(code, currentBookName, nextCh, vs[0].verse);
    }
    if (bIdx + 1 < books.length) {
      const nb = books[bIdx + 1].name;
      const nbChs = await getChaptersForBook(code, nb);
      if (nbChs[0]) {
        const vs = await getChapterVerses(code, nb, nbChs[0]);
        if (vs[0]) return lookupScriptureGroup(code, nb, nbChs[0], vs[0].verse);
      }
    }
    return null;
  }

  // prev-chapter
  if (cIdx > 0) {
    const prevCh = chapters[cIdx - 1];
    const vs = await getChapterVerses(code, currentBookName, prevCh);
    if (vs[0]) return lookupScriptureGroup(code, currentBookName, prevCh, vs[0].verse);
  }
  if (bIdx > 0) {
    const pb = books[bIdx - 1].name;
    const pbChs = await getChaptersForBook(code, pb);
    const lastCh = pbChs[pbChs.length - 1];
    if (lastCh) {
      const vs = await getChapterVerses(code, pb, lastCh);
      if (vs[0]) return lookupScriptureGroup(code, pb, lastCh, vs[0].verse);
    }
  }
  return null;
}

export async function compareTranslationsAt(
  book: string,
  chapter: number,
  verseStart: number,
  verseEnd?: number
): Promise<ScriptureGroup[]> {
  const translations = await listTranslations();
  const results: ScriptureGroup[] = [];
  for (const tr of translations) {
    const grp = await lookupScriptureGroup(tr.code, book, chapter, verseStart, verseEnd);
    if (grp) results.push(grp);
  }
  return results;
}

export async function searchBibleVerses(
  translationCode: string,
  query: string,
  bookFilter?: string,
  limit = 40
): Promise<BibleVerse[]> {
  const code = translationCode.toUpperCase();
  const q = query.trim();

  // Direct reference match first (fast O(1) chapter lookup for KJV!)
  if (q) {
    const parsed = parseBibleReference(q);
    if (parsed) {
      const chVerses = await getChapterVerses(code, parsed.book, parsed.chapter);
      if (chVerses.length > 0) {
        const hasExplicitVerse = /[:.]\s*\d+/.test(q);
        if (!hasExplicitVerse) return chVerses.slice(0, limit);
        const range = parsed.verseSpec.split('-').map((n) => parseInt(n.trim(), 10));
        const vStart = Number.isFinite(range[0]) ? range[0] : 1;
        const vEnd = Number.isFinite(range[1]) ? range[1] : vStart;
        const matched = chVerses.filter((v) => v.verse >= vStart && v.verse <= vEnd);
        if (matched.length > 0) return matched;
      }
    }
  }

  // Empty search -> return first chapter cleanly without materializing 31k rows
  if (!q && code === 'KJV') {
    if (!fullKjvState.loaded) await loadFullKjvBible(false);
    const targetBook = bookFilter || 'Genesis';
    const vs = await getChapterVerses('KJV', targetBook, 1);
    return vs.slice(0, limit);
  }

  const all = await getVersesForTranslation(code);
  const pool = bookFilter ? all.filter((v) => v.book.toLowerCase() === bookFilter.toLowerCase()) : all;
  if (!q) return pool.slice(0, limit);

  const qLower = q.toLowerCase();
  const tokens = qLower.split(/\s+/).filter((t) => t.length >= 2);
  if (tokens.length === 0) return pool.slice(0, limit);

  const scored: Array<{ verse: BibleVerse; score: number }> = [];
  for (const v of pool) {
    const tLower = v.text.toLowerCase();
    let score = 0;
    if (tLower.includes(qLower)) score += 10;
    let matchedAll = true;
    for (const tk of tokens) {
      if (tLower.includes(tk)) score += 2;
      else if (v.book.toLowerCase().includes(tk)) score += 1.5;
      else matchedAll = false;
    }
    if (matchedAll && tokens.length > 1) score += 4;
    if (score > 0) scored.push({ verse: v, score });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.verse);
}

export async function updateVerseText(
  translationCode: string,
  book: string,
  chapter: number,
  verse: number,
  newText: string
): Promise<BibleVerse> {
  const code = translationCode.toUpperCase();
  const id = makeVerseId(code, book, chapter, verse);
  const trimmed = newText.trim();
  const db = await openDb();
  const tx = db.transaction([STORES.OVERRIDES, STORES.VERSES], 'readwrite');
  tx.objectStore(STORES.OVERRIDES).put({ id, text: trimmed });
  overridesCache.set(id, trimmed);

  if (code !== 'KJV') {
    const rec: BibleVerse = { id, translation: code, book, chapter, verse, text: trimmed };
    tx.objectStore(STORES.VERSES).put(rec);
    customVerseCache.delete(code);
  } else if (fullKjvState.index) {
    fullKjvState.index.flatVerses = null;
  }
  await txDone(tx);
  return { id, translation: code, book, chapter, verse, text: trimmed };
}

export async function deleteCustomTranslation(code: string): Promise<void> {
  const upper = code.toUpperCase();
  if (upper === 'KJV') throw new Error('Built-in KJV database cannot be deleted.');
  const db = await openDb();
  const tx = db.transaction([STORES.TRANSLATIONS, STORES.VERSES], 'readwrite');
  tx.objectStore(STORES.TRANSLATIONS).delete(upper);
  const vStore = tx.objectStore(STORES.VERSES);
  const idx = vStore.index('by_translation');
  const keys = await idbReq(idx.getAllKeys(upper));
  for (const k of keys) vStore.delete(k);
  await txDone(tx);
  customVerseCache.delete(upper);
}

export async function compareAcrossTranslations(
  book: string,
  chapter: number,
  verseStart: number,
  verseEnd?: number
): Promise<ScriptureGroup[]> {
  return compareTranslationsAt(book, chapter, verseStart, verseEnd);
}

export async function updateSingleVerse(verse: BibleVerse): Promise<BibleVerse> {
  return updateVerseText(verse.translation, verse.book, verse.chapter, verse.verse, verse.text);
}

export interface ImportBiblePayload {
  code: string;
  name: string;
  description: string;
  format: 'json' | 'csv' | 'txt';
  content?: string;
  rawText?: string;
}

export async function importCustomTranslation(payload: ImportBiblePayload): Promise<{
  translation: BibleTranslation;
  importedCount: number;
  skippedLines: number;
  skippedCount: number;
}> {
  const sourceText = payload.content ?? payload.rawText ?? '';
  const code = payload.code.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (code.length < 2 || code.length > 10) {
    throw new Error('Translation code must be 2–10 letters/numbers (e.g. WEB, ASV, RV1909).');
  }
  if (code === 'KJV') {
    throw new Error('Code KJV is reserved for the built-in public-domain KJV. Pick another code (e.g. KJV2).');
  }
  if (!payload.name.trim()) throw new Error('Translation full name is required.');

  const parsedVerses: BibleVerse[] = [];
  let skippedLines = 0;

  const pushVerse = (bookRaw: string, chRaw: unknown, vRaw: unknown, textRaw: unknown) => {
    const ch = Number(chRaw);
    const v = Number(vRaw);
    const text = String(textRaw || '').trim();
    const book = String(bookRaw || '').trim();
    if (!book || !Number.isInteger(ch) || ch < 1 || !Number.isInteger(v) || v < 1 || !text) {
      skippedLines++;
      return;
    }
    const normalized = parseBibleReference(`${book} ${ch}:${v}`);
    const canonBook = normalized?.book || book;
    parsedVerses.push({
      id: makeVerseId(code, canonBook, ch, v),
      translation: code,
      book: canonBook,
      chapter: ch,
      verse: v,
      text,
    });
  };

  if (payload.format === 'json') {
    let raw: unknown;
    try {
      raw = JSON.parse(sourceText);
    } catch {
      throw new Error('Invalid JSON syntax. Expecting an array of { book, chapter, verse, text } objects.');
    }
    const arr = Array.isArray(raw) ? raw : (raw as { verses?: unknown[] })?.verses;
    if (!Array.isArray(arr)) {
      throw new Error('JSON must be an array of verses or an object with a "verses" array.');
    }
    for (const row of arr) {
      const r = row as Record<string, unknown>;
      pushVerse(String(r.book || ''), r.chapter, r.verse, r.text);
    }
  } else if (payload.format === 'csv') {
    const lines = sourceText.split(/\r?\n/).filter((l) => l.trim());
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (i === 0 && /^book\s*,/i.test(line)) continue;
      const m = line.match(/^"?([^",]+)"?\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*"?(.+?)"?\s*$/);
      if (!m) {
        skippedLines++;
        continue;
      }
      pushVerse(m[1], m[2], m[3], m[4].replace(/""/g, '"'));
    }
  } else {
    const lines = sourceText.split(/\r?\n/).filter((l) => l.trim());
    for (const line of lines) {
      const m = line.match(/^((?:[1-3]\s+)?[A-Za-z][A-Za-z\s.]+?)\s+(\d+):(\d+)\s+(.+)$/);
      if (!m) {
        skippedLines++;
        continue;
      }
      pushVerse(m[1], m[2], m[3], m[4]);
    }
  }

  if (parsedVerses.length === 0) {
    throw new Error('No valid Bible verses found in the uploaded file. Check formatting and try again.');
  }

  const dedupMap = new Map<string, BibleVerse>();
  for (const v of parsedVerses) dedupMap.set(v.id, v);
  const finalVerses = Array.from(dedupMap.values());

  const translation: BibleTranslation = {
    code,
    name: payload.name.trim(),
    description: payload.description.trim() || 'Operator-imported Bible translation stored locally.',
    isBuiltin: false,
    verseCount: finalVerses.length,
    createdAt: new Date().toISOString(),
  };

  const db = await openDb();
  const tx = db.transaction([STORES.TRANSLATIONS, STORES.VERSES], 'readwrite');
  tx.objectStore(STORES.TRANSLATIONS).put(translation);
  const vStore = tx.objectStore(STORES.VERSES);
  const existingKeys = await idbReq(vStore.index('by_translation').getAllKeys(code));
  for (const k of existingKeys) vStore.delete(k);
  for (const v of finalVerses) vStore.put(v);
  await txDone(tx);

  customVerseCache.delete(code);
  return { translation, importedCount: finalVerses.length, skippedLines, skippedCount: skippedLines };
}

export async function listThemes(): Promise<ScriptureTheme[]> {
  const db = await openDb();
  const tx = db.transaction(STORES.THEMES, 'readonly');
  const rows = (await idbReq(tx.objectStore(STORES.THEMES).getAll())) as ScriptureTheme[];
  return rows.sort((a, b) => (a.isBuiltin === b.isBuiltin ? a.name.localeCompare(b.name) : a.isBuiltin ? -1 : 1));
}

export async function saveTheme(theme: ScriptureTheme): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORES.THEMES, 'readwrite');
  tx.objectStore(STORES.THEMES).put(theme);
  await txDone(tx);
}

export async function deleteCustomTheme(id: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORES.THEMES, 'readwrite');
  tx.objectStore(STORES.THEMES).delete(id);
  await txDone(tx);
}

export async function listHistory(limit = 20): Promise<HistoryEntry[]> {
  const db = await openDb();
  const tx = db.transaction(STORES.HISTORY, 'readonly');
  const rows = (await idbReq(tx.objectStore(STORES.HISTORY).getAll())) as HistoryEntry[];
  return rows.sort((a, b) => b.displayedAt.localeCompare(a.displayedAt)).slice(0, limit);
}

export async function recordHistory(entry: Omit<HistoryEntry, 'id' | 'displayedAt'>): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORES.HISTORY, 'readwrite');
  const rec: HistoryEntry = {
    ...entry,
    id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    displayedAt: new Date().toISOString(),
  };
  tx.objectStore(STORES.HISTORY).put(rec);
  await txDone(tx);
}
