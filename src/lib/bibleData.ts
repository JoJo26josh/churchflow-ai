export interface BibleBookMeta {
  name: string;
  testament: 'OT' | 'NT';
  chapters: number;
  aliases: string[];
}

export const BIBLE_BOOKS: BibleBookMeta[] = [
  // Old Testament (39)
  { name: 'Genesis', testament: 'OT', chapters: 50, aliases: ['gen', 'ge', 'gn'] },
  { name: 'Exodus', testament: 'OT', chapters: 40, aliases: ['exod', 'ex', 'exo'] },
  { name: 'Leviticus', testament: 'OT', chapters: 27, aliases: ['lev', 'le', 'lv'] },
  { name: 'Numbers', testament: 'OT', chapters: 36, aliases: ['num', 'nu', 'nm', 'nb'] },
  { name: 'Deuteronomy', testament: 'OT', chapters: 34, aliases: ['deut', 'de', 'dt'] },
  { name: 'Joshua', testament: 'OT', chapters: 24, aliases: ['josh', 'jos', 'jsh'] },
  { name: 'Judges', testament: 'OT', chapters: 21, aliases: ['judg', 'jdg', 'jg'] },
  { name: 'Ruth', testament: 'OT', chapters: 4, aliases: ['rth', 'ru'] },
  { name: '1 Samuel', testament: 'OT', chapters: 31, aliases: ['1sam', '1sa', '1 sm', 'i sam', 'i samuel', '1 sam'] },
  { name: '2 Samuel', testament: 'OT', chapters: 24, aliases: ['2sam', '2sa', '2 sm', 'ii sam', 'ii samuel', '2 sam'] },
  { name: '1 Kings', testament: 'OT', chapters: 22, aliases: ['1kgs', '1ki', '1 kgs', '1 kg', 'i kings'] },
  { name: '2 Kings', testament: 'OT', chapters: 25, aliases: ['2kgs', '2ki', '2 kgs', '2 kg', 'ii kings'] },
  { name: '1 Chronicles', testament: 'OT', chapters: 29, aliases: ['1chr', '1ch', '1 chr', 'i chron', '1 chron'] },
  { name: '2 Chronicles', testament: 'OT', chapters: 36, aliases: ['2chr', '2ch', '2 chr', 'ii chron', '2 chron'] },
  { name: 'Ezra', testament: 'OT', chapters: 10, aliases: ['ezr'] },
  { name: 'Nehemiah', testament: 'OT', chapters: 13, aliases: ['neh', 'ne'] },
  { name: 'Esther', testament: 'OT', chapters: 10, aliases: ['est', 'esth', 'es'] },
  { name: 'Job', testament: 'OT', chapters: 42, aliases: ['jb'] },
  { name: 'Psalms', testament: 'OT', chapters: 150, aliases: ['psalm', 'ps', 'psa', 'psm', 'pss'] },
  { name: 'Proverbs', testament: 'OT', chapters: 31, aliases: ['prov', 'pro', 'prv', 'pr'] },
  { name: 'Ecclesiastes', testament: 'OT', chapters: 12, aliases: ['eccl', 'ecc', 'eccles', 'ec'] },
  { name: 'Song of Solomon', testament: 'OT', chapters: 8, aliases: ['song', 'sos', 'so', 'song of songs', 'canticles'] },
  { name: 'Isaiah', testament: 'OT', chapters: 66, aliases: ['isa', 'is'] },
  { name: 'Jeremiah', testament: 'OT', chapters: 52, aliases: ['jer', 'je', 'jr'] },
  { name: 'Lamentations', testament: 'OT', chapters: 5, aliases: ['lam', 'la'] },
  { name: 'Ezekiel', testament: 'OT', chapters: 48, aliases: ['ezek', 'eze', 'ezk'] },
  { name: 'Daniel', testament: 'OT', chapters: 12, aliases: ['dan', 'da', 'dn'] },
  { name: 'Hosea', testament: 'OT', chapters: 14, aliases: ['hos', 'ho'] },
  { name: 'Joel', testament: 'OT', chapters: 3, aliases: ['jl', 'joe'] },
  { name: 'Amos', testament: 'OT', chapters: 9, aliases: ['am'] },
  { name: 'Obadiah', testament: 'OT', chapters: 1, aliases: ['obad', 'ob'] },
  { name: 'Jonah', testament: 'OT', chapters: 4, aliases: ['jon', 'jnh'] },
  { name: 'Micah', testament: 'OT', chapters: 7, aliases: ['mic', 'mc'] },
  { name: 'Nahum', testament: 'OT', chapters: 3, aliases: ['nah', 'na'] },
  { name: 'Habakkuk', testament: 'OT', chapters: 3, aliases: ['hab', 'hb'] },
  { name: 'Zephaniah', testament: 'OT', chapters: 3, aliases: ['zeph', 'zep', 'zp'] },
  { name: 'Haggai', testament: 'OT', chapters: 2, aliases: ['hag', 'hg'] },
  { name: 'Zechariah', testament: 'OT', chapters: 14, aliases: ['zech', 'zec', 'zc'] },
  { name: 'Malachi', testament: 'OT', chapters: 4, aliases: ['mal', 'ml'] },
  // New Testament (27)
  { name: 'Matthew', testament: 'NT', chapters: 28, aliases: ['matt', 'mat', 'mt'] },
  { name: 'Mark', testament: 'NT', chapters: 16, aliases: ['mrk', 'mk', 'mr'] },
  { name: 'Luke', testament: 'NT', chapters: 24, aliases: ['luk', 'lk'] },
  { name: 'John', testament: 'NT', chapters: 21, aliases: ['jhn', 'jn', 'joh'] },
  { name: 'Acts', testament: 'NT', chapters: 28, aliases: ['act', 'ac'] },
  { name: 'Romans', testament: 'NT', chapters: 16, aliases: ['rom', 'ro', 'rm'] },
  { name: '1 Corinthians', testament: 'NT', chapters: 16, aliases: ['1cor', '1co', '1 cor', 'i cor', 'i corinthians'] },
  { name: '2 Corinthians', testament: 'NT', chapters: 13, aliases: ['2cor', '2co', '2 cor', 'ii cor', 'ii corinthians'] },
  { name: 'Galatians', testament: 'NT', chapters: 6, aliases: ['gal', 'ga'] },
  { name: 'Ephesians', testament: 'NT', chapters: 6, aliases: ['eph', 'ep'] },
  { name: 'Philippians', testament: 'NT', chapters: 4, aliases: ['phil', 'php', 'pp'] },
  { name: 'Colossians', testament: 'NT', chapters: 4, aliases: ['col', 'co'] },
  { name: '1 Thessalonians', testament: 'NT', chapters: 5, aliases: ['1thess', '1th', '1 thess', '1 thes', 'i thess'] },
  { name: '2 Thessalonians', testament: 'NT', chapters: 3, aliases: ['2thess', '2th', '2 thess', '2 thes', 'ii thess'] },
  { name: '1 Timothy', testament: 'NT', chapters: 6, aliases: ['1tim', '1ti', '1 tim', 'i tim', 'i timothy'] },
  { name: '2 Timothy', testament: 'NT', chapters: 4, aliases: ['2tim', '2ti', '2 tim', 'ii tim', 'ii timothy'] },
  { name: 'Titus', testament: 'NT', chapters: 3, aliases: ['tit', 'ti'] },
  { name: 'Philemon', testament: 'NT', chapters: 1, aliases: ['phlm', 'phm', 'philem'] },
  { name: 'Hebrews', testament: 'NT', chapters: 13, aliases: ['heb', 'he'] },
  { name: 'James', testament: 'NT', chapters: 5, aliases: ['jas', 'jm'] },
  { name: '1 Peter', testament: 'NT', chapters: 5, aliases: ['1pet', '1pe', '1pt', '1 pet', 'i pet', 'i peter'] },
  { name: '2 Peter', testament: 'NT', chapters: 3, aliases: ['2pet', '2pe', '2pt', '2 pet', 'ii pet', 'ii peter'] },
  { name: '1 John', testament: 'NT', chapters: 5, aliases: ['1jn', '1jhn', '1 jn', '1 john', 'i john'] },
  { name: '2 John', testament: 'NT', chapters: 1, aliases: ['2jn', '2jhn', '2 jn', '2 john', 'ii john'] },
  { name: '3 John', testament: 'NT', chapters: 1, aliases: ['3jn', '3jhn', '3 jn', '3 john', 'iii john'] },
  { name: 'Jude', testament: 'NT', chapters: 1, aliases: ['jud', 'jd'] },
  { name: 'Revelation', testament: 'NT', chapters: 22, aliases: ['rev', 're', 'revelations'] },
];

