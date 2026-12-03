import type { TopicSection } from "./edition";
import { isFrequency, type Frequency } from "./frequency";

export interface Prefs {
  topics: string[];
  frequency: Frequency;
  /** YYYY-MM-DD the current schedule started (reset when preferences change). */
  startedAt: string;
}

export interface StoredEdition {
  key: string;
  number: number;
  frequency: Frequency;
  topics: string[];
  createdAt: string;
  newsAsOf: string;
  sections: TopicSection[];
}

// Keys predate the rename to Extra Extra; kept so existing readers keep their editions.
const PREFS_KEY = "personal-press:prefs";
const EDITIONS_KEY = "personal-press:editions";
const MAX_EDITIONS = 12;

/** Shown when the browser won't let us save the reader's paper. */
export const STORAGE_BLOCKED =
  "This browser isn't letting Extra Extra save your paper. Its storage may be full or turned off for this site. Free up space or allow site data, then try again.";

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function loadPrefs(): Prefs | null {
  const p = read<Prefs>(PREFS_KEY);
  if (!p || !Array.isArray(p.topics) || p.topics.length === 0 || !isFrequency(p.frequency) || !p.startedAt) return null;
  return p;
}

/** Writes a value; false if the browser refused (storage full, disabled, or blocked). */
function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/** Saves the reader's paper. Returns false if this browser wouldn't store it. */
export function savePrefs(prefs: Prefs): boolean {
  return write(PREFS_KEY, prefs);
}

export function loadEditions(): StoredEdition[] {
  const all = read<unknown>(EDITIONS_KEY);
  // Ignore a corrupt archive (or anything that isn't an edition) instead of crashing the reader.
  return Array.isArray(all) ? all.filter((e): e is StoredEdition => !!e && typeof e.key === "string" && Array.isArray(e.sections)) : [];
}

export function saveEdition(edition: StoredEdition): StoredEdition[] {
  const rest = loadEditions().filter((e) => e.key !== edition.key);
  const all = [edition, ...rest].slice(0, MAX_EDITIONS);
  // Storage full: keep only the newest edition. If even that fails, the edition is still shown, just not archived.
  if (!write(EDITIONS_KEY, all)) write(EDITIONS_KEY, [edition]);
  return all;
}

export function clearAll() {
  try {
    localStorage.removeItem(PREFS_KEY);
    localStorage.removeItem(EDITIONS_KEY);
  } catch {
    /* storage unavailable: nothing to clear */
  }
}
