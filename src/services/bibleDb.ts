import { KJV_VERSES } from '../data/kjv';
import { BUILTIN_THEMES } from '../data/themes';
import { BIBLE_BOOKS, parseBibleReference, validateAndCanonicalizeBook } from '../lib/bibleData';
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
  autoReturnEnabled: true,
  autoReturnSeconds: 10,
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

// Built-in public-domain Bibles bundled under public/bibles/{file}.
// KJV loads eagerly on boot; ASV and WEB lazy-load on first selection/compare (~150ms, cached offline by SW).
export const BUILTIN_PUBLIC_DOMAIN_BIBLES: Array<{
  code: string;
  name: string;
  file: string;
  description: string;
  verseCount: number;
}> = [
  {
    code: 'KJV',
    name: 'King James Version (1769)',
    file: './bibles/kjv.json',
    description:
      'Complete 66-book public-domain 1769 Oxford Standard KJV Bible (1,189 chapters, 31,102 verses). Cached offline automatically.',
    verseCount: 31102,
  },
  {
    code: 'ASV',
    name: 'American Standard Version (1901)',
    file: './bibles/asv.json',
    description:
      'Complete 66-book public-domain 1901 American Standard Version (1,189 chapters, 31,086 verses). Loads on demand & caches offline.',
    verseCount: 31086,
  },
  {
    code: 'WEB',
    name: 'World English Bible (WEB)',
    file: './bibles/web.json',
    description:
      'Complete 66-book public-domain modern-English World English Bible (1,189 chapters, 31,098 verses). Loads on demand & caches offline.',
    verseCount: 31098,
  },
];

const BUILTIN_CODE_MAP = new Map(BUILTIN_PUBLIC_DOMAIN_BIBLES.map((b) => [b.code, b]));

// Copyrighted translations are NEVER scraped or bundled without permission.
// Displayed transparently so operators know how to integrate authorized copies/APIs.
export const AUTHORIZED_LICENSED_CATALOG: Array<{
  code: string;
  name: string;
  publisher: string;
  integrationNote: string;
}> = [
  {
    code: 'NKJV',
    name: 'New King James Version',
    publisher: 'Thomas Nelson / HarperCollins',
    integrationNote: 'Copyrighted — import your authorized TXT/CSV/JSON Bible license copy locally.',
  },
  {
    code: 'ESV',
    name: 'English Standard Version',
    publisher: 'Crossway',
    integrationNote: 'Copyrighted — import an authorized copy or integrate Crossway api.esv.org with your own API key.',
  },
  {
    code: 'NIV',
    name: 'New International Version',
    publisher: 'Biblica / Zondervan',
    integrationNote: 'Copyrighted — import your authorized licensed file locally (never scraped).',
  },
  {
    code: 'AMP',
    name: 'Amplified Bible',
    publisher: 'Lockman Foundation',
    integrationNote: 'Copyrighted — import your authorized licensed file locally (never scraped).',
  },
];

const BOOK_ORDER = new Map(BIBLE_BOOKS.map((b, idx) => [b.name.toLowerCase(), idx]));

interface CompactBibleJson {
  code: string;
  name: string;
  license?: string;
  verseCount: number;
  books: Array<{
    n: string;
    c: string[][];
  }>;
}

interface StructuredTranslationIndex {
  code: string;
  books: Array<{ name: string; chapterCount: number }>;
  bookMap: Map<string, { name: string; chapters: string[][] }>;
  totalChapters: number;
  totalVerses: number;
  flatVerses: BibleVerse[] | null;
}

let dbPromise: Promise<IDBDatabase> | null = null;
const builtinIndices = new Map<string, StructuredTranslationIndex>();
const builtinPromises = new Map<string, Promise<StructuredTranslationIndex | null>>();
const customVerseCache = new Map<string, BibleVerse[]>();
const overridesCache = new Map<string, string>();