export const OLD_TESTAMENT_BOOKS = BIBLE_BOOKS.filter((b) => b.testament === 'OT');
export const NEW_TESTAMENT_BOOKS = BIBLE_BOOKS.filter((b) => b.testament === 'NT');

export function getBookMeta(name: string): BibleBookMeta | undefined {
  return BIBLE_BOOKS.find((b) => b.name.toLowerCase() === name.trim().toLowerCase());
}

export function formatReference(book: string, chapter: number, verseSpec: string): string {
  const cleanVerse = verseSpec.trim().replace(/\s*-\s*/g, '-');
  if (!book || !chapter) return '';
  return cleanVerse ? `${book} ${chapter}:${cleanVerse}` : `${book} ${chapter}`;
}

export interface ParsedReference {
  book: string;
  chapter: number;
  verseSpec: string;
  reference: string;
  hasExplicitVerse: boolean;
}

const normalizedLookup = new Map<string, BibleBookMeta>();
for (const meta of BIBLE_BOOKS) {
  const clean = (s: string) => s.toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ').trim();
  normalizedLookup.set(clean(meta.name), meta);
  normalizedLookup.set(clean(meta.name).replace(/\s+/g, ''), meta);
  for (const alias of meta.aliases) {
    normalizedLookup.set(clean(alias), meta);
    normalizedLookup.set(clean(alias).replace(/\s+/g, ''), meta);
  }
}

