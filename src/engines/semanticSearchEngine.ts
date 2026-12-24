import { BIBLICAL_CONCEPTS } from '../data/concepts';
import { getVersesForTranslation, lookupScriptureGroup } from '../services/bibleDb';
import { parseBibleReference } from '../lib/bibleData';
import type { BibleVerse, DetectionType, QueueItem, TranscriptHighlight } from '../types/app';
import { detectSpokenReferences, buildHighlights } from './referenceDetector';
import { correctBibleTranscript, type SpeechCorrection } from './bibleSpeechCorrector';

// Dual-tier Context-Aware Semantic Bible Detection Engine:
// 1) Local offline zero-latency pipeline:
//    - Explicit spoken reference detector
//    - Expanded biblical story, miracle, parable, character & prophecy concept graph
//    - Rolling sermon topic tracker (boosts related passages as the sermon develops)
//    - Fast inverted-index TF-IDF & quotation overlap over the active Bible translation
// 2) Optional protected server/Electron LLM semantic pass when operator supplies an API key.
// Every single suggested scripture is strictly fetched & verified from the local Bible DB.

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'with', 'this', 'from', 'have', 'were', 'was', 'are',
  'not', 'but', 'your', 'you', 'his', 'her', 'they', 'their', 'them', 'when', 'what',
  'which', 'into', 'also', 'there', 'then', 'about', 'would', 'could', 'should',
  'just', 'like', 'know', 'said', 'says', 'saying', 'want', 'going', 'today', 'church',
  'brother', 'sister', 'brothers', 'sisters', 'let', 'us', 'our', 'who', 'will', 'all',
  'been', 'had', 'has', 'did', 'does', 'very', 'some', 'more', 'than', 'only', 'because',
  'came', 'come', 'goes', 'went', 'made', 'make', 'thing', 'things', 'time',
  'turn', 'open', 'read', 'bible', 'bibles', 'chapter', 'verse', 'verses', 'book',
  'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen',
  'nineteen', 'twenty', 'thirty', 'forty', 'fifty', 'hundred', 'first', 'second', 'third',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !STOP_WORDS.has(t));
}

function makeItemId(ref: string, translation: string) {
  return `q-${translation}-${ref}`.toLowerCase().replace(/[^a-z0-9-]/g, '-');
}

interface InvertedIndex {
  verseCount: number;
  verses: BibleVerse[];
  idf: Map<string, number>;
  postings: Map<string, number[]>;
  tokenCounts: Uint16Array;
}

const invertedCache = new Map<string, InvertedIndex>();

async function getSemanticIndex(translationCode: string): Promise<InvertedIndex> {
  const code = translationCode.toUpperCase();
  const verses = await getVersesForTranslation(code);
  const existing = invertedCache.get(code);
  if (existing && existing.verseCount === verses.length) return existing;

  const postings = new Map<string, number[]>();
  const tokenCounts = new Uint16Array(verses.length);

  for (let i = 0; i < verses.length; i++) {
    const uniq = new Set(tokenize(verses[i].text));
    tokenCounts[i] = uniq.size;
    for (const tk of uniq) {
      let arr = postings.get(tk);
      if (!arr) {
        arr = [];
        postings.set(tk, arr);
      }
      arr.push(i);
    }
  }

  const idf = new Map<string, number>();
  for (const [tk, list] of postings.entries()) {
    idf.set(tk, Math.log((verses.length + 1) / (list.length + 1)) + 1);
  }
  const built: InvertedIndex = { verseCount: verses.length, verses, idf, postings, tokenCounts };
  invertedCache.set(code, built);
  return built;
}

// Temporary in-session sermon topic memory (decays gently as new themes emerge)
const topicScores = new Map<string, number>();

export function resetSermonContext(): void {
  topicScores.clear();
}

export function getActiveSermonTopics(): Array<{ id: string; title: string; score: number }> {
  return Array.from(topicScores.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([id, score]) => ({
      id,
      title: BIBLICAL_CONCEPTS.find((c) => c.id === id)?.title || id,
      score: Math.round(score * 10) / 10,
    }));
}

export interface AnalysisResult {
  items: QueueItem[];
  highlights: TranscriptHighlight[];
  usedExternalAi: boolean;
  activeTopics: string[];
  correctedSentence: string;
  corrections: SpeechCorrection[];
}