let currentStatus: BibleDbStatus = {
  readiness: 'initializing',
  translationCode: 'KJV',
  bookCount: 0,
  chapterCount: 0,
  verseCount: 0,
  source: 'none',
};

const statusListeners = new Set<(s: BibleDbStatus) => void>();

function emitStatus(next: BibleDbStatus) {
  currentStatus = next;
  statusListeners.forEach((cb) => cb(next));
}

export function getDbStatus(): BibleDbStatus {
  return currentStatus;
}

export function subscribeDbStatus(cb: (s: BibleDbStatus) => void): () => void {
  statusListeners.add(cb);
  cb(currentStatus);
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

async function ensureBuiltinLoaded(code: string, forceRetry = false): Promise<StructuredTranslationIndex | null> {
  const upper = code.toUpperCase();
  const meta = BUILTIN_CODE_MAP.get(upper);
  if (!meta) return null;

  const existing = builtinIndices.get(upper);
  if (existing && existing.totalVerses > 30000 && !forceRetry) {
    emitStatus({
      readiness: 'ready',
      translationCode: upper,
      bookCount: existing.books.length,
      chapterCount: existing.totalChapters,
      verseCount: existing.totalVerses,
      source: 'full-json',
    });
    return existing;
  }

  const pending = builtinPromises.get(upper);
  if (pending && !forceRetry) return pending;

  const promise = (async (): Promise<StructuredTranslationIndex | null> => {
    if (upper === 'KJV' || currentStatus.readiness !== 'ready') {
      emitStatus({
        readiness: 'loading-full',
        translationCode: upper,
        bookCount: 0,
        chapterCount: 0,
        verseCount: 0,
        source: 'none',
      });
    }
    try {
      const resp = await fetch(meta.file, { cache: forceRetry ? 'reload' : 'default' });
      if (!resp.ok) throw new Error(`HTTP ${resp.status} while loading ${meta.file}`);
      const data = (await resp.json()) as CompactBibleJson;
      if (!data?.books || data.books.length < 60) {
        throw new Error(`${upper} dataset appears incomplete or corrupted.`);
      }
      const index = buildIndexFromCompact(data);
      builtinIndices.set(upper, index);

      const db = await openDb();
      const tx = db.transaction(STORES.TRANSLATIONS, 'readwrite');
      tx.objectStore(STORES.TRANSLATIONS).put({
        code: upper,
        name: meta.name,
        description: meta.description,
        isBuiltin: true,
        verseCount: index.totalVerses,
        createdAt: new Date().toISOString(),
      } satisfies BibleTranslation);
      await txDone(tx);

      emitStatus({
        readiness: 'ready',
        translationCode: upper,
        bookCount: index.books.length,
        chapterCount: index.totalChapters,
        verseCount: index.totalVerses,
        source: 'full-json',
      });
      return index;
    } catch (err) {
      const msg = err instanceof Error ? err.message : `Unable to load ${upper} Bible file.`;
      if (upper === 'KJV') {
        const fallback = buildStarterFallbackIndex();
        builtinIndices.set('KJV', fallback);
        emitStatus({
          readiness: 'starter-only',
          translationCode: 'KJV',
          bookCount: fallback.books.length,
          chapterCount: fallback.totalChapters,
          verseCount: fallback.totalVerses,
          error: `Full KJV file unavailable (${msg}). Using starter corpus (${fallback.totalVerses} verses). Click Retry to reload.`,
          source: 'starter-fallback',
        });
        return fallback;
      }
      emitStatus({
        ...currentStatus,
        error: `Unable to load ${upper}: ${msg}`,
      });
      return null;
    } finally {
      builtinPromises.delete(upper);
    }
  })();

  builtinPromises.set(upper, promise);
  return promise;
}

export async function loadFullKjvBible(forceRetry = false): Promise<BibleDbStatus> {
  await ensureBuiltinLoaded('KJV', forceRetry);
  return currentStatus;
}

export async function ensureTranslationReady(code: string, forceRetry = false): Promise<boolean> {
  const upper = code.toUpperCase();
  if (BUILTIN_CODE_MAP.has(upper)) {
    const idx = await ensureBuiltinLoaded(upper, forceRetry);
    return Boolean(idx);
  }
  const vs = await getVersesForTranslation(upper);
  return vs.length > 0;
}

export async function initBibleDb(): Promise<void> {
  const db = await openDb();

  const tx = db.transaction([STORES.TRANSLATIONS, STORES.OVERRIDES, STORES.THEMES, STORES.PREFS], 'readwrite');
  const transStore = tx.objectStore(STORES.TRANSLATIONS);
  // Register all 3 legal public-domain Bibles (KJV, ASV, WEB) cleanly
  for (const b of BUILTIN_PUBLIC_DOMAIN_BIBLES) {
    const existing = (await idbReq(transStore.get(b.code))) as BibleTranslation | undefined;
    if (!existing) {
      transStore.put({
        code: b.code,
        name: b.name,
        description: b.description,
        isBuiltin: true,
        verseCount: b.verseCount,
        createdAt: new Date().toISOString(),
      } satisfies BibleTranslation);
    }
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

  // Eagerly load KJV (and also warm the user's saved default if it's ASV/WEB)
  const prefs = await getPreferences();
  await ensureBuiltinLoaded('KJV', false);
  if (prefs.defaultTranslation !== 'KJV' && BUILTIN_CODE_MAP.has(prefs.defaultTranslation.toUpperCase())) {
    await ensureBuiltinLoaded(prefs.defaultTranslation, false);
  }
}

let prefsCache: AppPreferences | null = null;
let prefsWriteQueue: Promise<AppPreferences> = Promise.resolve(DEFAULT_PREFERENCES);

export async function getPreferences(): Promise<AppPreferences> {
  if (prefsCache) return { ...prefsCache };
  const db = await openDb();
  const tx = db.transaction(STORES.PREFS, 'readonly');
  const row = await idbReq(tx.objectStore(STORES.PREFS).get('app'));
  const resolved: AppPreferences = { ...DEFAULT_PREFERENCES, ...(row?.value || {}) };
  prefsCache = resolved;
  return { ...resolved };
}

export function savePreferences(prefs: Partial<AppPreferences>): Promise<AppPreferences> {
  const run = prefsWriteQueue.catch(() => DEFAULT_PREFERENCES).then(async () => {
    const current = await getPreferences();
    const merged: AppPreferences = { ...current, ...prefs };
    prefsCache = merged;
    const db = await openDb();
    const tx = db.transaction(STORES.PREFS, 'readwrite');
    tx.objectStore(STORES.PREFS).put({ key: 'app', value: merged });
    await txDone(tx);
    return { ...merged };
  });
  prefsWriteQueue = run;
  return run;
}

export async function listTranslations(): Promise<BibleTranslation[]> {
  const db = await openDb();
  const tx = db.transaction(STORES.TRANSLATIONS, 'readonly');
  const rows = (await idbReq(tx.objectStore(STORES.TRANSLATIONS).getAll())) as BibleTranslation[];
  const builtinOrder = new Map(BUILTIN_PUBLIC_DOMAIN_BIBLES.map((b, i) => [b.code, i]));
  return rows.sort((a, b) => {
    if (a.isBuiltin !== b.isBuiltin) return a.isBuiltin ? -1 : 1;
    if (a.isBuiltin && b.isBuiltin) {
      return (builtinOrder.get(a.code) ?? 99) - (builtinOrder.get(b.code) ?? 99);
    }
    return a.code.localeCompare(b.code);
  });
}

function materializeBuiltinFlat(code: string): BibleVerse[] {
  const idx = builtinIndices.get(code.toUpperCase());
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
        const text = applyOverride(idx.code, entry.name, ci + 1, vi + 1, rawText);
        list.push({
          id: makeVerseId(idx.code, entry.name, ci + 1, vi + 1),
          translation: idx.code,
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
  if (BUILTIN_CODE_MAP.has(code)) {
    await ensureBuiltinLoaded(code, false);
    return materializeBuiltinFlat(code);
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
  if (BUILTIN_CODE_MAP.has(code)) {
    const idx = await ensureBuiltinLoaded(code, false);
    return idx?.books || [];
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
  if (BUILTIN_CODE_MAP.has(code)) {
    const idx = await ensureBuiltinLoaded(code, false);
    const b = idx?.bookMap.get(book.toLowerCase());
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
  if (BUILTIN_CODE_MAP.has(code)) {
    const idx = await ensureBuiltinLoaded(code, false);
    const b = idx?.bookMap.get(book.toLowerCase());
    const ch = b?.chapters[chapter - 1];
    if (!b || !ch) return [];
    const out: BibleVerse[] = [];
    for (let i = 0; i < ch.length; i++) {
      const raw = ch[i];
      if (!raw) continue;
      out.push({
        id: makeVerseId(code, b.name, chapter, i + 1),
        translation: code,
        book: b.name,
        chapter,
        verse: i + 1,
        text: applyOverride(code, b.name, chapter, i + 1, raw),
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
    if (nextInChapter) return lookupScriptureGroup(code, currentBookName, chapter, nextInChapter.verse);
    if (cIdx + 1 < chapters.length) {
      const nextChVerses = await getChapterVerses(code, currentBookName, chapters[cIdx + 1]);
      if (nextChVerses[0]) return lookupScriptureGroup(code, currentBookName, chapters[cIdx + 1], nextChVerses[0].verse);
    }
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
    if (cIdx > 0) {
      const prevCh = chapters[cIdx - 1];
      const prevChVerses = await getChapterVerses(code, currentBookName, prevCh);
      const lastV = prevChVerses[prevChVerses.length - 1];
      if (lastV) return lookupScriptureGroup(code, currentBookName, prevCh, lastV.verse);
    }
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

export async function compareAcrossTranslations(
  book: string,
  chapter: number,
  verseStart: number,
  verseEnd?: number
): Promise<ScriptureGroup[]> {
  return compareTranslationsAt(book, chapter, verseStart, verseEnd);
}

export async function searchBibleVerses(
  translationCode: string,
  query: string,
  bookFilter?: string,
  limit = 40
): Promise<BibleVerse[]> {
  const code = translationCode.toUpperCase();
  const q = query.trim();

  if (q) {
    const parsed = parseBibleReference(q);
    if (parsed) {
      const chVerses = await getChapterVerses(code, parsed.book, parsed.chapter);
      if (chVerses.length > 0) {
        if (!parsed.hasExplicitVerse) return chVerses.slice(0, limit);
        const range = parsed.verseSpec.split('-').map((n) => parseInt(n.trim(), 10));
        const vStart = Number.isFinite(range[0]) ? range[0] : 1;
        const vEnd = Number.isFinite(range[1]) ? range[1] : vStart;
        const matched = chVerses.filter((v) => v.verse >= vStart && v.verse <= vEnd);
        if (matched.length > 0) return matched;
      }
    }
  }

  if (!q && BUILTIN_CODE_MAP.has(code)) {
    await ensureBuiltinLoaded(code, false);
    const targetBook = bookFilter || 'Genesis';
    const vs = await getChapterVerses(code, targetBook, 1);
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

  if (!BUILTIN_CODE_MAP.has(code)) {
    const rec: BibleVerse = { id, translation: code, book, chapter, verse, text: trimmed };
    tx.objectStore(STORES.VERSES).put(rec);
    customVerseCache.delete(code);
  } else {
    const idx = builtinIndices.get(code);
    if (idx) idx.flatVerses = null;
  }
  await txDone(tx);
  return { id, translation: code, book, chapter, verse, text: trimmed };
}

export async function updateSingleVerse(verse: BibleVerse): Promise<BibleVerse> {
  return updateVerseText(verse.translation, verse.book, verse.chapter, verse.verse, verse.text);
}

export async function deleteCustomTranslation(code: string): Promise<void> {
  const upper = code.toUpperCase();
  if (BUILTIN_CODE_MAP.has(upper)) {
    throw new Error(`Built-in public-domain ${upper} database cannot be deleted.`);
  }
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
    throw new Error('Translation code must be 2–10 letters/numbers (e.g. NKJV, ESV, NIV, AMP).');
  }
  if (BUILTIN_CODE_MAP.has(code)) {
    throw new Error(`Code ${code} is reserved for the built-in public-domain ${code}. Pick another code (e.g. ${code}2).`);
  }
  if (!payload.name.trim()) throw new Error('Translation full name is required.');

  const parsedVerses: BibleVerse[] = [];
  let skippedLines = 0;

  const pushVerse = (bookRaw: string, chRaw: unknown, vRaw: unknown, textRaw: unknown) => {
    const ch = Number(chRaw);
    const v = Number(vRaw);
    const text = String(textRaw || '').trim();
    const book = String(bookRaw || '').trim();
    if (!book || !Number.isInteger(ch) || ch < 1 || !Number.isInteger(v) || v < 1 || v > 176 || !text) {
      skippedLines++;
      return;
    }
    const meta = validateAndCanonicalizeBook(book);
    if (!meta || ch > meta.chapters) {
      skippedLines++;
      return;
    }
    const canonBook = meta.name;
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
      const refStr = typeof r.reference === 'string' ? r.reference : '';
      if (refStr && !r.book) {
        const parsedRef = parseBibleReference(refStr);
        if (parsedRef) {
          pushVerse(parsedRef.book, parsedRef.chapter, parsedRef.verseSpec.split('-')[0], r.text);
        } else {
          skippedLines++;
        }
      } else {
        pushVerse(String(r.book || ''), r.chapter, r.verse, r.text);
      }
    }
  } else if (payload.format === 'csv') {
    const lines = sourceText.split(/\r?\n/).filter((l) => l.trim());
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (i === 0 && /^(book|reference)\s*,/i.test(line)) continue;
      // Support "book,chapter,verse,text"
      const m4 = line.match(/^"?([^",]+)"?\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*"?(.+?)"?\s*$/);
      if (m4) {
        pushVerse(m4[1], m4[2], m4[3], m4[4].replace(/""/g, '"'));
        continue;
      }
      // Support "reference,text" (e.g., "GEN 1:1,In the beginning...")
      const m2 = line.match(/^"?([^",]+)"?\s*,\s*"?(.+?)"?\s*$/);
      if (m2) {
        const parsedRef = parseBibleReference(m2[1]);
        if (parsedRef) {
          pushVerse(parsedRef.book, parsedRef.chapter, parsedRef.verseSpec.split('-')[0], m2[2].replace(/""/g, '"'));
          continue;
        }
      }
      skippedLines++;
    }
  } else {
    const lines = sourceText.split(/\r?\n/).filter((l) => l.trim());
    for (const line of lines) {
      // Support both "GEN 1:1 | Text..." and "Genesis 1:1 Text..."
      const m = line.match(/^((?:[1-3]\s+)?[A-Za-z][A-Za-z0-9\s.]*?)\s+(\d+):(\d+)\s*(?:\|\s*)?(.+)$/);
      if (!m) {
        skippedLines++;
        continue;
      }
      pushVerse(m[1], m[2], m[3], m[4]);
    }
  }

  if (parsedVerses.length === 0) {
    throw new Error(
      'No valid Bible verses found. Ensure book names/abbreviations (e.g. Genesis/GEN, Joshua/JOS, Psalms/PSA, John/JHN, Philippians/PHP, 1 Corinthians/1CO, Revelation/REV), chapters, and verses are valid.'
    );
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
