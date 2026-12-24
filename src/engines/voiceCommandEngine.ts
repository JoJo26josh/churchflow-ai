import type { VoiceNavCommand } from '../types/app';
import { detectSpokenReferences } from './referenceDetector';
import { correctBibleTranscript } from './bibleSpeechCorrector';
import { resolveSpokenTranslationAlias } from './translationAliases';
import { parseBibleReference, validateAndCanonicalizeBook } from '../lib/bibleData';

// Dedicated Natural-Language Voice Navigation Engine.
// Runs in a separate pipeline from transcription and semantic Bible search.
// Normalizes conversational fillers, evaluates sentence intent + preaching guardrails,
// handles single-word ("Next", "Previous"), full-sentence ("Can we go to the next verse?",
// "Let's go to the next slide", "Can we go back one chapter?"), and explicit references
// ("Let's read Philippians 4:13", "Can we open Genesis chapter 21?").

interface CommandPattern {
  action: VoiceNavCommand['action'];
  regex: RegExp;
  confidence: number;
  reason: string;
  ambiguous?: boolean;
}

const LEAD_FILLERS =
  /^(?:(?:uh|um|ah|well|so|okay|ok|alright|right|now|please|kindly|hey|brother|sister|media|team|operator|church|friends|everyone)[,.\s]+)+/i;
const TRAIL_FILLERS =
  /[,.\s]+(?:please|thank\s+you|thanks|now|right\s+now|for\s+me|for\s+us|brother|sister|media|team)?[.!?,]*$/i;

