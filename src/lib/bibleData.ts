export interface BibleBookMeta {
  code: string; // Controlled USFM / standard 3-letter abbreviation (e.g., GEN, JOS, JHN, PHP, 1CO, REV)
  name: string;
  testament: 'OT' | 'NT';
  chapters: number;
  aliases: string[];
}

export const BIBLE_BOOKS: BibleBookMeta[] = [
  // Old Testament (39)
  { code: 'GEN', name: 'Genesis', testament: 'OT', chapters: 50, aliases: ['gen', 'ge', 'gn'] },
  { code: 'EXO', name: 'Exodus', testament: 'OT', chapters: 40, aliases: ['exo', 'exod', 'ex'] },
  { code: 'LEV', name: 'Leviticus', testament: 'OT', chapters: 27, aliases: ['lev', 'le', 'lv'] },
  { code: 'NUM', name: 'Numbers', testament: 'OT', chapters: 36, aliases: ['num', 'nu', 'nm', 'nb'] },
  { code: 'DEU', name: 'Deuteronomy', testament: 'OT', chapters: 34, aliases: ['deu', 'deut', 'de', 'dt'] },
  { code: 'JOS', name: 'Joshua', testament: 'OT', chapters: 24, aliases: ['jos', 'josh', 'jsh'] },
  { code: 'JDG', name: 'Judges', testament: 'OT', chapters: 21, aliases: ['jdg', 'judg', 'jg'] },
  { code: 'RUT', name: 'Ruth', testament: 'OT', chapters: 4, aliases: ['rut', 'rth', 'ru'] },
  { code: '1SA', name: '1 Samuel', testament: 'OT', chapters: 31, aliases: ['1sa', '1sam', '1 sm', 'i sam', 'i samuel', '1 sam'] },
  { code: '2SA', name: '2 Samuel', testament: 'OT', chapters: 24, aliases: ['2sa', '2sam', '2 sm', 'ii sam', 'ii samuel', '2 sam'] },
  { code: '1KI', name: '1 Kings', testament: 'OT', chapters: 22, aliases: ['1ki', '1kgs', '1 kgs', '1 kg', 'i kings'] },
  { code: '2KI', name: '2 Kings', testament: 'OT', chapters: 25, aliases: ['2ki', '2kgs', '2 kgs', '2 kg', 'ii kings'] },
  { code: '1CH', name: '1 Chronicles', testament: 'OT', chapters: 29, aliases: ['1ch', '1chr', '1 chr', 'i chron', '1 chron'] },
  { code: '2CH', name: '2 Chronicles', testament: 'OT', chapters: 36, aliases: ['2ch', '2chr', '2 chr', 'ii chron', '2 chron'] },
  { code: 'EZR', name: 'Ezra', testament: 'OT', chapters: 10, aliases: ['ezr'] },
  { code: 'NEH', name: 'Nehemiah', testament: 'OT', chapters: 13, aliases: ['neh', 'ne'] },
  { code: 'EST', name: 'Esther', testament: 'OT', chapters: 10, aliases: ['est', 'esth', 'es'] },
  { code: 'JOB', name: 'Job', testament: 'OT', chapters: 42, aliases: ['job', 'jb'] },
  { code: 'PSA', name: 'Psalms', testament: 'OT', chapters: 150, aliases: ['psa', 'psalm', 'ps', 'psm', 'pss'] },
  { code: 'PRO', name: 'Proverbs', testament: 'OT', chapters: 31, aliases: ['pro', 'prov', 'prv', 'pr'] },
  { code: 'ECC', name: 'Ecclesiastes', testament: 'OT', chapters: 12, aliases: ['ecc', 'eccl', 'eccles', 'ec'] },
  { code: 'SNG', name: 'Song of Solomon', testament: 'OT', chapters: 8, aliases: ['sng', 'song', 'sos', 'so', 'song of songs', 'canticles'] },
  { code: 'ISA', name: 'Isaiah', testament: 'OT', chapters: 66, aliases: ['isa', 'is'] },
  { code: 'JER', name: 'Jeremiah', testament: 'OT', chapters: 52, aliases: ['jer', 'je', 'jr'] },
  { code: 'LAM', name: 'Lamentations', testament: 'OT', chapters: 5, aliases: ['lam', 'la'] },
  { code: 'EZK', name: 'Ezekiel', testament: 'OT', chapters: 48, aliases: ['ezk', 'ezek', 'eze'] },
  { code: 'DAN', name: 'Daniel', testament: 'OT', chapters: 12, aliases: ['dan', 'da', 'dn'] },
  { code: 'HOS', name: 'Hosea', testament: 'OT', chapters: 14, aliases: ['hos', 'ho'] },
  { code: 'JOL', name: 'Joel', testament: 'OT', chapters: 3, aliases: ['jol', 'jl', 'joe'] },
  { code: 'AMO', name: 'Amos', testament: 'OT', chapters: 9, aliases: ['amo', 'am'] },
  { code: 'OBA', name: 'Obadiah', testament: 'OT', chapters: 1, aliases: ['oba', 'obad', 'ob'] },
  { code: 'JON', name: 'Jonah', testament: 'OT', chapters: 4, aliases: ['jon', 'jnh'] },
  { code: 'MIC', name: 'Micah', testament: 'OT', chapters: 7, aliases: ['mic', 'mc'] },
  { code: 'NAH', name: 'Nahum', testament: 'OT', chapters: 3, aliases: ['nah', 'nam', 'na'] },
  { code: 'HAB', name: 'Habakkuk', testament: 'OT', chapters: 3, aliases: ['hab', 'hb'] },
  { code: 'ZEP', name: 'Zephaniah', testament: 'OT', chapters: 3, aliases: ['zep', 'zeph', 'zp'] },
  { code: 'HAG', name: 'Haggai', testament: 'OT', chapters: 2, aliases: ['hag', 'hg'] },
  { code: 'ZEC', name: 'Zechariah', testament: 'OT', chapters: 14, aliases: ['zec', 'zech', 'zc'] },
  { code: 'MAL', name: 'Malachi', testament: 'OT', chapters: 4, aliases: ['mal', 'ml'] },
  // New Testament (27)
  { code: 'MAT', name: 'Matthew', testament: 'NT', chapters: 28, aliases: ['mat', 'matt', 'mt'] },
  { code: 'MRK', name: 'Mark', testament: 'NT', chapters: 16, aliases: ['mrk', 'mk', 'mr'] },
  { code: 'LUK', name: 'Luke', testament: 'NT', chapters: 24, aliases: ['luk', 'lk'] },
  { code: 'JHN', name: 'John', testament: 'NT', chapters: 21, aliases: ['jhn', 'jn', 'joh'] },
  { code: 'ACT', name: 'Acts', testament: 'NT', chapters: 28, aliases: ['act', 'ac'] },
  { code: 'ROM', name: 'Romans', testament: 'NT', chapters: 16, aliases: ['rom', 'ro', 'rm'] },
  { code: '1CO', name: '1 Corinthians', testament: 'NT', chapters: 16, aliases: ['1co', '1cor', '1 cor', 'i cor', 'i corinthians'] },
  { code: '2CO', name: '2 Corinthians', testament: 'NT', chapters: 13, aliases: ['2co', '2cor', '2 cor', 'ii cor', 'ii corinthians'] },
  { code: 'GAL', name: 'Galatians', testament: 'NT', chapters: 6, aliases: ['gal', 'ga'] },
  { code: 'EPH', name: 'Ephesians', testament: 'NT', chapters: 6, aliases: ['eph', 'ep'] },
  { code: 'PHP', name: 'Philippians', testament: 'NT', chapters: 4, aliases: ['php', 'phil', 'pp'] },
  { code: 'COL', name: 'Colossians', testament: 'NT', chapters: 4, aliases: ['col', 'co'] },
  { code: '1TH', name: '1 Thessalonians', testament: 'NT', chapters: 5, aliases: ['1th', '1thess', '1 thess', '1 thes', 'i thess'] },
  { code: '2TH', name: '2 Thessalonians', testament: 'NT', chapters: 3, aliases: ['2th', '2thess', '2 thess', '2 thes', 'ii thess'] },
  { code: '1TI', name: '1 Timothy', testament: 'NT', chapters: 6, aliases: ['1ti', '1tim', '1 tim', 'i tim', 'i timothy'] },
  { code: '2TI', name: '2 Timothy', testament: 'NT', chapters: 4, aliases: ['2ti', '2tim', '2 tim', 'ii tim', 'ii timothy'] },
  { code: 'TIT', name: 'Titus', testament: 'NT', chapters: 3, aliases: ['tit', 'ti'] },
  { code: 'PHM', name: 'Philemon', testament: 'NT', chapters: 1, aliases: ['phm', 'phlm', 'philem'] },
  { code: 'HEB', name: 'Hebrews', testament: 'NT', chapters: 13, aliases: ['heb', 'he'] },
  { code: 'JAS', name: 'James', testament: 'NT', chapters: 5, aliases: ['jas', 'jm'] },
  { code: '1PE', name: '1 Peter', testament: 'NT', chapters: 5, aliases: ['1pe', '1pet', '1pt', '1 pet', 'i pet', 'i peter'] },
  { code: '2PE', name: '2 Peter', testament: 'NT', chapters: 3, aliases: ['2pe', '2pet', '2pt', '2 pet', 'ii pet', 'ii peter'] },
  { code: '1JN', name: '1 John', testament: 'NT', chapters: 5, aliases: ['1jn', '1jhn', '1 jn', '1 john', 'i john'] },
  { code: '2JN', name: '2 John', testament: 'NT', chapters: 1, aliases: ['2jn', '2jhn', '2 jn', '2 john', 'ii john'] },
  { code: '3JN', name: '3 John', testament: 'NT', chapters: 1, aliases: ['3jn', '3jhn', '3 jn', '3 john', 'iii john'] },
  { code: 'JUD', name: 'Jude', testament: 'NT', chapters: 1, aliases: ['jud', 'jd'] },
  { code: 'REV', name: 'Revelation', testament: 'NT', chapters: 22, aliases: ['rev', 're', 'revelations'] },
];

