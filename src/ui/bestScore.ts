export interface ScoreStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const BEST_SCORE_KEY = "ftype.bestScore";

// Storage is optional: unavailable or throwing stores degrade to zero/no-write so play never depends on persistence.
export function readBestScore(store: ScoreStore | null): number {
  if (store === null) return 0;
  let raw: string | null;
  try {
    raw = store.getItem(BEST_SCORE_KEY);
  } catch {
    return 0;
  }
  if (raw === null || !/^\d+$/.test(raw)) return 0;
  const value = Number(raw);
  return Number.isSafeInteger(value) ? value : 0;
}

export function writeBestScore(store: ScoreStore | null, score: number): number {
  const previous = readBestScore(store);
  if (score <= previous) return previous;
  if (store !== null) {
    try {
      store.setItem(BEST_SCORE_KEY, String(score));
    } catch {
      return score;
    }
  }
  return score;
}