const STRICT_COMMAND_PATTERNS: CommandPattern[] = [
  // Projection & Screen commands
  {
    action: 'projection-on',
    regex: /^(?:can\s+(?:we|you)\s+|could\s+(?:we|you)\s+|would\s+you\s+|let'?s\s+)?(?:turn\s+on\s+(?:the\s+)?projection|projection\s+on|put\s+projection\s+on|enable\s+projection|start\s+projection)$/i,
    confidence: 97,
    reason: 'Voice projection command: Projection ON',
  },
  {
    action: 'projection-off',
    regex: /^(?:can\s+(?:we|you)\s+|could\s+(?:we|you)\s+|would\s+you\s+|let'?s\s+)?(?:turn\s+off\s+(?:the\s+)?projection|projection\s+off|hide\s+(?:the\s+)?scripture|clear\s+(?:the\s+)?projection|disable\s+projection|stop\s+projection)$/i,
    confidence: 97,
    reason: 'Voice projection command: Projection OFF',
  },
  {
    action: 'display-current',
    regex: /^(?:can\s+(?:we|you)\s+|could\s+(?:we|you)\s+|would\s+you\s+|let'?s\s+)?(?:display\s+(?:the\s+)?scripture|show\s+(?:the\s+)?scripture|put\s+(?:the\s+)?scripture\s+(?:up|on\s+screen))$/i,
    confidence: 96,
    reason: 'Voice projection command: Display scripture',
  },
  {
    action: 'screen-on',
    regex: /^(?:can\s+(?:we|you)\s+|could\s+(?:we|you)\s+|would\s+you\s+|let'?s\s+)?(?:turn\s+on\s+(?:the\s+)?screen|show\s+(?:the\s+)?screen|screen\s+on|unblank\s+(?:the\s+)?screen|restore\s+(?:the\s+)?screen)$/i,
    confidence: 97,
    reason: 'Voice projection command: Screen ON',
  },
  {
    action: 'screen-off',
    regex: /^(?:can\s+(?:we|you)\s+|could\s+(?:we|you)\s+|would\s+you\s+|let'?s\s+)?(?:turn\s+off\s+(?:the\s+)?screen|screen\s+off|blank\s+(?:the\s+)?screen|black\s+(?:the\s+)?screen|hide\s+(?:the\s+)?screen)$/i,
    confidence: 97,
    reason: 'Voice projection command: Screen OFF',
  },

  // Slide navigation (must run before generic next/prev)
  {
    action: 'next-slide',
    regex: /^(?:can\s+(?:we|you)\s+|could\s+(?:we|you)\s+|would\s+you\s+|let'?s\s+|we\s+can\s+)?(?:go\s+(?:forward\s+|to\s+(?:the\s+)?)?|move\s+(?:forward\s+|to\s+(?:the\s+)?)?|advance\s+(?:to\s+(?:the\s+)?)?|show\s+(?:the\s+)?)?(?:next|following)\s+slide$/i,
    confidence: 97,
    reason: 'Natural voice command: Next slide',
  },
  {
    action: 'prev-slide',
    regex: /^(?:can\s+(?:we|you)\s+|could\s+(?:we|you)\s+|would\s+you\s+|let'?s\s+|we\s+can\s+)?(?:go\s+(?:back\s+(?:one\s+|to\s+(?:the\s+)?)?|to\s+(?:the\s+)?)?|move\s+(?:back\s+(?:one\s+|to\s+(?:the\s+)?)?|to\s+(?:the\s+)?)?|return\s+to\s+(?:the\s+)?|show\s+(?:the\s+)?)?(?:previous|prev|last)\s+slide$/i,
    confidence: 97,
    reason: 'Natural voice command: Previous slide',
  },
  {
    action: 'prev-slide',
    regex: /^(?:can\s+(?:we|you)\s+|could\s+(?:we|you)\s+|let'?s\s+)?(?:go|move)\s+back\s+one\s+slide$/i,
    confidence: 97,
    reason: 'Natural voice command: Go back one slide',
  },
  {
    action: 'next-slide',
    regex: /^(?:can\s+(?:we|you)\s+|could\s+(?:we|you)\s+|let'?s\s+)?(?:go|move)\s+forward\s+one\s+slide$/i,
    confidence: 97,
    reason: 'Natural voice command: Go forward one slide',
  },

  // Chapter navigation (must run before generic next/prev)
  {
    action: 'next-chapter',
    regex: /^(?:can\s+(?:we|you)\s+|could\s+(?:we|you)\s+|would\s+you\s+|let'?s\s+|we\s+can\s+)?(?:go\s+(?:forward\s+(?:one\s+|to\s+(?:the\s+)?)?|to\s+(?:the\s+)?)?|move\s+(?:forward\s+(?:one\s+|to\s+(?:the\s+)?)?|to\s+(?:the\s+)?)?|advance\s+(?:to\s+(?:the\s+)?)?|open\s+(?:the\s+)?|turn\s+to\s+(?:the\s+)?)?(?:next|following)\s+chapter$/i,
    confidence: 97,
    reason: 'Natural voice command: Next chapter',
  },
  {
    action: 'next-chapter',
    regex: /^(?:can\s+(?:we|you)\s+|could\s+(?:we|you)\s+|let'?s\s+)?(?:go|move)\s+forward\s+one\s+chapter$/i,
    confidence: 97,
    reason: 'Natural voice command: Go forward one chapter',
  },
  {
    action: 'prev-chapter',
    regex: /^(?:can\s+(?:we|you)\s+|could\s+(?:we|you)\s+|would\s+you\s+|let'?s\s+|we\s+can\s+)?(?:go\s+(?:back\s+(?:one\s+|to\s+(?:the\s+)?)?|to\s+(?:the\s+)?)?|move\s+(?:back\s+(?:one\s+|to\s+(?:the\s+)?)?|to\s+(?:the\s+)?)?|return\s+to\s+(?:the\s+)?|open\s+(?:the\s+)?|turn\s+back\s+to\s+(?:the\s+)?)?(?:previous|prev|last)\s+chapter$/i,
    confidence: 97,
    reason: 'Natural voice command: Previous chapter',
  },
  {
    action: 'prev-chapter',
    regex: /^(?:can\s+(?:we|you)\s+|could\s+(?:we|you)\s+|let'?s\s+)?(?:go|move)\s+back\s+(?:one|a)\s+chapter$/i,
    confidence: 97,
    reason: 'Natural voice command: Go back one chapter',
  },
  // "Can we go this chapter?" -> ambiguous intent (never auto-executes silently!)
  {
    action: 'next-chapter',
    regex: /^(?:can\s+(?:we|you)\s+|could\s+(?:we|you)\s+|let'?s\s+)?go\s+(?:to\s+)?this\s+chapter$/i,
    confidence: 68,
    ambiguous: true,
    reason: 'Ambiguous command ("go this chapter") — confirm advancing to next chapter?',
  },

  // Previous passage
  {
    action: 'prev-passage',
    regex: /^(?:can\s+(?:we|you)\s+|could\s+(?:we|you)\s+|let'?s\s+)?(?:go\s+(?:back\s+to\s+(?:the\s+)?|to\s+(?:the\s+)?)|return\s+to\s+(?:the\s+)?)?(?:previous|last)\s+passage$/i,
    confidence: 95,
    reason: 'Natural voice command: Previous passage',
  },

  // Verse navigation (including single-word "Next", "Previous", "Go forward one verse", "Go back one verse")
  {
    action: 'next-verse',
    regex: /^(?:can\s+(?:we|you)\s+|could\s+(?:we|you)\s+|would\s+you\s+|let'?s\s+|we\s+can\s+)?(?:go\s+(?:forward\s+(?:one\s+|to\s+(?:the\s+)?)?|to\s+(?:the\s+)?)?|move\s+(?:forward\s+(?:one\s+|to\s+(?:the\s+)?)?|to\s+(?:the\s+)?)?|advance\s+(?:to\s+(?:the\s+)?)?|show\s+(?:the\s+)?)?(?:next|following)(?:\s+verse|\s+one)?$/i,
    confidence: 96,
    reason: 'Natural voice command: Next verse',
  },
  {
    action: 'next-verse',
    regex: /^(?:can\s+(?:we|you)\s+|could\s+(?:we|you)\s+|let'?s\s+)?(?:go|move)\s+forward(?:\s+one\s+verse|\s+a\s+verse|\s+one)?$/i,
    confidence: 96,
    reason: 'Natural voice command: Go forward one verse',
  },
  {
    action: 'prev-verse',
    regex: /^(?:can\s+(?:we|you)\s+|could\s+(?:we|you)\s+|would\s+you\s+|let'?s\s+|we\s+can\s+)?(?:go\s+(?:back\s+(?:one\s+|a\s+|to\s+(?:the\s+)?)?|to\s+(?:the\s+)?)?|move\s+(?:back\s+(?:one\s+|to\s+(?:the\s+)?)?|to\s+(?:the\s+)?)?|return\s+to\s+(?:the\s+)?|show\s+(?:the\s+)?)?(?:previous|prev|last)(?:\s+verse|\s+one)?$/i,
    confidence: 96,
    reason: 'Natural voice command: Previous verse',
  },
  {
    action: 'prev-verse',
    regex: /^(?:can\s+(?:we|you)\s+|could\s+(?:we|you)\s+|let'?s\s+)?(?:go|move)\s+back(?:\s+one\s+verse|\s+a\s+verse|\s+one|\s+a\s+bit)?$/i,
    confidence: 95,
    reason: 'Natural voice command: Previous verse',
  },
];

// Action cues required to interpret a spoken Bible reference as a direct navigation command
const GOTO_CUE_RE =
  /\b(?:open(?:\s+up)?|take\s+me\s+to|go\s+to|can\s+we\s+(?:go\s+to|read|open|turn\s+to|look\s+at)|could\s+we\s+(?:go\s+to|read|open|turn\s+to)|let'?s\s+(?:read|open|go\s+to|turn\s+to|look\s+at)|turn(?:\s+your\s+bibles?)?\s+to|pull\s+up|jump\s+to|show(?:\s+me)?|navigate\s+to|display)\s+/i;

// Narrative / sermon guardrail: blocks ordinary preaching sentences from firing navigation commands
const NARRATIVE_BLOCK_RE =
  /\b(?:told\s+(?:his|her|the)\s+(?:disciples|people|servants|friend|brother)|next\s+(?:town|city|village|day|week|morning|year|time|step|level|stage|sunday|month|house|room|place|generation)|next\s+chapter\s+of\s+(?:your|our|my|their|his|her)\s+life|go\s+to\s+the\s+next\s+(?:place|room|house|level|stage|town|city|village)|open\s+(?:your|our|my)\s+(?:heart|eyes|mind|ears|mouth|hands)|go\s+back\s+to\s+(?:egypt|work|school|home|bed|sin|the\s+world|sleep)|previous\s+(?:sermon|week|message|sunday|year|life|season)|moving\s+to\s+the\s+next\s+(?:point|section|topic|part|thing))\b/i;

// Duplicate command suppression (prevents STT partial/final echo from firing twice)
const recentCommands = new Map<string, number>();
const DEDUPE_WINDOW_MS = 2500;

export function resetVoiceCommandDedupe(): void {
  recentCommands.clear();
}

function normalizeCommandText(raw: string): string {
  return raw
    .trim()
    .replace(/[’‘]/g, "'")
    .replace(LEAD_FILLERS, '')
    .replace(TRAIL_FILLERS, '')
    .replace(/[.!?,;:]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function detectVoiceNavCommand(rawUtterance: string): VoiceNavCommand | null {
  const corrected = correctBibleTranscript(rawUtterance).corrected;
  const clean = corrected.trim();
  if (!clean || clean.length < 3 || clean.length > 220) return null;

  // Hard guardrail against ordinary preaching / narrative speech
  if (NARRATIVE_BLOCK_RE.test(clean)) return null;

  const normalized = normalizeCommandText(clean);
  if (!normalized) return null;

  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const makeId = (suffix: string) => `vnav-${now}-${suffix}`;

  const isDuplicate = (fingerprint: string): boolean => {
    const prev = recentCommands.get(fingerprint);
    if (prev && now - prev < DEDUPE_WINDOW_MS) return true;
    recentCommands.set(fingerprint, now);
    if (recentCommands.size > 40) {
      for (const [k, ts] of recentCommands.entries()) {
        if (now - ts > DEDUPE_WINDOW_MS * 2) recentCommands.delete(k);
      }
    }
    return false;
  };

  // 0) Voice-controlled Bible translation switching (strictly gated on explicit command verbs so sermon words never misfire!)
  const transMatch = normalized.match(
    /^(?:can\s+(?:we|you)\s+|could\s+(?:we|you)\s+|would\s+you\s+|let'?s\s+)?(?:change\s+(?:back\s+)?to|switch\s+(?:back\s+)?to|go\s+back\s+to|move\s+to|use|get|show\s+(?:this|it)\s+in|read\s+(?:this|it)\s+in|display\s+(?:this|it)\s+in|put\s+(?:this|it)\s+in|open\s+(?:this|it)\s+in)\s+(?:the\s+)?(.+?)$/i
  );
  if (transMatch && transMatch[1]) {
    const aliasHit = resolveSpokenTranslationAlias(transMatch[1], { verbGated: true });
    if (aliasHit) {
      const fp = `trans::${aliasHit.code}`;
      if (isDuplicate(fp)) return null;
      return {
        id: makeId(`trans-${aliasHit.code}`),
        action: 'switch-translation',
        translationCode: aliasHit.code,
        translationName: aliasHit.name,
        confidence: 96,
        spokenText: clean,
        reason: `Voice translation command: Switch to ${aliasHit.code} (${aliasHit.name})`,
        ambiguous: false,
        detectedAt: nowIso,
      };
    }
  }

  // 1) Intent match against normalized conversational command sentence (plus raw stripped form)
  for (const pat of STRICT_COMMAND_PATTERNS) {
    if (pat.regex.test(normalized)) {
      const fp = `${pat.action}::${normalized.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
      if (isDuplicate(fp)) return null;
      return {
        id: makeId(pat.action),
        action: pat.action,
        confidence: pat.confidence,
        spokenText: clean,
        reason: pat.reason,
        ambiguous: Boolean(pat.ambiguous || pat.confidence < 85),
        detectedAt: nowIso,
      };
    }
  }

  // 2) Short trailing command inside a compound sentence like "Okay everyone, let's go to the next verse."
  const clauses = clean
    .split(/[.!?;]+|\s+and\s+|\s+so\s+/i)
    .map((c) => normalizeCommandText(c))
    .filter((c) => c.length >= 4 && c.length <= 64);

  if (clauses.length > 1) {
    const lastClause = clauses[clauses.length - 1];
    if (!NARRATIVE_BLOCK_RE.test(lastClause)) {
      for (const pat of STRICT_COMMAND_PATTERNS) {
        if (pat.regex.test(lastClause)) {
          const fp = `clause::${pat.action}::${lastClause.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
          if (isDuplicate(fp)) return null;
          return {
            id: makeId(`c-${pat.action}`),
            action: pat.action,
            confidence: Math.min(pat.confidence, 82),
            spokenText: clean,
            reason: `${pat.reason} (detected at end of sentence — confirm?)`,
            ambiguous: true,
            detectedAt: nowIso,
          };
        }
      }
    }
  }

  // 3) Explicit "goto reference" commands ("let's read Philippians 4:13", "can we open Genesis chapter 21", "take me to John 3:16")
  const cueMatch = clean.match(GOTO_CUE_RE);
  if (cueMatch && cueMatch.index !== undefined) {
    const afterCue = clean.slice(cueMatch.index + cueMatch[0].length).replace(/[.!?,]+$/, '').trim();
    const refs = detectSpokenReferences(clean);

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
      if (distance >= 0 && distance <= 48) {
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