function normalizeBookInput(rawBook: string): BibleBookMeta | null {
  let clean = rawBook.toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ').trim();
  // Map roman/word leading ordinals
  clean = clean
    .replace(/^first\s+/, '1 ')
    .replace(/^second\s+/, '2 ')
    .replace(/^third\s+/, '3 ')
    .replace(/^iii\s+/, '3 ')
    .replace(/^ii\s+/, '2 ')
    .replace(/^i\s+/, '1 ');
  return (
    normalizedLookup.get(clean) ||
    normalizedLookup.get(clean.replace(/\s+/g, '')) ||
    null
  );
}

/**
 * Intelligent reference parser supporting:
 * - Abbreviations & alternates: GN 13:1, Gen 13 1, PS 23, JN 3:16, 1 Cor 13, 1cor13:4
 * - Spaces instead of colons: "Genesis 13 1", "John 3 16"
 * - Missing punctuation & verse ranges: "1 Cor 13 4-7", "Rom 8:28-31"
 * - Chapter-only: "Genesis 13", "PS 23", "1 Cor 13"
 */
export function parseBibleReference(raw: string): ParsedReference | null {
  const input = raw.trim().replace(/[–—]/g, '-');
  if (!input) return null;

  // Format A: "<Book> <Ch>[:.| ]<V1>[-<V2>]" (handles both "1cor13:4" and "Genesis 13 1" and "GN 13:1")
  const m = input.match(
    /^((?:[1-3]|I{1,3}|first|second|third)\s*)?([A-Za-z][A-Za-z.\s]*?)\s*(\d+)(?:\s*([:.\s])\s*(\d+)(?:\s*-\s*(\d+))?)?$/i
  );
  if (!m) return null;

  const prefixRaw = (m[1] || '').trim();
  const bookRaw = `${prefixRaw ? `${prefixRaw} ` : ''}${m[2]}`.trim();
  const meta = normalizeBookInput(bookRaw);
  if (!meta) return null;

  const chapter = Number(m[3]);
  if (!Number.isInteger(chapter) || chapter < 1 || chapter > meta.chapters) return null;

  const hasExplicitVerse = Boolean(m[5]);
  if (hasExplicitVerse) {
    const v1 = Number(m[5]);
    const v2 = m[6] ? Number(m[6]) : v1;
    if (!Number.isInteger(v1) || v1 < 1 || v1 > 176) return null;
    const end = Number.isInteger(v2) && v2 >= v1 && v2 <= 176 ? v2 : v1;
    const verseSpec = end === v1 ? `${v1}` : `${v1}-${end}`;
    return {
      book: meta.name,
      chapter,
      verseSpec,
      reference: formatReference(meta.name, chapter, verseSpec),
      hasExplicitVerse: true,
    };
  }

  return {
    book: meta.name,
    chapter,
    verseSpec: '1',
    reference: `${meta.name} ${chapter}`,
    hasExplicitVerse: false,
  };
}

