// Extensible Bible Translation Alias Dictionary for voice-controlled switching.
// Maps abbreviations, full spoken names, and common STT mishearings to canonical translation codes.
// Always validated against actually installed translations in BibleDb before switching.

export interface TranslationAliasEntry {
  code: string;
  name: string;
  aliases: string[];
}

const CUSTOM_ALIASES_KEY = 'churchflow_translation_aliases_v1';

export const BUILTIN_TRANSLATION_ALIASES: TranslationAliasEntry[] = [
  {
    code: 'KJV',
    name: 'King James Version',
    aliases: ['kjv', 'k j v', 'k.j.v', 'king james', 'king james version', 'king james bible', 'authorized version', 'old king james', 'kj', 'k j v bible'],
  },
  {
    code: 'ASV',
    name: 'American Standard Version',
    aliases: ['asv', 'a s v', 'a.s.v', 'american standard', 'american standard version', 'american standard bible'],
  },
  {
    code: 'WEB',
    name: 'World English Bible',
    aliases: ['world english', 'world english bible', 'world english version', 'w e b', 'w.e.b', 'web version', 'web translation', 'web bible'],
  },
  {
    code: 'NIV',
    name: 'New International Version',
    aliases: ['niv', 'n i v', 'n.i.v', 'new international', 'new international version', 'new international bible', 'n iv', 'any v', 'en eye vee'],
  },
  {
    code: 'NKJV',
    name: 'New King James Version',
    aliases: ['nkjv', 'n k j v', 'n.k.j.v', 'new king james', 'new king james version', 'new king james bible', 'new kjv', 'n kjv'],
  },
  {
    code: 'ESV',
    name: 'English Standard Version',
    aliases: ['esv', 'e s v', 'e.s.v', 'english standard', 'english standard version', 'english standard bible', 'e sv', 'es v'],
  },
  {
    code: 'AMP',
    name: 'Amplified Bible',
    aliases: ['amp', 'a m p', 'amplified', 'amplified bible', 'amplified version', 'amplified translation', 'amplify version', 'amplify bible'],
  },
  {
    code: 'NLT',
    name: 'New Living Translation',
    aliases: ['nlt', 'n l t', 'n.l.t', 'new living', 'new living translation', 'new living version', 'new living bible'],
  },
  {
    code: 'NASB',
    name: 'New American Standard Bible',
    aliases: ['nasb', 'n a s b', 'n.a.s.b', 'new american standard', 'new american standard bible', 'new american standard version'],
  },
  {
    code: 'CSB',
    name: 'Christian Standard Bible',
    aliases: ['csb', 'c s b', 'christian standard', 'christian standard bible', 'christian standard version'],
  },
  {
    code: 'MSG',
    name: 'The Message',
    aliases: ['msg', 'message bible', 'message translation', 'message version', 'the message'],
  },
  {
    code: 'RSV',
    name: 'Revised Standard Version',
    aliases: ['rsv', 'r s v', 'revised standard', 'revised standard version'],
  },
  {
    code: 'NRSV',
    name: 'New Revised Standard Version',
    aliases: ['nrsv', 'n r s v', 'new revised standard', 'new revised standard version'],
  },
];

export function loadCustomTranslationAliases(): Record<string, string[]> {
  try {
    const raw = localStorage.getItem(CUSTOM_ALIASES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function addCustomTranslationAlias(code: string, alias: string): void {
  const c = code.trim().toUpperCase();
  const a = alias.trim().toLowerCase();
  if (!c || !a) return;
  try {
    const current = loadCustomTranslationAliases();
    const list = new Set(current[c] || []);
    list.add(a);
    current[c] = Array.from(list);
    localStorage.setItem(CUSTOM_ALIASES_KEY, JSON.stringify(current));
  } catch {
    // ignore storage errors
  }
}

export function getAllTranslationAliases(): TranslationAliasEntry[] {
  const custom = loadCustomTranslationAliases();
  const byCode = new Map<string, TranslationAliasEntry>();
  for (const e of BUILTIN_TRANSLATION_ALIASES) {
    byCode.set(e.code, { ...e, aliases: [...e.aliases] });
  }
  for (const [code, extras] of Object.entries(custom)) {
    const existing = byCode.get(code.toUpperCase());
    if (existing) {
      existing.aliases = Array.from(new Set([...existing.aliases, ...extras]));
    } else {
      byCode.set(code.toUpperCase(), { code: code.toUpperCase(), name: code.toUpperCase(), aliases: extras });
    }
  }
  return Array.from(byCode.values());
}

export function getTranslationDisplayName(code: string): string {
  const upper = code.trim().toUpperCase();
  return BUILTIN_TRANSLATION_ALIASES.find((e) => e.code === upper)?.name || upper;
}

// Resolves a raw spoken phrase (already stripped of command verb like "change to" / "let's read in")
// strictly to a canonical translation code if it clearly matches an alias. Never guesses ordinary sermon words.
export function resolveSpokenTranslationAlias(
  phrase: string,
  opts?: { verbGated?: boolean }
): { code: string; name: string } | null {
  const cleaned = phrase
    .toLowerCase()
    .replace(/\b(?:the|bible|translation|version|please|for\s+me|for\s+us|now|today|back)\b/g, ' ')
    .replace(/[^a-z0-9.\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return null;

  // When strictly preceded by an explicit command verb ("switch to WEB", "use WEB"), allow exact bare acronym "web"
  if (opts?.verbGated && (cleaned === 'web' || cleaned === 'w.e.b' || cleaned === 'w e b')) {
    return { code: 'WEB', name: 'World English Bible' };
  }

  const entries = getAllTranslationAliases();
  // Sort longest alias first so "New King James Version" matches NKJV before KJV!
  const flat: Array<{ code: string; name: string; alias: string }> = [];
  for (const e of entries) {
    for (const a of e.aliases) {
      flat.push({ code: e.code, name: e.name, alias: a.toLowerCase().trim() });
    }
  }
  flat.sort((a, b) => b.alias.length - a.alias.length);

  // Special safe check: "the message" / "message bible" / "web bible" / "amplified"
  const rawLow = phrase.toLowerCase().replace(/[^a-z0-9.\s]/g, ' ').replace(/\s+/g, ' ').trim();
  for (const item of flat) {
    if (item.alias === rawLow || item.alias === cleaned) {
      return { code: item.code, name: item.name };
    }
  }
  // Exact word-boundary match for unambiguous multi-word / 3-4 letter acronym names
  for (const item of flat) {
    if (item.alias.length >= 3 && item.alias !== 'web' && item.alias !== 'amp' && item.alias !== 'msg') {
      const esc = item.alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (new RegExp(`^${esc}$`, 'i').test(cleaned)) {
        return { code: item.code, name: item.name };
      }
    }
  }
  // Require "web" / "amp" / "msg" to match verbatim (already covered above for exact cleaned strings)
  return null;
}
