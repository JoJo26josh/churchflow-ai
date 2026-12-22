import { BIBLE_BOOKS, getBookMeta } from '../lib/bibleData';
import type { TranscriptHighlight } from '../types/app';
import { correctBibleTranscript } from './bibleSpeechCorrector';

// Deterministic spoken Bible Reference Detection Engine.
// Handles formal and informal spoken English patterns, converting number words
// ("three sixteen", "chapter one verse one", "first corinthians thirteen",
// "verses three to twelve", "turn your Bible to the book of Romans").
// Never invents chapter numbers or verse numbers outside canonical bounds.

export interface DetectedReference {
  book: string;
  chapter: number;
  verseStart: number;
  verseEnd: number;
  confidence: number; // 0-100
  reason: string;
  matchedText: string;
  startIndex: number;
  endIndex: number;
  isChapterOnly: boolean;
}

const ONES: Record<string, number> = {
  zero: 0, one: 1, first: 1, two: 2, second: 2, three: 3, third: 3,
  four: 4, fourth: 4, five: 5, fifth: 5, six: 6, sixth: 6, seven: 7,
  seventh: 7, eight: 8, eighth: 8, nine: 9, ninth: 9, ten: 10, tenth: 10,
  eleven: 11, eleventh: 11, twelve: 12, twelfth: 12, thirteen: 13,
  fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
};

const TENS: Record<string, number> = {
  twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50,
  sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};

const ORDINAL_PREFIX: Record<string, string> = {
  first: '1', '1st': '1', i: '1', one: '1', '1': '1',
  second: '2', '2nd': '2', ii: '2', two: '2', '2': '2',
  third: '3', '3rd': '3', iii: '3', three: '3', '3': '3',
};

function parseSpokenNumber(raw: string): number | null {
  const s = raw.trim().toLowerCase().replace(/-/g, ' ').replace(/\s+/g, ' ');
  if (/^\d+$/.test(s)) return parseInt(s, 10);
  if (s in ONES) return ONES[s];
  if (s in TENS) return TENS[s];
  const parts = s.split(' ');
  if (parts.length === 2 && parts[0] in TENS && parts[1] in ONES) {
    return TENS[parts[0]] + ONES[parts[1]];
  }
  return null;
}

// Build regex alternation matching all 66 books + common spoken forms & ordinals
const BOOK_PATTERNS: Array<{ canonical: string; regex: string }> = [];
for (const meta of BIBLE_BOOKS) {
  const forms = new Set<string>([meta.name.toLowerCase()]);
  for (const a of meta.aliases) forms.add(a.toLowerCase());
  // Add singular "psalm" for Psalms
  if (meta.name === 'Psalms') forms.add('psalm');
  // Add spoken ordinals for numbered books ("first corinthians", "second samuel")
  const m = meta.name.match(/^([1-3])\s+(.+)$/);
  if (m) {
    const base = m[2].toLowerCase();
    const num = m[1];
    const words = num === '1' ? ['first', '1st', 'one'] : num === '2' ? ['second', '2nd', 'two'] : ['third', '3rd', 'three'];
    for (const w of words) {
      forms.add(`${w} ${base}`);
      if (meta.aliases[0]?.includes(' ')) {
        const shortBase = meta.aliases[0].split(' ').slice(1).join(' ');
        if (shortBase) forms.add(`${w} ${shortBase}`);
      }
    }
  }
  for (const f of forms) {
    BOOK_PATTERNS.push({
      canonical: meta.name,
      regex: f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'),
    });
  }
}
BOOK_PATTERNS.sort((a, b) => b.regex.length - a.regex.length);

const NUM_WORD_GROUP =
  '(?:\\d+|(?:twenty|thirty|forty|fourty|fifty|sixty|seventy|eighty|ninety)(?:[\\s-](?:one|two|three|four|five|six|seven|eight|nine))?|nineteen|eighteen|seventeen|sixteen|fifteen|fourteen|thirteen|twelfth|twelve|eleventh|eleven|tenth|ten|ninth|nine|eighth|eight|seventh|seven|sixth|six|fifth|five|fourth|four|third|three|second|two|first|one)';

const BOOK_ALT = BOOK_PATTERNS.map((p) => p.regex).join('|');

function resolveBookCanonical(matched: string): string | null {
  const norm = matched.toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ').trim();
  // Replace leading ordinal word with digit
  const tokens = norm.split(' ');
  let lookup = norm;
  if (tokens.length >= 2 && tokens[0] in ORDINAL_PREFIX) {
    lookup = `${ORDINAL_PREFIX[tokens[0]]} ${tokens.slice(1).join(' ')}`;
  }
  for (const meta of BIBLE_BOOKS) {
    if (meta.name.toLowerCase() === lookup) return meta.name;
    if (meta.aliases.some((a) => a.toLowerCase() === lookup || a.toLowerCase().replace(/\s+/g, '') === lookup.replace(/\s+/g, ''))) {
      return meta.name;
    }
  }
  return null;
}

