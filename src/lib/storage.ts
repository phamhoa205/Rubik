export interface SavedCubeEntry {
  id: string;
  createdAt: number;
  label: string;
  facelets: string;
  scramble?: string;
  solution?: string;
}

const STORAGE_KEY = 'rubik_3bld_studio_history_v1';
const MAX_ENTRIES = 30;

export function loadHistory(): SavedCubeEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedCubeEntry =>
        item && typeof item.id === 'string' && typeof item.facelets === 'string' && item.facelets.length === 54
    );
  } catch {
    return [];
  }
}

export function saveHistory(entries: SavedCubeEntry[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(0, MAX_ENTRIES)));
  } catch {
    // Ignore quota errors
  }
}

export function addHistoryEntry(
  entries: SavedCubeEntry[],
  entry: Omit<SavedCubeEntry, 'id' | 'createdAt'>
): SavedCubeEntry[] {
  const newItem: SavedCubeEntry = {
    ...entry,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: Date.now(),
  };
  const next = [newItem, ...entries].slice(0, MAX_ENTRIES);
  saveHistory(next);
  return next;
}

export function deleteHistoryEntry(entries: SavedCubeEntry[], id: string): SavedCubeEntry[] {
  const next = entries.filter((e) => e.id !== id);
  saveHistory(next);
  return next;
}

export function clearHistory(): SavedCubeEntry[] {
  saveHistory([]);
  return [];
}
