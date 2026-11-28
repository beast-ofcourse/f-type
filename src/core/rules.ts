export interface Asteroid {
  readonly id: string;
  readonly word: string;
  readonly y: number;
}

export interface TypingState {
  readonly lockedId: string | null;
  readonly typed: number;
  readonly combo: number;
  readonly score: number;
  readonly accepted: number;
  readonly rejected: number;
}

export const initialTypingState: TypingState = {
  lockedId: null,
  typed: 0,
  combo: 0,
  score: 0,
  accepted: 0,
  rejected: 0,
};

export interface BulletEvent {
  readonly asteroidId: string;
}

export interface DestroyedEvent {
  readonly asteroidId: string;
  readonly word: string;
}

export interface TypoEvent {
  readonly asteroidId: string | null;
  readonly key: string;
}

export interface KeyResult {
  readonly state: TypingState;
  readonly bullets: readonly BulletEvent[];
  readonly destroyed: DestroyedEvent | null;
  readonly typo: TypoEvent | null;
}

export interface Stats {
  readonly wpm: number;
  readonly accuracy: number;
}

export interface Difficulty {
  readonly fallSpeed: number;
  readonly spawnInterval: number;
  readonly minLength: number;
  readonly maxLength: number;
  readonly maxConcurrent: number;
}

const LETTER_POINTS = 10;
const COMPLETION_BONUS = 50;
const COMBO_MULTIPLIER_STEP = 0.5;

export function isLowercaseLetter(key: string): boolean {
  return key.length === 1 && key >= "a" && key <= "z";
}

export function comboMultiplier(combo: number): number {
  return 1 + combo * COMBO_MULTIPLIER_STEP;
}

export function lowestAsteroid<T extends Asteroid>(asteroids: readonly T[]): T | null {
  let match: T | undefined;
  for (const asteroid of asteroids) {
    if (match === undefined || asteroid.y > match.y) {
      match = asteroid;
    }
  }
  return match ?? null;
}

export function resolveLock(asteroids: readonly Asteroid[], key: string): string | null {
  return lowestAsteroid(asteroids.filter((asteroid) => asteroid.word.startsWith(key)))?.id ?? null;
}

function rejected(state: TypingState, key: string, asteroidId: string | null): KeyResult {
  return {
    state: { ...state, combo: 0, rejected: state.rejected + 1 },
    bullets: [],
    destroyed: null,
    typo: { asteroidId, key },
  };
}

export function applyKey(
  state: TypingState,
  asteroids: readonly Asteroid[],
  key: string,
): KeyResult {
  if (!isLowercaseLetter(key)) {
    return { state, bullets: [], destroyed: null, typo: null };
  }

  const locked = state.lockedId === null ? undefined : asteroids.find((a) => a.id === state.lockedId);
  const target = locked ?? asteroids.find((a) => a.id === resolveLock(asteroids, key));
  if (target === undefined) {
    return rejected(state, key, null);
  }

  const typed = locked === undefined ? 0 : state.typed;
  if (target.word[typed] !== key) {
    return rejected(state, key, target.id);
  }

  const completed = typed + 1 === target.word.length;
  const bonus = completed ? COMPLETION_BONUS * comboMultiplier(state.combo) : 0;

  return {
    state: {
      ...state,
      lockedId: completed ? null : target.id,
      typed: completed ? 0 : typed + 1,
      combo: completed ? state.combo + 1 : state.combo,
      accepted: state.accepted + 1,
      score: state.score + LETTER_POINTS + bonus,
    },
    bullets: [{ asteroidId: target.id }],
    destroyed: completed ? { asteroidId: target.id, word: target.word } : null,
    typo: null,
  };
}

export function deriveStats(state: TypingState, elapsedSeconds: number): Stats {
  const total = state.accepted + state.rejected;
  return {
    wpm: elapsedSeconds > 0 ? (state.accepted / 5) * (60 / elapsedSeconds) : 0,
    accuracy: total === 0 ? 1 : state.accepted / total,
  };
}

export function deriveDifficulty(elapsedSeconds: number): Difficulty {
  const elapsed = Math.max(0, elapsedSeconds);
  return {
    fallSpeed: 40 + elapsed,
    spawnInterval: Math.max(0.5, 2 - elapsed / 100),
    minLength: Math.min(3 + Math.floor(elapsed / 60), 5),
    maxLength: Math.min(5 + Math.floor(elapsed / 30), 8),
    maxConcurrent: 8,
  };
}

export function normalizeWord(candidate: string): string | null {
  if (candidate.length === 0) {
    return null;
  }

  let word = "";
  for (const character of candidate) {
    const code = character.charCodeAt(0);
    if (code >= 97 && code <= 122) {
      word += character;
    } else if (code >= 65 && code <= 90) {
      word += String.fromCharCode(code + 32);
    } else {
      return null;
    }
  }
  return word;
}

export function isValidWord(candidate: string, minLength = 3, maxLength = 8): boolean {
  const word = normalizeWord(candidate);
  return word !== null && word.length >= minLength && word.length <= maxLength;
}

export function prepareWordPool(
  candidates: readonly string[],
  minLength = 3,
  maxLength = 8,
): readonly string[] {
  const seen = new Set<string>();
  const pool: string[] = [];

  for (const candidate of candidates) {
    const word = normalizeWord(candidate);
    if (word === null || word.length < minLength || word.length > maxLength || seen.has(word)) {
      continue;
    }
    seen.add(word);
    pool.push(word);
  }

  return pool;
}

export function wordsInBand(
  pool: readonly string[],
  minLength: number,
  maxLength: number,
): readonly string[] {
  return pool.filter((word) => word.length >= minLength && word.length <= maxLength);
}

export function enrichWordPool(
  pool: readonly string[],
  payloads: readonly unknown[],
  minLength = 3,
  maxLength = 8,
): readonly string[] {
  const candidates: string[] = [];
  for (const payload of payloads) {
    if (
      typeof payload !== "object" ||
      payload === null ||
      !("ok" in payload) ||
      !("word" in payload)
    ) {
      continue;
    }
    if (payload.ok === true && typeof payload.word === "string") candidates.push(payload.word);
  }

  const seen = new Set(pool);
  const merged = [...pool];
  for (const word of prepareWordPool(candidates, minLength, maxLength)) {
    if (seen.has(word)) continue;
    seen.add(word);
    merged.push(word);
  }
  return merged;
}
