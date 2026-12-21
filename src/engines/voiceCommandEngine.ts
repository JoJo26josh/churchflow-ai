import type { VoiceNavCommand } from '../types/app';
import { detectSpokenReferences } from './referenceDetector';

// Dedicated Voice-Controlled Bible Navigation Engine.
// Runs in a separate pipeline from transcription and semantic Bible search.
// Strictly guards against ordinary preaching sentences (e.g.
// "Jesus told His disciples to go to the next town" MUST NEVER trigger navigation!).

const STRICT_COMMAND_PATTERNS: Array<{
  action: VoiceNavCommand['action'];
  regex: RegExp;
  confidence: number;
  reason: string;
}> = [
  {
    action: 'next-verse',
    regex: /^\s*(?:please\s+|okay\s+|ok\s+)?(?:go\s+to\s+(?:the\s+)?|move\s+to\s+(?:the\s+)?|advance\s+(?:to\s+(?:the\s+)?)?|show\s+(?:the\s+)?)?next\s+verse(?:\s+please)?[.!?]*\s*$/i,
    confidence: 97,
    reason: 'Explicit voice navigation command: Next verse',
  },
  {
    action: 'prev-verse',
    regex: /^\s*(?:please\s+|okay\s+|ok\s+)?(?:go\s+(?:back\s+(?:one\s+|to\s+(?:the\s+)?)?|to\s+(?:the\s+)?)|move\s+to\s+(?:the\s+)?|show\s+(?:the\s+)?)?(?:previous|prev|last|back\s+a)\s+verse(?:\s+please)?[.!?]*\s*$/i,
    confidence: 97,
    reason: 'Explicit voice navigation command: Previous verse',
  },
  {
    action: 'next-chapter',
    regex: /^\s*(?:please\s+|okay\s+|ok\s+)?(?:go\s+to\s+(?:the\s+)?|move\s+to\s+(?:the\s+)?|advance\s+(?:to\s+(?:the\s+)?)?|open\s+(?:the\s+)?)?next\s+chapter(?:\s+please)?[.!?]*\s*$/i,
    confidence: 97,
    reason: 'Explicit voice navigation command: Next chapter',
  },
  {
    action: 'prev-chapter',
    regex: /^\s*(?:please\s+|okay\s+|ok\s+)?(?:go\s+(?:back\s+(?:one\s+|to\s+(?:the\s+)?)?|to\s+(?:the\s+)?)|move\s+to\s+(?:the\s+)?|open\s+(?:the\s+)?)?(?:previous|prev|last|back\s+one)\s+chapter(?:\s+please)?[.!?]*\s*$/i,
    confidence: 97,
    reason: 'Explicit voice navigation command: Previous chapter',
  },
  {
    action: 'prev-passage',
    regex: /^\s*(?:please\s+|okay\s+|ok\s+)?(?:go\s+(?:back\s+to\s+(?:the\s+)?|to\s+(?:the\s+)?))?(?:previous|last)\s+passage(?:\s+please)?[.!?]*\s*$/i,
    confidence: 95,
    reason: 'Explicit voice navigation command: Previous passage',
  },
  {
    action: 'prev-chapter',
    regex: /^\s*(?:please\s+|okay\s+|ok\s+)?go\s+back\s+one\s+chapter(?:\s+please)?[.!?]*\s*$/i,
    confidence: 97,
    reason: 'Explicit voice navigation command: Go back one chapter',
  },
  {
    action: 'prev-verse',
    regex: /^\s*(?:please\s+|okay\s+|ok\s+)?go\s+back\s+one\s+verse(?:\s+please)?[.!?]*\s*$/i,
    confidence: 97,
    reason: 'Explicit voice navigation command: Go back one verse',
  },
];

// Action cues required to interpret a spoken Bible reference as a direct navigation command
const GOTO_CUE_RE =
  /\b(?:open(?:\s+up)?|take\s+me\s+to|go\s+to|let'?s\s+read|turn(?:\s+your\s+bibles?)?\s+to|pull\s+up|jump\s+to|show(?:\s+me)?|navigate\s+to|display)\s+/i;

// Narrative / ambiguous phrases that MUST block accidental voice navigation
const NARRATIVE_BLOCK_RE =
  /\b(?:told\s+his\s+disciples|next\s+town|next\s+city|next\s+village|next\s+day|next\s+week|next\s+morning|next\s+year|next\s+time|next\s+step|next\s+chapter\s+of\s+(?:your|our|my|their|his|her)\s+life|go\s+to\s+the\s+next\s+(?:place|room|house|level|stage)|open\s+(?:your|our|my)\s+(?:heart|eyes|mind|ears))\b/i;

export function detectVoiceNavCommand(rawUtterance: string): VoiceNavCommand | null {
  const clean = rawUtterance.trim();
  if (!clean || clean.length < 4 || clean.length > 180) return null;

  // Hard guardrail against ordinary preaching / narrative speech
  if (NARRATIVE_BLOCK_RE.test(clean)) return null;

  const nowIso = new Date().toISOString();
  const makeId = (suffix: string) => `vnav-${Date.now()}-${suffix}`;

  // 1) Concise relative navigation commands ("next verse", "previous verse", "go back one chapter", etc.)
  for (const pat of STRICT_COMMAND_PATTERNS) {
    if (pat.regex.test(clean)) {
      return {
        id: makeId(pat.action),
        action: pat.action,
        confidence: pat.confidence,
        spokenText: clean,
        reason: pat.reason,
        detectedAt: nowIso,
      };
    }
  }

  // 2) Explicit "goto reference" commands ("open Genesis chapter thirteen", "take me to John 3:16", "let's read Psalm 23")
  if (GOTO_CUE_RE.test(clean)) {
    const refs = detectSpokenReferences(clean);
    if (refs.length === 1 && refs[0].confidence >= 84) {
      const r = refs[0];
      // Ensure cue actually precedes the detected reference closely (not unrelated words in long sermon sentence)
      const cueIdx = clean.search(GOTO_CUE_RE);
      const distance = r.startIndex - cueIdx;
      if (cueIdx !== -1 && distance >= 0 && distance <= 36) {
        const label = r.isChapterOnly
          ? `${r.book} ${r.chapter}`
          : r.verseEnd > r.verseStart
            ? `${r.book} ${r.chapter}:${r.verseStart}–${r.verseEnd}`
            : `${r.book} ${r.chapter}:${r.verseStart}`;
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
          detectedAt: nowIso,
        };
      }
    }
  }

  return null;
}