export function detectSpokenReferences(rawTranscript: string): DetectedReference[] {
  const transcript = correctBibleTranscript(rawTranscript).corrected;
  const results: DetectedReference[] = [];
  const usedRanges: Array<[number, number]> = [];

  const overlaps = (start: number, end: number) =>
    usedRanges.some(([s, e]) => start < e && end > s);

  // Pattern 1: "<Book> [chapter] <Ch> [: | verse(s)] <V1> [to|through|- <V2>]"
  const fullRe = new RegExp(
    `\\b(${BOOK_ALT})\\b\\s+(?:chapter\\s+)?(${NUM_WORD_GROUP})(?:\\s*(?::|\\bverses?\\b|\\bv\\.?\\b|\\s+)\\s*(${NUM_WORD_GROUP})(?:\\s*(?:-|–|—|\\bto\\b|\\bthrough\\b)\\s*(${NUM_WORD_GROUP}))?)?`,
    'gi'
  );

  let m: RegExpExecArray | null;
  while ((m = fullRe.exec(transcript)) !== null) {
    const startIndex = m.index;
    const matchedText = m[0];
    const endIndex = startIndex + matchedText.length;
    if (overlaps(startIndex, endIndex)) continue;

    const book = resolveBookCanonical(m[1]);
    if (!book) continue;
    const meta = getBookMeta(book);
    if (!meta) continue;

    const chapter = parseSpokenNumber(m[2]);
    if (!chapter || chapter < 1 || chapter > meta.chapters) continue;

    const rawV1 = m[3] ? parseSpokenNumber(m[3]) : null;
    const rawV2 = m[4] ? parseSpokenNumber(m[4]) : null;

    // Guard against false positives like "John one day" or "Mark two things"
    const hasExplicitVerseMarker = /(?::|\bverses?\b|\bv\.?\b|\bchapter\b)/i.test(matchedText);
    const trailing = transcript.slice(endIndex, endIndex + 12).toLowerCase();
    const followedByCommonNoun = /^\s+(day|days|time|times|thing|things|way|ways|people|year|years|man|men|more)\b/.test(trailing);

    let verseStart = 1;
    let verseEnd = 1;
    let isChapterOnly = false;
    let confidence = 96;

    if (rawV1 && rawV1 >= 1 && rawV1 <= 176 && !(!hasExplicitVerseMarker && followedByCommonNoun)) {
      verseStart = rawV1;
      verseEnd = rawV2 && rawV2 >= rawV1 && rawV2 <= 176 ? rawV2 : rawV1;
      confidence = hasExplicitVerseMarker ? 98 : 93;
    } else if (/^\s*(chapter\s+)/i.test(matchedText.slice(m[1].length)) || book === 'Psalms') {
      verseStart = 1;
      verseEnd = 999; // Caller resolves available chapter verses
      isChapterOnly = true;
      confidence = 88;
    } else {
      // Bare "First Corinthians thirteen"
      verseStart = 1;
      verseEnd = 999;
      isChapterOnly = true;
      confidence = 84;
    }

    // Check if the match was preceded by "first chapter of Genesis" phrasing
    usedRanges.push([startIndex, endIndex]);
    results.push({
      book,
      chapter,
      verseStart,
      verseEnd,
      confidence,
      reason: isChapterOnly
        ? `Explicit chapter reference: "${matchedText.trim()}"`
        : `Explicit spoken reference: "${matchedText.trim()}"`,
      matchedText: matchedText.trim(),
      startIndex,
      endIndex,
      isChapterOnly,
    });
  }

  // Pattern 2: "first chapter of Genesis" / "chapter 5 of Romans"
  const ofPattern = new RegExp(
    `\\b(?:the\\s+)?(${NUM_WORD_GROUP})\\s+chapter\\s+of\\s+(${BOOK_ALT})\\b|\\bchapter\\s+(${NUM_WORD_GROUP})\\s+of\\s+(${BOOK_ALT})\\b`,
    'gi'
  );
  while ((m = ofPattern.exec(transcript)) !== null) {
    const startIndex = m.index;
    const endIndex = startIndex + m[0].length;
    if (overlaps(startIndex, endIndex)) continue;
    const chNum = parseSpokenNumber(m[1] || m[3] || '');
    const book = resolveBookCanonical(m[2] || m[4] || '');
    if (!book || !chNum) continue;
    const meta = getBookMeta(book);
    if (!meta || chNum < 1 || chNum > meta.chapters) continue;
    usedRanges.push([startIndex, endIndex]);
    results.push({
      book,
      chapter: chNum,
      verseStart: 1,
      verseEnd: 999,
      confidence: 89,
      reason: `Spoken phrasing: "${m[0].trim()}"`,
      matchedText: m[0].trim(),
      startIndex,
      endIndex,
      isChapterOnly: true,
    });
  }

  // Pattern 3: Informal book cues ("turn your Bible to the book of Romans", "letter to the Ephesians", "gospel according to John")
  const cuePattern = new RegExp(
    `\\b(?:turn(?:\\s+your\\s+bibles?)?\\s+to(?:\\s+the\\s+book\\s+of)?|letter\\s+to\\s+the|gospel\\s+(?:according\\s+to|of)|book\\s+of)\\s+(${BOOK_ALT})\\b`,
    'gi'
  );
  while ((m = cuePattern.exec(transcript)) !== null) {
    const startIndex = m.index;
    const endIndex = startIndex + m[0].length;
    if (overlaps(startIndex, endIndex)) continue;
    const book = resolveBookCanonical(m[1]);
    if (!book) continue;
    usedRanges.push([startIndex, endIndex]);
    results.push({
      book,
      chapter: 1,
      verseStart: 1,
      verseEnd: 1,
      confidence: 72,
      reason: `Informal book cue: "${m[0].trim()}" (chapter not specified)`,
      matchedText: m[0].trim(),
      startIndex,
      endIndex,
      isChapterOnly: false,
    });
  }

  return results;
}

export function buildHighlights(
  text: string,
  refs: DetectedReference[]
): TranscriptHighlight[] {
  return refs.map((r) => ({
    start: r.startIndex,
    end: r.endIndex,
    label: r.isChapterOnly
      ? `${r.book} ${r.chapter}`
      : r.verseStart === r.verseEnd
        ? `${r.book} ${r.chapter}:${r.verseStart}`
        : `${r.book} ${r.chapter}:${r.verseStart}-${r.verseEnd}`,
    detectionType: 'exact_reference',
  }));
}
