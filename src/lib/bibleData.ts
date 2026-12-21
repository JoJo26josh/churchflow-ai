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

export function parseBibleReference(raw: string): ParsedReference | null {
  const input = raw.trim().replace(/[–—]/g, '-');
  if (!input) return null;

  // Match patterns like "1 Cor 13:4-7", "John 3:16", "Psalm 23:1-3", "Rom 8:28,31", "Jude 1:24"
  const match = input.match(/^((?:[1-3]|I{1,3})\s+)?([A-Za-z][A-Za-z.\s]+?)\s+(\d+)(?:\s*[:.]\s*([0-9][0-9,\s-]*))?$/i);
  if (!match) return null;

  const prefix = (match[1] || '').trim().replace(/\s+/g, ' ');
  const romanMap: Record<string, string> = { i: '1', ii: '2', iii: '3' };
  const normPrefix = romanMap[prefix.toLowerCase()] || prefix;
  const bookPart = `${normPrefix ? `${normPrefix} ` : ''}${match[2]}`
    .toLowerCase()
    .replace(/\./g, '')
    .replace(/\s+/g, ' ')
    .trim();

  const meta =
    normalizedLookup.get(bookPart) ||
    normalizedLookup.get(bookPart.replace(/\s+/g, ''));
  if (!meta) return null;

  const chapter = Number(match[3]);
  if (!Number.isInteger(chapter) || chapter < 1 || chapter > meta.chapters) return null;

  const verseSpec = (match[4] || '1').trim().replace(/\s*-\s*/g, '-').replace(/\s*,\s*/g, ', ');
  return {
    book: meta.name,
    chapter,
    verseSpec,
    reference: formatReference(meta.name, chapter, verseSpec),
  };
}
