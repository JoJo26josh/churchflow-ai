import type { FavoriteScripture } from '../types/app';

// Persistent Favourite Scriptures store (strictly separate from Recent Scripture History).
// Persists in localStorage so favourites survive reloads and restarts offline.

const FAVORITES_KEY = 'churchflow_favorites_v1';

export function makeFavoriteId(translation: string, reference: string): string {
  return `${translation.toUpperCase()}::${reference.toLowerCase().trim()}`;
}

export function loadFavorites(): FavoriteScripture[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveFavorites(items: FavoriteScripture[]): void {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

export function toggleFavorite(
  current: FavoriteScripture[],
  entry: Omit<FavoriteScripture, 'id' | 'savedAt'>
): { items: FavoriteScripture[]; added: boolean } {
  const id = makeFavoriteId(entry.translation, entry.reference);
  const exists = current.some((f) => f.id === id);
  const next = exists
    ? current.filter((f) => f.id !== id)
    : [{ ...entry, id, savedAt: new Date().toISOString() }, ...current];
  saveFavorites(next);
  return { items: next, added: !exists };
}
