import { BIBLE_BOOKS } from '../lib/bibleData';

// Bible-Aware Speech-to-Text Correction Layer.
// Runs AFTER raw STT and BEFORE reference detection / voice command parsing.
// Corrects common pronunciation & transcription mistakes across all 66 books
// (e.g. "Sams 23" -> "Psalms 23", "Two Kings 5 14" -> "2 Kings 5 14",
// "Second Chronicles chapter one verse one" -> "2 Chronicles chapter one verse one",
// "Philipians 4 13" -> "Philippians 4 13") using context gating so unrelated
// sermon words (like "Sam went home") are NEVER altered.

export interface SpeechCorrection {
  from: string;
  to: string;
  reason: string;
}

export interface CorrectedTranscriptResult {
  original: string;
  corrected: string;
  changes: SpeechCorrection[];
}

// Explicit homophone / STT-error rules paired with required Bible context check
const CONTEXTUAL_PHRASE_CORRECTIONS: Array<{
  pattern: RegExp;
  replace: string;
  reason: string;
  requiresRefContext?: boolean;
}> = [
  // Psalms misheard as "Sams", "Sarms", "Salms", "Psalm's", "Some" (strictly before chapter/number!)
  {
    pattern: /\b(?:sams|sarms|salms|psalm'?s|salm|zalm|zalms|psalmes|saums|p\s*salms?)\b/gi,
    replace: 'Psalms',
    reason: 'Corrected homophone/STT error for Psalms',
    requiresRefContext: true,
  },
  // "Some 23" / "Sam 23" / "Sam chapter 91" / "Song 23" -> Psalms ONLY when immediately followed by chapter/number!
  {
    pattern: /\b(?:some|sam|sams|song)\b(?=\s+(?:chapter\s+)?(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred))/gi,
    replace: 'Psalms',
    reason: 'Context-gated correction before psalm number',
  },
  // Spoken ordinals & misheard numbered books (all 1/2/3 books)
  { pattern: /\b(?:second|2nd|two|too|to|ii)\s+kings?\b/gi, replace: '2 Kings', reason: 'Normalized ordinal book name (2 Kings)' },
  { pattern: /\b(?:first|1st|one|won|i)\s+kings?\b/gi, replace: '1 Kings', reason: 'Normalized ordinal book name (1 Kings)' },
  { pattern: /\b(?:second|2nd|two|too|to|ii)\s+(?:chronicles?|cronicles?|chronicals?|chronical)\b/gi, replace: '2 Chronicles', reason: 'Normalized ordinal/spelling for 2 Chronicles' },
  { pattern: /\b(?:first|1st|one|won|fast|i)\s+(?:chronicles?|cronicles?|chronicals?|chronical)\b/gi, replace: '1 Chronicles', reason: 'Normalized ordinal/spelling for 1 Chronicles' },
  { pattern: /\b(?:second|2nd|two|too|ii)\s+(?:samuel|samyuel|samuels|samual)\b/gi, replace: '2 Samuel', reason: 'Normalized ordinal/spelling for 2 Samuel' },
  { pattern: /\b(?:first|1st|one|won|i)\s+(?:samuel|samyuel|samuels|samual)\b/gi, replace: '1 Samuel', reason: 'Normalized ordinal/spelling for 1 Samuel' },
  { pattern: /\b(?:second|2nd|two|too|ii)\s+(?:corinthians?|corinthian|corintians?|corenthians?|corinthiens?)\b/gi, replace: '2 Corinthians', reason: 'Normalized 2 Corinthians' },
  { pattern: /\b(?:first|1st|one|won|i)\s+(?:corinthians?|corinthian|corintians?|corenthians?|corinthiens?)\b/gi, replace: '1 Corinthians', reason: 'Normalized 1 Corinthians' },
  { pattern: /\b(?:second|2nd|two|too|ii)\s+(?:thessalonians?|thesolonians?|thessalonian|thesselonians?|thessalonien)\b/gi, replace: '2 Thessalonians', reason: 'Normalized 2 Thessalonians' },
  { pattern: /\b(?:first|1st|one|won|i)\s+(?:thessalonians?|thesolonians?|thessalonian|thesselonians?|thessalonien)\b/gi, replace: '1 Thessalonians', reason: 'Normalized 1 Thessalonians' },
  { pattern: /\b(?:second|2nd|two|too|ii)\s+(?:timothy|timoty|timothi)\b/gi, replace: '2 Timothy', reason: 'Normalized 2 Timothy' },
  { pattern: /\b(?:first|1st|one|won|i)\s+(?:timothy|timoty|timothi)\b/gi, replace: '1 Timothy', reason: 'Normalized 1 Timothy' },
  { pattern: /\b(?:second|2nd|two|too|ii)\s+peters?\b/gi, replace: '2 Peter', reason: 'Normalized 2 Peter' },
  { pattern: /\b(?:first|1st|one|won|i)\s+peters?\b/gi, replace: '1 Peter', reason: 'Normalized 1 Peter' },
  { pattern: /\b(?:third|3rd|three|iii)\s+john\b/gi, replace: '3 John', reason: 'Normalized 3 John' },
  { pattern: /\b(?:second|2nd|two|too|ii)\s+john\b/gi, replace: '2 John', reason: 'Normalized 2 John' },
  { pattern: /\b(?:first|1st|one|won|i)\s+john\b/gi, replace: '1 John', reason: 'Normalized 1 John' },

  // Single-word misspellings / STT variants across Old & New Testaments
  { pattern: /\b(?:genisis|jenesis|geneses)\b/gi, replace: 'Genesis', reason: 'Spelling/STT variant for Genesis' },
  { pattern: /\b(?:exodous|exodis|exodos)\b/gi, replace: 'Exodus', reason: 'Spelling/STT variant for Exodus' },
  { pattern: /\b(?:leviticous|leviticas|levitikus|leviticus)\b/gi, replace: 'Leviticus', reason: 'Spelling/STT variant for Leviticus' },
  { pattern: /\b(?:deuteronamy|duteronomy|deutoronomy|deutronomy)\b/gi, replace: 'Deuteronomy', reason: 'Spelling/STT variant for Deuteronomy' },
  { pattern: /\b(?:joshua'?s)\b/gi, replace: 'Joshua', reason: 'Normalized possessive for Joshua', requiresRefContext: true },
  { pattern: /\b(?:nehemia|neamiah|nehemya)\b/gi, replace: 'Nehemiah', reason: 'STT variant for Nehemiah' },
  { pattern: /\b(?:ecclesiaste|eclesiastes|ecclesiastics|ecclesiates)\b/gi, replace: 'Ecclesiastes', reason: 'STT variant for Ecclesiastes' },
  { pattern: /\b(?:song\s+of\s+songs|songs\s+of\s+solomon)\b/gi, replace: 'Song of Solomon', reason: 'Alias normalized to Song of Solomon' },
  { pattern: /\b(?:isiah|isaia|izayah|eziah)\b/gi, replace: 'Isaiah', reason: 'STT variant for Isaiah' },
  { pattern: /\b(?:jeremia|jeremya|jerimiah)\b/gi, replace: 'Jeremiah', reason: 'STT variant for Jeremiah' },
  { pattern: /\b(?:lamentation)\b/gi, replace: 'Lamentations', reason: 'Normalized Lamentations', requiresRefContext: true },
  { pattern: /\b(?:ezekial|ezikel|ezikiel)\b/gi, replace: 'Ezekiel', reason: 'STT variant for Ezekiel' },
  { pattern: /\b(?:hoseah|hozea|hozeea)\b/gi, replace: 'Hosea', reason: 'STT variant for Hosea' },
  { pattern: /\b(?:obadia|obadya)\b/gi, replace: 'Obadiah', reason: 'STT variant for Obadiah' },
  { pattern: /\b(?:habakuk|habakkuck|habacuc|habbakuk)\b/gi, replace: 'Habakkuk', reason: 'STT variant for Habakkuk' },
  { pattern: /\b(?:zephania|zefaniah|sephaniah)\b/gi, replace: 'Zephaniah', reason: 'STT variant for Zephaniah' },
  { pattern: /\b(?:hagai|hagay|haggi)\b/gi, replace: 'Haggai', reason: 'STT variant for Haggai' },
  { pattern: /\b(?:zecharia|zachariah|zekariah)\b/gi, replace: 'Zechariah', reason: 'STT variant for Zechariah' },
  { pattern: /\b(?:malachy|malachi'?s|maliki)\b/gi, replace: 'Malachi', reason: 'STT variant for Malachi' },
  { pattern: /\b(?:mathew|matthue)\b/gi, replace: 'Matthew', reason: 'STT variant for Matthew' },
  { pattern: /\b(?:galation|galations|galacians)\b/gi, replace: 'Galatians', reason: 'STT variant for Galatians' },
  { pattern: /\b(?:ephesion|ephesions|efesians|ephisian)\b/gi, replace: 'Ephesians', reason: 'STT variant for Ephesians' },
  { pattern: /\b(?:philipians|phillipians|philipian|filipians|phillipian)\b/gi, replace: 'Philippians', reason: 'STT variant for Philippians' },
  { pattern: /(?<![12]\s)\b(?:thessalonian|thesolonian|thesselonian)\b/gi, replace: '1 Thessalonians', reason: 'Singular STT variant for 1 Thessalonians', requiresRefContext: true },
  { pattern: /(?<![12]\s)\b(?:corinthian|corintian|corenthian)\b/gi, replace: '1 Corinthians', reason: 'Singular STT variant for 1 Corinthians', requiresRefContext: true },
  { pattern: /\b(?:colosians|colossian|colosian|colossens)\b/gi, replace: 'Colossians', reason: 'STT variant for Colossians' },
  { pattern: /\b(?:filemon|philemans|philemin)\b/gi, replace: 'Philemon', reason: 'STT variant for Philemon' },
  { pattern: /\b(?:hebrew)\b/gi, replace: 'Hebrews', reason: 'Normalized Hebrews', requiresRefContext: true },
  { pattern: /\b(?:revelations)\b/gi, replace: 'Revelation', reason: 'Normalized plural Revelations -> Revelation' },
];

// Simple phonetic skeleton for fuzzy fallback when a token precedes "chapter <num>" or "<num>"
function phoneticKey(word: string): string {
  return word
    .toLowerCase()
    .replace(/[^a-z]/g, '')
    .replace(/ph/g, 'f')
    .replace(/ck/g, 'k')
    .replace(/qu/g, 'k')
    .replace(/ps/g, 's')
    .replace(/[aeiouyw]/g, '')
    .replace(/(.)\1+/g, '$1');
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  const dp = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
  }
  return dp[m][n];
}

const SINGLE_WORD_BOOKS = BIBLE_BOOKS.filter((b) => !b.name.includes(' ')).map((b) => ({
  name: b.name,
  lower: b.name.toLowerCase(),
  skel: phoneticKey(b.name),
}));

const REF_CUE_CONTEXT_RE =
  /\b(?:chapter|verse|verses|psalm|psalms|bible|scripture|turn|open|read|book\s+of|go\s+to|take\s+me\s+to|\d+)\b/i;

export function correctBibleTranscript(rawTranscript: string): CorrectedTranscriptResult {
  const original = rawTranscript;
  let corrected = rawTranscript;
  const changes: SpeechCorrection[] = [];

  if (!original || !original.trim()) {
    return { original, corrected, changes };
  }

  const hasRefContext = REF_CUE_CONTEXT_RE.test(original);

  // 1) Normalize natural spoken pauses inside references (e.g. "Second Chronicles, chapter 1... verse 1")
  corrected = corrected.replace(/([a-zA-Z0-9])\s*[,;.]+\s*(?=(?:chapter|verse|verses|\d)\b)/gi, '$1 ');

  // 2) Apply deterministic contextual dictionary rules
  for (const rule of CONTEXTUAL_PHRASE_CORRECTIONS) {
    if (rule.requiresRefContext && !hasRefContext) continue;
    // Also guard "to kings" / "too kings" unless followed by chapter/number or preceded by a Bible cue
    if (rule.replace.startsWith('1 ') || rule.replace.startsWith('2 ') || rule.replace.startsWith('3 ')) {
      corrected = corrected.replace(rule.pattern, (match) => {
        if (/^(?:to|too)\s+/i.test(match) && !hasRefContext) return match;
        if (match !== rule.replace) {
          changes.push({ from: match, to: rule.replace, reason: rule.reason });
        }
        return rule.replace;
      });
      continue;
    }
    corrected = corrected.replace(rule.pattern, (match) => {
      if (match.toLowerCase() === rule.replace.toLowerCase()) return rule.replace;
      changes.push({ from: match, to: rule.replace, reason: rule.reason });
      return rule.replace;
    });
  }

  // 3) Phonetic + Levenshtein safety net strictly for words directly before "chapter <N>" or "<N>:<N>"
  if (hasRefContext) {
    corrected = corrected.replace(
      /\b([A-Za-z]{4,14})\b(?=\s+(?:chapter\s+(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|\w+)|\d+\s*[:\s]\s*\d+))/gi,
      (word) => {
        const lower = word.toLowerCase();
        // Skip common English words and already-exact book names
        if (
          ['read', 'open', 'turn', 'book', 'from', 'into', 'with', 'that', 'this', 'look', 'show', 'find', 'verse', 'next', 'last', 'back', 'chapter', 'first', 'second', 'third'].includes(lower)
        ) {
          return word;
        }
        if (SINGLE_WORD_BOOKS.some((b) => b.lower === lower)) return word;
        const wSkel = phoneticKey(lower);
        let best: { name: string; dist: number; skelMatch: boolean } | null = null;
        for (const b of SINGLE_WORD_BOOKS) {
          const dist = levenshtein(lower, b.lower);
          const skelMatch = wSkel.length >= 2 && wSkel === b.skel;
          const maxDist = b.lower.length >= 8 ? 2 : 1;
          if (skelMatch || dist <= maxDist) {
            if (!best || dist < best.dist) best = { name: b.name, dist, skelMatch };
          }
        }
        if (best) {
          changes.push({
            from: word,
            to: best.name,
            reason: `Phonetic match before chapter/verse ("${word}" → "${best.name}")`,
          });
          return best.name;
        }
        return word;
      }
    );
  }

  return { original, corrected: corrected.replace(/\s+/g, ' ').trim(), changes };
}
