import React, { useRef, useState } from 'react';
import { Sparkles, Send, Star, ExternalLink, Search, Layers, BookOpen } from 'lucide-react';
import { correctBibleTranscript } from '../engines/bibleSpeechCorrector';
import { detectVoiceNavCommand } from '../engines/voiceCommandEngine';
import { analyzeTranscriptUtterance } from '../engines/semanticSearchEngine';
import { lookupScriptureGroup, searchBibleVerses } from '../services/bibleDb';
import { makeFavoriteId } from '../services/favoritesStore';
import type { FavoriteScripture, ScriptureGroup, VoiceNavCommand } from '../types/app';

// Compact ChurchFlow AI Assistant placed directly below Search for Scripture in the left sidebar.
// Powered strictly by the REAL installed Bible database + Bible-aware speech correction +
// local semantic concept graph + natural-language command parser. Never returns canned fake answers.

interface AssistantCard {
  reference: string;
  book: string;
  chapter: number;
  verseStart: number;
  verseEnd: number;
  translation: string;
  text: string;
  reason: string;
}

interface ChatMsg {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  cards?: AssistantCard[];
  navLabel?: string;
}

interface BibleAssistantChatProps {
  translation: string;
  favorites: FavoriteScripture[];
  onOpenGroup: (grp: ScriptureGroup) => void;
  onDisplayGroup: (grp: ScriptureGroup) => void;
  onToggleFavorite: (grp: {
    reference: string;
    book: string;
    chapter: number;
    verseStart: number;
    verseEnd: number;
    translation: string;
    text: string;
  }) => void;
  onExecuteNav: (cmd: VoiceNavCommand) => Promise<void>;
  onNotify: (msg: string, kind?: 'success' | 'error' | 'info') => void;
}