export async function analyzeTranscriptUtterance(params: {
  sentence: string;
  recentContext: string[];
  translationCode: string;
  enableExternalAi?: boolean;
}): Promise<AnalysisResult> {
  const { sentence, recentContext, translationCode, enableExternalAi } = params;
  const rawClean = sentence.trim();
  if (!rawClean || rawClean.length < 4) {
    return { items: [], highlights: [], usedExternalAi: false, activeTopics: [], correctedSentence: rawClean, corrections: [] };
  }
  const corr = correctBibleTranscript(rawClean);
  const cleanSentence = corr.corrected;

  const found: QueueItem[] = [];
  const seenKeys = new Set<string>();
  const nowIso = new Date().toISOString();

  const pushCandidate = (
    grp: {
      reference: string;
      book: string;
      chapter: number;
      verseStart: number;
      verseEnd: number;
      verseSpec: string;
      translation: string;
      text: string;
    },
    detectionType: DetectionType,
    confidence: number,
    reason: string
  ) => {
    const key = `${grp.translation}::${grp.reference}`.toLowerCase();
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    found.push({
      id: makeItemId(grp.reference, grp.translation),
      reference: grp.reference,
      book: grp.book,
      chapter: grp.chapter,
      verseStart: grp.verseStart,
      verseEnd: grp.verseEnd,
      verseSpec: grp.verseSpec,
      translation: grp.translation,
      text: grp.text,
      detectionType,
      confidence: Math.round(Math.min(99, Math.max(45, confidence))),
      reason,
      detectedAt: nowIso,
      sourceSentence: cleanSentence,
      locked: false,
    });
  };

  // 1) Explicit spoken Bible references
  const spokenRefs = detectSpokenReferences(cleanSentence);
  const highlights = buildHighlights(cleanSentence, spokenRefs);

  for (const ref of spokenRefs) {
    const grp = await lookupScriptureGroup(translationCode, ref.book, ref.chapter, ref.verseStart, ref.verseEnd);
    if (grp) {
      pushCandidate(grp, 'exact_reference', ref.confidence, ref.reason);
    }
  }

  // 2) Rolling context-aware biblical concept/story/miracle/parable graph
  // Decay existing topic weights gently so sermon topic stays fluid
  for (const [tid, sc] of topicScores.entries()) {
    const next = sc * 0.82;
    if (next < 0.8) topicScores.delete(tid);
    else topicScores.set(tid, next);
  }

  const contextWindow = recentContext.slice(-6).join(' ');
  const combinedText = `${contextWindow} ${cleanSentence}`.toLowerCase();
  const sentenceLower = cleanSentence.toLowerCase();
  const sentenceTokens = tokenize(cleanSentence);
  const combinedTokens = new Set(tokenize(combinedText));

  const conceptHits: Array<{ concept: (typeof BIBLICAL_CONCEPTS)[number]; score: number; matchedReasons: string[] }> = [];
  for (const concept of BIBLICAL_CONCEPTS) {
    let score = 0;
    let directPhraseHits = 0;
    let directKwHits = 0;
    const matchedReasons: string[] = [];

    for (const phrase of concept.phrases) {
      if (sentenceLower.includes(phrase)) {
        score += 6.2;
        directPhraseHits++;
        matchedReasons.push(`"${phrase}"`);
      } else if (combinedText.includes(phrase)) {
        score += 2.2;
        matchedReasons.push(`context: "${phrase}"`);
      }
    }
    for (const kw of concept.keywords) {
      if (sentenceTokens.includes(kw)) {
        score += 1.9;
        directKwHits++;
      } else if (combinedTokens.has(kw)) {
        score += 0.6;
      }
    }

    // Never fire solely from stale context when the current sentence has zero relevant signal
    if (directPhraseHits === 0 && directKwHits === 0) continue;
    if (directPhraseHits === 0 && directKwHits < 2) continue;

    // Add gentle boost if this concept is already part of the developing sermon topic
    const runningTopicBoost = topicScores.get(concept.id) || 0;
    const totalScore = score + Math.min(2.5, runningTopicBoost * 0.25);

    // Require strong phrase OR multi-keyword alignment — never weak single-word noise!
    const passesThreshold =
      directPhraseHits >= 1 ||
      (concept.type === 'bible_story' && directKwHits >= 2 && score >= 3.8) ||
      (directKwHits >= 3 && score >= 4.0);

    if (passesThreshold) {
      topicScores.set(concept.id, (topicScores.get(concept.id) || 0) + Math.min(5, score * 0.55));
      conceptHits.push({ concept, score: totalScore, matchedReasons });
    }
  }

  conceptHits.sort((a, b) => b.score - a.score);
  const activeTopics = getActiveSermonTopics().map((t) => t.title);

  for (const hit of conceptHits.slice(0, 2)) {
    const conf = Math.min(96, 66 + hit.score * 4.2);
    const reason =
      hit.matchedReasons.length > 0
        ? `${hit.concept.title} (${hit.matchedReasons.slice(0, 2).join(', ')})`
        : `${hit.concept.title} — contextual match`;
    for (const p of hit.concept.passages.slice(0, 4)) {
      const grp = await lookupScriptureGroup(translationCode, p.book, p.chapter, p.verseStart, p.verseEnd);
      if (grp) {
        pushCandidate(grp, hit.concept.type, conf, `${reason} — ${p.note}`);
      }
    }
  }

  // 3) Full-Bible inverted-index quotation, semantic TF-IDF & multi-verse chapter cluster search
  // Searches ALL 31,102 verses across ALL 1,189 chapters of the active Bible database (never just a small list!)
  const { verses, idf, postings, tokenCounts } = await getSemanticIndex(translationCode);
  const stemLite = (tk: string): string => {
    if (tk.length <= 4) return tk;
    return tk.replace(/(?:ings|ing|ers|ies|ied|ed|es|s)$/i, (m) => (m === 'ies' || m === 'ied' ? 'y' : ''));
  };
  const contextWindowTokens = tokenize(
    [...recentContext.slice(-2), cleanSentence].join(' ')
  );
  const queryBaseTokens = sentenceTokens.length >= 4 ? sentenceTokens : contextWindowTokens;
  if (queryBaseTokens.length >= 3) {
    const expanded = new Set<string>();
    for (const tk of queryBaseTokens) {
      expanded.add(tk);
      const st = stemLite(tk);
      if (st.length >= 3) expanded.add(st);
    }
    const uniqQuery = Array.from(expanded);
    let qWeightSum = 0;
    const hitAccum = new Map<number, { hits: number; weight: number }>();
    const chapterScore = new Map<string, { score: number; idxs: number[] }>();

    for (const tk of uniqQuery) {
      const list = postings.get(tk);
      if (!list || list.length > 2600) continue;
      const w = idf.get(tk) || 1;
      qWeightSum += w * w;
      for (let j = 0; j < list.length; j++) {
        const idx = list[j];
        const prev = hitAccum.get(idx);
        if (prev) {
          prev.hits++;
          prev.weight += w * w;
        } else {
          hitAccum.set(idx, { hits: 1, weight: w * w });
        }
      }
    }

    const scoredVerses: Array<{ verse: BibleVerse; quoteScore: number; cosine: number }> = [];
    if (qWeightSum > 0) {
      for (const [idx, acc] of hitAccum.entries()) {
        if (acc.hits >= 2) {
          const v = verses[idx];
          const chKey = `${v.book}::${v.chapter}`;
          const prevCh = chapterScore.get(chKey);
          if (prevCh) {
            prevCh.score += acc.weight;
            prevCh.idxs.push(idx);
          } else {
            chapterScore.set(chKey, { score: acc.weight, idxs: [idx] });
          }
        }
        if (acc.hits < 3) continue; // strict anti-noise threshold
        const vtCount = tokenCounts[idx] || 4;
        const quoteScore = sentenceTokens.length >= 4 ? acc.hits / Math.max(4, Math.min(sentenceTokens.length, vtCount)) : 0;
        const cosine = acc.weight / Math.sqrt(qWeightSum * Math.max(1, vtCount * 8));
        if (quoteScore >= 0.58 || (acc.hits >= 3 && cosine >= 0.48)) {
          scoredVerses.push({ verse: verses[idx], quoteScore, cosine });
        }
      }
    }
    scoredVerses.sort((a, b) => b.quoteScore * 1.4 + b.cosine - (a.quoteScore * 1.4 + a.cosine));

    for (const sv of scoredVerses.slice(0, 3)) {
      const isQuote = sv.quoteScore >= 0.62;
      const grp = await lookupScriptureGroup(translationCode, sv.verse.book, sv.verse.chapter, sv.verse.verse);
      if (!grp) continue;
      const conf = isQuote ? 88 + sv.quoteScore * 10 : 62 + sv.cosine * 40;
      pushCandidate(
        grp,
        isQuote ? 'exact_quotation' : 'semantic_match',
        conf,
        isQuote
          ? `High wording match (${Math.round(sv.quoteScore * 100)}% token overlap with ${translationCode.toUpperCase()} DB)`
          : `Bible DB context match in ${translationCode.toUpperCase()} (${Math.round(Math.min(98, sv.cosine * 135))}% relevance)`
      );
    }

    // Chapter-cluster narrative fallback across ALL 1,189 chapters when concept graph didn't match
    if (conceptHits.length === 0 && scoredVerses.length === 0 && chapterScore.size > 0) {
      const topChapters = Array.from(chapterScore.entries())
        .filter(([, c]) => c.idxs.length >= 2)
        .sort((a, b) => b[1].score - a[1].score)
        .slice(0, 2);
      for (const [, chData] of topChapters) {
        const sortedIdxs = [...chData.idxs].sort(
          (ia, ib) => (hitAccum.get(ib)?.weight || 0) - (hitAccum.get(ia)?.weight || 0)
        );
        const lead = sortedIdxs[0] !== undefined ? verses[sortedIdxs[0]] : undefined;
        if (!lead) continue;
        const grp = await lookupScriptureGroup(translationCode, lead.book, lead.chapter, lead.verse);
        if (grp) {
          pushCandidate(
            grp,
            'semantic_match',
            Math.min(82, 58 + chData.idxs.length * 6),
            `Contextual cluster in ${lead.book} ${lead.chapter} (${chData.idxs.length} matching verses in ${translationCode.toUpperCase()} DB)`
          );
        }
      }
    }
  }

  // 4) Optional external LLM semantic pass (strictly validated against local Bible DB!)
  let usedExternalAi = false;
  if (enableExternalAi && cleanSentence.length >= 18) {
    try {
      const books = Array.from(new Set(verses.map((v) => v.book)));
      let aiSuggestions: Array<{ reference: string; confidence: number; type: DetectionType; reason: string }> = [];

      if (window.churchflowDesktop) {
        const res = await window.churchflowDesktop.analyzeSemantic({
          sentence: cleanSentence,
          context: recentContext.slice(-6),
          availableBooks: books,
        });
        aiSuggestions = res.suggestions || [];
        usedExternalAi = aiSuggestions.length > 0;
      } else {
        const resp = await fetch('/api/ai/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sentence: cleanSentence,
            context: recentContext.slice(-6),
            availableBooks: books,
          }),
        });
        if (resp.ok) {
          const data = await resp.json();
          aiSuggestions = data.suggestions || [];
          usedExternalAi = Boolean(data.usedAi);
        }
      }

      for (const s of aiSuggestions) {
        const parsed = parseBibleReference(s.reference);
        if (!parsed) continue;
        const range = parsed.verseSpec.split('-').map((n) => parseInt(n.trim(), 10));
        const grp = await lookupScriptureGroup(
          translationCode,
          parsed.book,
          parsed.chapter,
          range[0] || 1,
          range[1] || range[0] || 1
        );
        if (grp) {
          pushCandidate(grp, s.type || 'semantic_match', s.confidence || 76, `AI context: ${s.reason}`);
        }
      }
    } catch {
      // Gracefully keep offline local detections running
    }
  }

  const rank: Record<DetectionType, number> = {
    exact_reference: 0,
    exact_quotation: 1,
    bible_story: 2,
    semantic_match: 3,
    related_teaching: 4,
  };
  found.sort((a, b) => rank[a.detectionType] - rank[b.detectionType] || b.confidence - a.confidence);

  return {
    items: found.slice(0, 6),
    highlights,
    usedExternalAi,
    activeTopics,
    correctedSentence: cleanSentence,
    corrections: corr.changes,
  };
}