export const OLD_TESTAMENT_BOOKS = BIBLE_BOOKS.filter((b) => b.testament === 'OT');
export const NEW_TESTAMENT_BOOKS = BIBLE_BOOKS.filter((b) => b.testament === 'NT');

// Controlled abbreviation map (GEN -> Genesis, EXO -> Exodus, JOS -> Joshua, etc.)
export const BIBLE_ABBREVIATION_MAP: Record<string, string> = {};
const normalizedLookup = new Map<string, BibleBookMeta>();

function cleanBookKey(s: string): string {
  return s.toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ').trim();
}

for (const meta of BIBLE_BOOKS) {
  BIBLE_ABBREVIATION_MAP[meta.code] = meta.name;
  normalizedLookup.set(cleanBookKey(meta.code), meta);
  normalizedLookup.set(cleanBookKey(meta.name), meta);
  normalizedLookup.set(cleanBookKey(meta.name).replace(/\s+/g, ''), meta);
  for (const alias of meta.aliases) {
    const k = cleanBookKey(alias);
    normalizedLookup.set(k, meta);
    normalizedLookup.set(k.replace(/\s+/g, ''), meta);
  }
}

export function getBookMeta(name: string): BibleBookMeta | undefined {
  return normalizedLookup.get(cleanBookKey(name)) || normalizedLookup.get(cleanBookKey(name).replace(/\s+/g, ''));
}