export const BibleAssistantChat: React.FC<BibleAssistantChatProps> = ({
  translation,
  favorites,
  onOpenGroup,
  onDisplayGroup,
  onToggleFavorite,
  onExecuteNav,
  onNotify,
}) => {
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const favIds = new Set(favorites.map((f) => f.id));

  const appendMsg = (msg: ChatMsg) => {
    setMessages((prev) => [...prev.slice(-14), msg]);
    window.setTimeout(() => {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    }, 30);
  };

  const runQuery = async (raw: string) => {
    const clean = raw.trim();
    if (!clean || busy) return;
    setBusy(true);
    appendMsg({ id: `u-${Date.now()}`, role: 'user', text: clean });
    setInput('');

    try {
      // 1) Correct Bible book names / speech-style typos (e.g. "Sams 23", "Second Kings 5 14")
      const corr = correctBibleTranscript(clean);
      const q = corr.corrected;

      // 2) Check direct navigation command ("show the next verse", "previous chapter", "turn off screen", etc.)
      const navCmd = detectVoiceNavCommand(q);
      if (navCmd && navCmd.action !== 'goto-reference') {
        await onExecuteNav(navCmd);
        appendMsg({
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: `Executed: ${navCmd.reason}`,
          navLabel: navCmd.action,
        });
        return;
      }

      // 3) Run real local Bible analysis (exact refs + stories/events + concepts + TF-IDF)
      const analysis = await analyzeTranscriptUtterance({
        sentence: q,
        recentContext: [],
        translationCode: translation,
        enableExternalAi: false,
      });

      const cards: AssistantCard[] = analysis.items.slice(0, 4).map((i) => ({
        reference: i.reference,
        book: i.book,
        chapter: i.chapter,
        verseStart: i.verseStart,
        verseEnd: i.verseEnd,
        translation: i.translation,
        text: i.text,
        reason: i.reason,
      }));

      // 4) Fallback keyword search across active installed Bible DB when semantic analysis finds nothing
      if (cards.length === 0) {
        const cleanedKw = q
          .replace(/\b(?:find|open|show|me|the|verse|about|bible|reference|talks|story|of|what|is|where|please|go|to)\b/gi, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        const hits = await searchBibleVerses(translation, cleanedKw || q, undefined, 4);
        for (const h of hits) {
          cards.push({
            reference: `${h.book} ${h.chapter}:${h.verse}`,
            book: h.book,
            chapter: h.chapter,
            verseStart: h.verse,
            verseEnd: h.verse,
            translation: h.translation,
            text: h.text,
            reason: `Matched in ${h.translation}`,
          });
        }
      }

      if (cards.length === 0) {
        appendMsg({
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: `No verified passage in ${translation} matched "${q}". Try a reference (e.g. "2 Kings 5:14") or a story/phrase.`,
        });
        return;
      }

      const corrNote =
        corr.changes.length > 0 ? ` (corrected to "${corr.corrected}")` : '';
      appendMsg({
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: `Found ${cards.length} verified ${translation} match${cards.length === 1 ? '' : 'es'}${corrNote}:`,
        cards,
      });
    } catch (err) {
      appendMsg({
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: err instanceof Error ? err.message : 'Lookup failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const resolveCardGroup = async (c: AssistantCard): Promise<ScriptureGroup | null> => {
    const grp = await lookupScriptureGroup(c.translation, c.book, c.chapter, c.verseStart, c.verseEnd);
    if (!grp) onNotify(`Could not load ${c.reference} in ${c.translation}.`, 'error');
    return grp;
  };

  return (
    <section
      aria-label="ChurchFlow AI Assistant"
      className="shrink-0 flex flex-col rounded-xl border border-charcoal-750 bg-charcoal-850 overflow-hidden"
    >
      <div className="flex items-center justify-between border-b border-charcoal-750 px-3 py-2">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-200">
          <Sparkles className="h-3.5 w-3.5 text-purple-400" />
          ChurchFlow AI Assistant
        </span>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => setMessages([])}
            className="text-[10px] text-slate-500 hover:text-slate-200"
          >
            Clear
          </button>
        )}
      </div>

      {/* Scrollable compact response feed */}
      <div ref={scrollRef} className="max-h-56 overflow-y-auto p-2.5 space-y-2">
        {messages.length === 0 ? (
          <div className="space-y-1.5">
            <p className="text-[10.5px] leading-snug text-slate-400">
              Offline Bible backup assistant. Ask for references, stories, themes, or commands:
            </p>
            <div className="flex flex-wrap gap-1">
              {['Find Psalm 23', '2 Kings 5:14', 'David and Goliath', 'Red Sea'].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => runQuery(chip)}
                  className="rounded border border-charcoal-650 bg-charcoal-900 px-1.5 py-0.5 text-[10px] text-indigo-300 hover:border-indigo-400 hover:text-white"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`rounded-lg px-2.5 py-1.5 text-[11px] leading-snug ${
                m.role === 'user'
                  ? 'ml-4 bg-indigo-600/25 border border-indigo-500/35 text-indigo-100'
                  : 'bg-charcoal-900 border border-charcoal-750 text-slate-200 space-y-1.5'
              }`}
            >
              <div>{m.text}</div>
              {m.cards && m.cards.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {m.cards.map((c) => {
                    const isFav = favIds.has(makeFavoriteId(c.translation, c.reference));
                    return (
                      <div
                        key={`${m.id}-${c.reference}`}
                        className="rounded-md border border-charcoal-700 bg-charcoal-950 p-2 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-semibold text-amber-200 text-[11px]">
                            {c.reference}{' '}
                            <span className="font-mono text-[9.5px] text-indigo-300">{c.translation}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => onToggleFavorite(c)}
                            aria-label={isFav ? `Remove ${c.reference} from favourites` : `Add ${c.reference} to favourites`}
                            className={isFav ? 'text-amber-300' : 'text-slate-500 hover:text-amber-300'}
                          >
                            <Star className={`h-3 w-3 ${isFav ? 'fill-amber-300' : ''}`} />
                          </button>
                        </div>
                        <p className="line-clamp-2 font-serif text-[11px] text-slate-300">{c.text}</p>
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          <button
                            type="button"
                            onClick={async () => {
                              const grp = await resolveCardGroup(c);
                              if (grp) onOpenGroup(grp);
                            }}
                            className="inline-flex items-center gap-0.5 rounded border border-charcoal-600 bg-charcoal-850 px-1.5 py-0.5 text-[9.5px] text-slate-200 hover:text-white"
                          >
                            <BookOpen className="h-2.5 w-2.5" />
                            Open
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const grp = await resolveCardGroup(c);
                              if (grp) onDisplayGroup(grp);
                            }}
                            className="inline-flex items-center gap-0.5 rounded bg-indigo-600 px-1.5 py-0.5 text-[9.5px] font-semibold text-white hover:bg-indigo-500"
                          >
                            <ExternalLink className="h-2.5 w-2.5" />
                            Display
                          </button>
                          <button
                            type="button"
                            onClick={() => runQuery(`related to ${c.book} ${c.chapter}`)}
                            className="inline-flex items-center gap-0.5 rounded border border-charcoal-600 bg-charcoal-850 px-1.5 py-0.5 text-[9.5px] text-slate-300 hover:text-white"
                          >
                            <Layers className="h-2.5 w-2.5" />
                            Related
                          </button>
                          <button
                            type="button"
                            onClick={() => runQuery(c.reference)}
                            className="inline-flex items-center gap-0.5 rounded border border-charcoal-600 bg-charcoal-850 px-1.5 py-0.5 text-[9.5px] text-slate-300 hover:text-white"
                          >
                            <Search className="h-2.5 w-2.5" />
                            Search
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Chat input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runQuery(input);
        }}
        className="flex gap-1.5 border-t border-charcoal-750 p-2"
      >
        <input
          type="text"
          aria-label="ChurchFlow AI Assistant input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask: Find Psalm 23, next verse…"
          className="flex-1 rounded-lg border border-charcoal-600 bg-charcoal-950 px-2.5 py-1.5 text-[11px] text-white placeholder:text-slate-500 focus:border-purple-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          aria-label="Send to ChurchFlow AI Assistant"
          className="inline-flex items-center justify-center rounded-lg bg-purple-600 px-2.5 py-1.5 text-white hover:bg-purple-500 disabled:opacity-40"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </section>
  );
};
