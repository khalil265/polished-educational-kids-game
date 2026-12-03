// ---------------------------------------------------------------------------
// Bulles de Savoir — meilleurs scores locaux (localStorage)
// ---------------------------------------------------------------------------

export interface ScoreEntry {
  id: string;
  name: string;
  score: number;
  level: number;
  date: string;
}

const KEY = 'bbs_highscores_v1';
const MAX_ENTRIES = 8;

export function loadScores(): ScoreEntry[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ScoreEntry[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((e) => typeof e.score === 'number' && typeof e.name === 'string')
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_ENTRIES);
  } catch {
    return [];
  }
}

export function qualifies(score: number): boolean {
  if (score <= 0) return false;
  const entries = loadScores();
  return entries.length < MAX_ENTRIES || score > entries[entries.length - 1].score;
}

export function saveScore(
  name: string,
  score: number,
  level: number,
): { entries: ScoreEntry[]; entry: ScoreEntry } {
  const entries = loadScores();
  const entry: ScoreEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: name.trim().slice(0, 14) || 'Petit génie',
    score,
    level,
    date: new Date().toISOString(),
  };
  entries.push(entry);
  const sorted = entries.sort((a, b) => b.score - a.score).slice(0, MAX_ENTRIES);
  try {
    localStorage.setItem(KEY, JSON.stringify(sorted));
  } catch {
    /* ignore */
  }
  return { entries: sorted, entry };
}

export function loadLastName(): string {
  try {
    return localStorage.getItem('bbs_lastname') ?? '';
  } catch {
    return '';
  }
}

export function saveLastName(name: string): void {
  try {
    localStorage.setItem('bbs_lastname', name.trim().slice(0, 14));
  } catch {
    /* ignore */
  }
}

export interface Medal {
  title: string;
  icon: 'bronze' | 'silver' | 'gold' | 'genius';
  color: string;
}

export function medalFor(score: number): Medal {
  if (score >= 3000) return { title: 'Grand Génie', icon: 'genius', color: '#8b5cf6' };
  if (score >= 1500) return { title: 'Champion des matières', icon: 'gold', color: '#f59e0b' };
  if (score >= 600) return { title: 'Petit Savant', icon: 'silver', color: '#64748b' };
  return { title: 'Explorateur Curieux', icon: 'bronze', color: '#d97706' };
}
