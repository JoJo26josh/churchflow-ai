import type { VoiceNavCommand } from '../types/app';
import { detectSpokenReferences } from './referenceDetector';
import { parseBibleReference, validateAndCanonicalizeBook } from '../lib/bibleData';

// Dedicated Voice-Controlled Bible Navigation Engine.
// Runs in a separate pipeline from transcription and semantic Bible search.
// Supports natural conversational phrasing while strictly guarding against
// ordinary preaching sentences (e.g. "Jesus told His disciples to go to the next town").

interface CommandPattern {
  action: VoiceNavCommand['action'];
  regex: RegExp;
  confidence: number;
  reason: string;
}

const STRICT_COMMAND_PATTERNS: CommandPattern[] = [
  // Single-word or short natural "next" / "next verse"
  {
    action: 'next-verse',
    regex: /^\s*(?:please\s+|okay\s+|ok\s+|alright\s+|now\s+)?(?:can\s+(?:we|you)\s+|let'?s\s+|could\s+we\s+)?(?:go\s+(?:to\s+(?:the\s+)?)?|move\s+(?:to\s+(?:the\s+)?)?|advance\s+(?:to\s+(?:the\s+)?)?|show\s+(?:the\s+)?)?next(?:\s+verse|\s+one)?(?:\s+please)?[.!?,]*\s*$/i,
    confidence: 96,
    reason: 'Natural voice command: Next verse',
  },
  // Single-word or short natural "previous" / "previous verse" / "go back"
  {
    action: 'prev-verse',
    regex: /^\s*(?:please\s+|okay\s+|ok\s+|alright\s+|now\s+)?(?:can\s+(?:we|you)\s+|let'?s\s+|could\s+we\s+)?(?:go\s+(?:back\s+(?:one\s+|a\s+|to\s+(?:the\s+)?)?|to\s+(?:the\s+)?)?|move\s+(?:back\s+)?(?:to\s+(?:the\s+)?)?|show\s+(?:the\s+)?)?(?:previous|prev|last|back\s+a)(?:\s+verse|\s+one)?(?:\s+please)?[.!?,]*\s*$/i,
    confidence: 96,
    reason: 'Natural voice command: Previous verse',
  },
  // Explicit "go back" without noun (ambiguous between verse/passage -> confirm if unsure, or prev-verse at high conf)
  {
    action: 'prev-verse',
    regex: /^\s*(?:please\s+|okay\s+|ok\s+)?(?:can\s+we\s+)?go\s+back(?:\s+one|\s+a\s+verse)?(?:\s+please)?[.!?,]*\s*$/i,
    confidence: 88,
    reason: 'Natural voice command: Previous verse',
  },
  // Next chapter
  {
    action: 'next-chapter',
    regex: /^\s*(?:please\s+|okay\s+|ok\s+|now\s+)?(?:can\s+(?:we|you)\s+|let'?s\s+|could\s+we\s+)?(?:go\s+(?:to\s+(?:the\s+)?)?|move\s+(?:to\s+(?:the\s+)?)?|advance\s+(?:to\s+(?:the\s+)?)?|open\s+(?:the\s+)?|turn\s+to\s+(?:the\s+)?)?next\s+chapter(?:\s+please)?[.!?,]*\s*$/i,
    confidence: 97,
    reason: 'Natural voice command: Next chapter',
  },
  // Previous chapter
  {
    action: 'prev-chapter',
    regex: /^\s*(?:please\s+|okay\s+|ok\s+|now\s+)?(?:can\s+(?:we|you)\s+|let'?s\s+|could\s+we\s+)?(?:go\s+(?:back\s+(?:one\s+|to\s+(?:the\s+)?)?|to\s+(?:the\s+)?)?|move\s+(?:to\s+(?:the\s+)?)?|open\s+(?:the\s+)?)?(?:previous|prev|last|back\s+one)\s+chapter(?:\s+please)?[.!?,]*\s*$/i,
    confidence: 97,
    reason: 'Natural voice command: Previous chapter',
  },
  // Previous passage
  {
    action: 'prev-passage',
    regex: /^\s*(?:please\s+|okay\s+|ok\s+)?(?:can\s+we\s+)?(?:go\s+(?:back\s+to\s+(?:the\s+)?|to\s+(?:the\s+)?))?(?:previous|last)\s+passage(?:\s+please)?[.!?,]*\s*$/i,
    confidence: 95,
    reason: 'Natural voice command: Previous passage',
  },
  // Explicit "go back one chapter"
  {
    action: 'prev-chapter',
    regex: /^\s*(?:please\s+|okay\s+|ok\s+)?(?:can\s+we\s+)?go\s+back\s+one\s+chapter(?:\s+please)?[.!?,]*\s*$/i,
    confidence: 97,
    reason: 'Natural voice command: Go back one chapter',
  },
  // Explicit "go back one verse"
  {
    action: 'prev-verse',
    regex: /^\s*(?:please\s+|okay\s+|ok\s+)?(?:can\s+we\s+)?go\s+back\s+one\s+verse(?:\s+please)?[.!?,]*\s*$/i,
    confidence: 97,
    reason: 'Natural voice command: Go back one verse',
  },
];

// Action cues required to interpret a spoken Bible reference as a direct navigation command
const GOTO_CUE_RE =
  /\b(?:open(?:\s+up)?|take\s+me\s+to|go\s+to|can\s+we\s+(?:go\s+to|read|open|turn\s+to)|let'?s\s+(?:read|open|go\s+to|turn\s+to)|turn(?:\s+your\s+bibles?)?\s+to|pull\s+up|jump\s+to|show(?:\s+me)?|navigate\s+to|display)\s+/i;

// Narrative / ambiguous phrases that MUST block accidental voice navigation
const NARRATIVE_BLOCK_RE =
  /\b(?:told\s+his\s+disciples|next\s+town|next\s+city|next\s+village|next\s+day|next\s+week|next\s+morning|next\s+year|next\s+time|next\s+step|next\s+chapter\s+of\s+(?:your|our|my|their|his|her)\s+life|go\s+to\s+the\s+next\s+(?:place|room|house|level|stage|town)|open\s+(?:your|our|my)\s+(?:heart|eyes|mind|ears)|next\s+sunday|next\s+month|go\s+back\s+to\s+(?:egypt|work|school|home|bed)|previous\s+(?:sermon|week|message|sunday))\b/i;

// Duplicate command suppression (prevents STT partial/final echo from firing twice)
const recentCommands = new Map<string, number>();
const DEDUPE_WINDOW_MS = 2500;

export function resetVoiceCommandDedupe(): void {
  recentCommands.clear();
}

export function detectVoiceNavCommand(rawUtterance: string): VoiceNavCommand | null {
  const clean = rawUtterance.trim();
  if (!clean || clean.length < 4 || clean.length > 200) return null;

  // Hard guardrail against ordinary preaching / narrative speech
  if (NARRATIVE_BLOCK_RE.test(clean)) return null;

  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const makeId = (suffix: string) => `vnav-${now}-${suffix}`;

  const isDuplicate = (fingerprint: string): boolean => {
    const prev = recentCommands.get(fingerprint);
    if (prev && now - prev < DEDUPE_WINDOW_MS) return true;
    recentCommands.set(fingerprint, now);
    // Keep map tiny
    if (recentCommands.size > 30) {
      for (const [k, ts] of recentCommands.entries()) {
        if (now - ts > DEDUPE_WINDOW_MS * 2) recentCommands.delete(k);
      }
    }
    return false;
  };

  // 1) Natural relative navigation commands ("next", "can we go next?", "go previous", "previous chapter", etc.)
  for (const pat of STRICT_COMMAND_PATTERNS) {
    if (pat.regex.test(clean)) {
      const fp = `${pat.action}::${clean.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
      if (isDuplicate(fp)) return null;
      return {
        id: makeId(pat.action),
        action: pat.action,
        confidence: pat.confidence,
        spokenText: clean,
        reason: pat.reason,
        ambiguous: pat.confidence < 90,
        detectedAt: nowIso,
      };
    }
  }

  // 2) Explicit "goto reference" commands ("let's read Philippians 4:13", "open Genesis 21:4", "take me to Psalm 23", "open GEN 21 4")
  const cueMatch = clean.match(GOTO_CUE_RE);
  if (cueMatch && cueMatch.index !== undefined) {
    const afterCue = clean.slice(cueMatch.index + cueMatch[0].length).replace(/[.!?,]+$/, '').trim();
    const refs = detectSpokenReferences(clean);

    // Also try strict abbreviated parser directly on text right after the cue ("open GEN 21 4")
    if (refs.length === 0) {
      const parsed = parseBibleReference(afterCue);
      if (parsed) {
        const parts = parsed.verseSpec.split('-').map((n) => parseInt(n.trim(), 10));
        const vStart = parts[0] || 1;
        const vEnd = parts[1] || vStart;
        const label = parsed.hasExplicitVerse
          ? `${parsed.book} ${parsed.chapter}:${parsed.verseSpec}`
          : `${parsed.book} ${parsed.chapter}`;
        const fp = `goto::${parsed.book}::${parsed.chapter}::${vStart}-${vEnd}`;
        if (isDuplicate(fp)) return null;
        return {
          id: makeId('goto'),
          action: 'goto-reference',
          confidence: 95,
          spokenText: clean,
          reason: `Voice navigation command to ${label}`,
          reference: { book: parsed.book, chapter: parsed.chapter, verseStart: vStart, verseEnd: vEnd, label },
          ambiguous: false,
          detectedAt: nowIso,
        };
      }
    }

    if (refs.length === 1 && refs[0].confidence >= 82) {
      const r = refs[0];
      const distance = r.startIndex - cueMatch.index;
      if (distance >= 0 && distance <= 44) {
        const label = r.isChapterOnly
          ? `${r.book} ${r.chapter}`
          : r.verseEnd > r.verseStart
            ? `${r.book} ${r.chapter}:${r.verseStart}–${r.verseEnd}`
            : `${r.book} ${r.chapter}:${r.verseStart}`;
        const fp = `goto::${r.book}::${r.chapter}::${r.verseStart}-${r.verseEnd}`;
        if (isDuplicate(fp)) return null;
        return {
          id: makeId('goto'),
          action: 'goto-reference',
          confidence: Math.min(99, r.confidence),
          spokenText: clean,
          reason: `Voice navigation command to ${label}`,
          reference: {
            book: r.book,
            chapter: r.chapter,
            verseStart: r.verseStart,
            verseEnd: r.isChapterOnly ? 1 : r.verseEnd,
            label,
          },
          ambiguous: false,
          detectedAt: nowIso,
        };
      }
    }

    // Multiple refs in one navigation cue -> ask operator confirmation instead of guessing
    if (refs.length > 1) {
      const r = refs[0];
      const label = `${r.book} ${r.chapter}:${r.verseStart}`;
      return {
        id: makeId('ambig'),
        action: 'goto-reference',
        confidence: 70,
        spokenText: clean,
        reason: `Multiple references heard — confirm ${label}?`,
        reference: {
          book: r.book,
          chapter: r.chapter,
          verseStart: r.verseStart,
          verseEnd: r.verseEnd,
          label,
        },
        ambiguous: true,
        detectedAt: nowIso,
      };
    }

    // Book name without chapter/verse (e.g. "open Romans") -> ask operator confirmation rather than guessing chapter 1
    if (refs.length === 0 && afterCue) {
      const bookOnly = validateAndCanonicalizeBook(afterCue);
      if (bookOnly) {
        const fp = `bookonly::${bookOnly.name}`;
        if (isDuplicate(fp)) return null;
        return {
          id: makeId('ambig-book'),
          action: 'goto-reference',
          confidence: 65,
          spokenText: clean,
          reason: `Book "${bookOnly.name}" heard without chapter/verse — confirm ${bookOnly.name} 1:1?`,
          reference: {
            book: bookOnly.name,
            chapter: 1,
            verseStart: 1,
            verseEnd: 1,
            label: `${bookOnly.name} 1:1`,
          },
          ambiguous: true,
          detectedAt: nowIso,
        };
      }
    }
  }

  return null;
}