export interface ReferenceSuggestion {
  label: string;
  book: string;
  chapter: number;
  verseStart: number;
  verseEnd: number;
  kind: 'exact' | 'chapter' | 'book';
  subtitle: string;
}

/**
 * Instant autocomplete suggestions while typing: "GN", "Gen", "Genesis 13",
 * "GN 13:1", "PS 23", "JN 3:16", "1 Cor 13", etc.
 */
export function getReferenceSuggestions(rawQuery: string, limit = 8): ReferenceSuggestion[] {
  const q = rawQuery.trim().replace(/[–—]/g, '-');
  if (!q) return [];
  const out: ReferenceSuggestion[] = [];
  const seen = new Set<string>();
  const push = (s: ReferenceSuggestion) => {
    const key = `${s.book}|${s.chapter}|${s.verseStart}|${s.verseEnd}|${s.kind}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(s);
  };

  // 1) Exact / full reference match first
  const parsed = parseBibleReference(q);
  if (parsed) {
    const range = parsed.verseSpec.split('-').map((n) => parseInt(n.trim(), 10));
    const vStart = Number.isFinite(range[0]) ? range[0] : 1;
    const vEnd = Number.isFinite(range[1]) ? range[1] : vStart;
    if (parsed.hasExplicitVerse) {
      push({
        label: parsed.reference,
        book: parsed.book,
        chapter: parsed.chapter,
        verseStart: vStart,
        verseEnd: vEnd,
        kind: 'exact',
        subtitle: `Jump directly to ${parsed.book} ${parsed.chapter}:${parsed.verseSpec}`,
      });
    } else {
      push({
        label: `${parsed.book} ${parsed.chapter}`,
        book: parsed.book,
        chapter: parsed.chapter,
        verseStart: 1,
        verseEnd: 1,
        kind: 'chapter',
        subtitle: `Open Chapter ${parsed.chapter} of ${parsed.book}`,
      });
      // Quick preview suggestions for verses 1-3 of that chapter
      for (const v of [1, 2, 3]) {
        push({
          label: `${parsed.book} ${parsed.chapter}:${v}`,
          book: parsed.book,
          chapter: parsed.chapter,
          verseStart: v,
          verseEnd: v,
          kind: 'exact',
          subtitle: `${parsed.book} Chapter ${parsed.chapter}, Verse ${v}`,
        });
      }
    }
  }

  // 2) Matching Bible books by prefix / alias / compact form
  const cleanQ = q.toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ').trim();
  const compactQ = cleanQ.replace(/\s+/g, '');
  const bookOnly = cleanQ.replace(/\s*\d.*$/, '').trim();
  const compactBookOnly = bookOnly.replace(/\s+/g, '');

  if (bookOnly.length >= 1) {
    const ranked: Array<{ meta: BibleBookMeta; score: number }> = [];
    for (const meta of BIBLE_BOOKS) {
      const nameL = meta.name.toLowerCase();
      const nameCompact = nameL.replace(/\s+/g, '');
      let score = 0;
      if (nameL === bookOnly || meta.aliases.some((a) => a.toLowerCase() === bookOnly)) score = 100;
      else if (nameCompact === compactBookOnly || meta.aliases.some((a) => a.replace(/\s+/g, '') === compactBookOnly)) score = 95;
      else if (nameL.startsWith(bookOnly)) score = 80;
      else if (meta.aliases.some((a) => a.startsWith(bookOnly) || a.replace(/\s+/g, '').startsWith(compactQ))) score = 75;
      else if (nameCompact.startsWith(compactBookOnly)) score = 70;
      else if (nameL.includes(bookOnly)) score = 40;
      if (score > 0) ranked.push({ meta, score });
    }
    ranked.sort((a, b) => b.score - a.score || a.meta.name.localeCompare(b.meta.name));

    for (const { meta } of ranked) {
      if (out.length >= limit) break;
      push({
        label: meta.name,
        book: meta.name,
        chapter: 1,
        verseStart: 1,
        verseEnd: 1,
        kind: 'book',
        subtitle: `${meta.testament === 'OT' ? 'Old' : 'New'} Testament · ${meta.chapters} chapter${meta.chapters === 1 ? '' : 's'}`,
      });
    }
  }

  return out.slice(0, limit);
}