/**
 * Validates and canonicalizes a book name or controlled abbreviation during Bible import.
 * Accepts full names ("Genesis"), standard codes ("GEN", "1CO", "PHP"), and known aliases ("Ps", "Phil").
 * Returns null for unrecognized / malformed book labels.
 */
export function validateAndCanonicalizeBook(rawBook: string): BibleBookMeta | null {
  return normalizeBookInput(rawBook);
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

function normalizeBookInput(rawBook: string): BibleBookMeta | null {
  let clean = cleanBookKey(rawBook);
  if (!clean) return null;
  clean = clean
    .replace(/^first\s+/, '1 ')
    .replace(/^second\s+/, '2 ')
    .replace(/^third\s+/, '3 ')
    .replace(/^iii\s+/, '3 ')
    .replace(/^ii\s+/, '2 ')
    .replace(/^i\s+/, '1 ');
  return normalizedLookup.get(clean) || normalizedLookup.get(clean.replace(/\s+/g, '')) || null;
}

/**
 * Ambiguity-safe speed-typing expansion for book names & controlled abbreviations:
 * - "GEN" -> "Genesis" (unambiguous!)
 * - "JOS" -> "Joshua" (unambiguous!)
 * - "JHN" -> "John" (unambiguous!)
 * - "PHIL" -> "Philippians" (explicit alias!)
 * - "JO" -> null (ambiguous across Job, Joel, John, Jonah, Joshua — show suggestions!)
 * - "PH" -> null (ambiguous across Philippians, Philemon — show suggestions!)
 */
export function tryExpandBookPrefix(rawBookToken: string): BibleBookMeta | null {
  const cleaned = cleanBookKey(rawBookToken)
    .replace(/^first\s+/, '1 ')
    .replace(/^second\s+/, '2 ')
    .replace(/^third\s+/, '3 ')
    .replace(/^iii\s+/, '3 ')
    .replace(/^ii\s+/, '2 ')
    .replace(/^i\s+/, '1 ');
  if (!cleaned || cleaned.length < 2) return null;

  // 1) Exact controlled abbreviation / full name match wins immediately (GEN, JOS, JHN, PHIL, PS, 1CO, 1 COR, etc.)
  const exact = normalizedLookup.get(cleaned) || normalizedLookup.get(cleaned.replace(/\s+/g, ''));
  if (exact) return exact;

  // 2) Unique prefix match across full book names (minimum 3 chars so short prefixes stay ambiguity-safe)
  if (cleaned.length >= 3) {
    const compact = cleaned.replace(/\s+/g, '');
    const hits = BIBLE_BOOKS.filter((b) => {
      const nl = b.name.toLowerCase();
      return nl.startsWith(cleaned) || nl.replace(/\s+/g, '').startsWith(compact);
    });
    if (hits.length === 1) return hits[0];
  }

  return null;
}

/**
 * Intelligent reference parser supporting:
 * - Controlled abbreviations & aliases: GEN 21 4, GEN 21:4, JOS 1 9, JHN 3 16, PHIL 4 13, PS 23, 1 COR 13, 1CO 13:4
 * - Spaces instead of colons: "Genesis 21 4", "John 3 16"
 * - Missing punctuation & verse ranges: "1 Cor 13 4-7", "Rom 8:28-31"
 * - Chapter-only: "GEN 21", "Genesis 13", "PS 23", "1 COR 13"
 */
export function parseBibleReference(raw: string): ParsedReference | null {
  const input = raw.trim().replace(/[–—]/g, '-');
  if (!input) return null;

  const m = input.match(
    /^((?:[1-3]|I{1,3}|first|second|third)\s*)?([A-Za-z][A-Za-z.\s]*?)\s*(\d+)(?:\s*([:.\s])\s*(\d+)(?:\s*-\s*(\d+))?)?$/i
  );
  if (!m) return null;

  const prefixRaw = (m[1] || '').trim();
  const bookRaw = `${prefixRaw ? `${prefixRaw} ` : ''}${m[2]}`.trim();
  const meta = normalizeBookInput(bookRaw) || tryExpandBookPrefix(bookRaw);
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
 * Instant zero-latency autocomplete suggestions using the real 66-book list & controlled abbreviation table.
 * Ambiguous inputs (e.g., "JO", "PH", "MA") return ALL matching books instead of guessing.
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
        subtitle: `Enter selects · Enter again displays ${parsed.book} ${parsed.chapter}:${parsed.verseSpec}`,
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

  // 2) Matching Bible books by prefix / controlled abbreviation / alias
  const cleanQ = cleanBookKey(q);
  const compactQ = cleanQ.replace(/\s+/g, '');
  const bookOnly = cleanQ.replace(/\s*\d.*$/, '').trim();
  const compactBookOnly = bookOnly.replace(/\s+/g, '');

  if (bookOnly.length >= 1) {
    const ranked: Array<{ meta: BibleBookMeta; score: number }> = [];
    for (const meta of BIBLE_BOOKS) {
      const nameL = meta.name.toLowerCase();
      const nameCompact = nameL.replace(/\s+/g, '');
      const codeL = meta.code.toLowerCase();
      let score = 0;
      if (nameL === bookOnly || codeL === bookOnly || meta.aliases.some((a) => a.toLowerCase() === bookOnly)) score = 100;
      else if (nameCompact === compactBookOnly || meta.aliases.some((a) => a.replace(/\s+/g, '') === compactBookOnly)) score = 95;
      else if (nameL.startsWith(bookOnly) || codeL.startsWith(bookOnly)) score = 82;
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
        subtitle: `${meta.code} · ${meta.testament === 'OT' ? 'Old' : 'New'} Testament · ${meta.chapters} ch`,
      });
    }
  }

  return out.slice(0, limit);
}
