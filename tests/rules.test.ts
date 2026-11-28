import { describe, expect, it } from "vitest";
import {
  applyKey,
  deriveDifficulty,
  deriveStats,
  enrichWordPool,
  initialTypingState,
  isValidWord,
  normalizeWord,
  prepareWordPool,
  resolveLock,
  type Asteroid,
  type KeyResult,
  type TypingState,
  wordsInBand,
} from "../src/core/rules";

function typeWord(state: TypingState, asteroids: readonly Asteroid[], word: string): KeyResult {
  let result: KeyResult = { state, bullets: [], destroyed: null, typo: null };
  for (const key of word) {
    result = applyKey(result.state, asteroids, key);
  }
  return result;
}

describe("lock resolution", () => {
  it("locks the matching asteroid closest to the collision line", () => {
    const asteroids: Asteroid[] = [
      { id: "far", word: "asteroid", y: 120 },
      { id: "near", word: "apple", y: 480 },
      { id: "other", word: "bravo", y: 600 },
    ];

    const result = applyKey(initialTypingState, asteroids, "a");

    expect(result.state.lockedId).toBe("near");
    expect(result.state.typed).toBe(1);
  });

  it("resolves no lock when no active word starts with the pressed letter", () => {
    expect(resolveLock([{ id: "cat", word: "cat", y: 200 }], "z")).toBeNull();
  });
});

describe("typo while locked", () => {
  const asteroids: Asteroid[] = [
    { id: "alpha", word: "alpha", y: 600 },
    { id: "amber", word: "amber", y: 100 },
  ];

  it("rejects a letter that is not the locked word's next expected letter", () => {
    const locked = applyKey(initialTypingState, asteroids, "a");

    const result = applyKey(locked.state, asteroids, "z");

    expect(result.state.lockedId).toBe("alpha");
    expect(result.state.typed).toBe(1);
    expect(result.state.rejected).toBe(1);
    expect(result.bullets).toEqual([]);
    expect(result.typo).toEqual({ asteroidId: "alpha", key: "z" });
  });

  it("resumes from preserved progress after a typo", () => {
    const locked = applyKey(initialTypingState, asteroids, "a");
    const typo = applyKey(locked.state, asteroids, "z");

    const resumed = applyKey(typo.state, asteroids, "l");

    expect(resumed.state.lockedId).toBe("alpha");
    expect(resumed.state.typed).toBe(2);
    expect(resumed.bullets).toEqual([{ asteroidId: "alpha" }]);
  });
});

describe("completion and scoring", () => {
  const cat: Asteroid[] = [{ id: "cat", word: "cat", y: 200 }];
  const dog: Asteroid[] = [{ id: "dog", word: "dog", y: 200 }];

  it("emits a destruction event on the final letter and releases the lock", () => {
    const result = typeWord(initialTypingState, cat, "cat");

    expect(result.destroyed).toEqual({ asteroidId: "cat", word: "cat" });
    expect(result.state.lockedId).toBeNull();
    expect(result.state.typed).toBe(0);
  });

  it("awards letter points plus a completion bonus that grows with the combo", () => {
    const first = typeWord(initialTypingState, cat, "cat");
    const second = typeWord(first.state, dog, "dog");

    expect(first.state.score).toBe(80);
    expect(first.state.combo).toBe(1);
    expect(second.state.score).toBe(185);
    expect(second.state.combo).toBe(2);
  });

  it("resets the combo on a typo so the next completion uses the base multiplier", () => {
    const first = typeWord(initialTypingState, cat, "cat");
    const typo = applyKey(first.state, [], "q");

    const second = typeWord(typo.state, dog, "dog");

    expect(typo.state.combo).toBe(0);
    expect(second.state.score).toBe(160);
  });
});

describe("key filtering", () => {
  it("ignores anything other than a single lowercase a-z key without changing state", () => {
    const locked = applyKey(initialTypingState, [{ id: "cat", word: "cat", y: 200 }], "c");

    for (const key of ["1", "!", " ", "Enter", "A", "cc"]) {
      const result = applyKey(locked.state, [], key);
      expect(result.state).toBe(locked.state);
      expect(result.bullets).toEqual([]);
      expect(result.destroyed).toBeNull();
      expect(result.typo).toBeNull();
    }
  });

  it("treats an unmatched lowercase letter as a typo that resets the combo", () => {
    const completed = typeWord(initialTypingState, [{ id: "cat", word: "cat", y: 200 }], "cat");

    const result = applyKey(completed.state, [], "q");

    expect(result.typo).toEqual({ asteroidId: null, key: "q" });
    expect(result.state.combo).toBe(0);
    expect(result.state.rejected).toBe(1);
    expect(result.state.score).toBe(completed.state.score);
  });
});

describe("statistics", () => {
  it("derives WPM from accepted keystrokes over elapsed minutes", () => {
    const state: TypingState = { ...initialTypingState, accepted: 250, rejected: 0 };

    expect(deriveStats(state, 60)).toEqual({ wpm: 50, accuracy: 1 });
  });

  it("derives accuracy from accepted and rejected keystrokes", () => {
    const state: TypingState = { ...initialTypingState, accepted: 90, rejected: 10 };

    expect(deriveStats(state, 30)).toEqual({ wpm: 36, accuracy: 0.9 });
  });

  it("returns zero WPM before time elapses and full accuracy before any keystroke", () => {
    expect(deriveStats(initialTypingState, 0)).toEqual({ wpm: 0, accuracy: 1 });
  });

  it("counts keystrokes produced by the rules as stats", () => {
    const first = typeWord(initialTypingState, [{ id: "cat", word: "cat", y: 200 }], "cat");
    const typo = applyKey(first.state, [], "q");

    expect(deriveStats(typo.state, 12)).toEqual({ wpm: 3, accuracy: 0.75 });
  });
});

describe("difficulty", () => {
  it("starts at a readable baseline", () => {
    expect(deriveDifficulty(0)).toEqual({
      fallSpeed: 40,
      spawnInterval: 2,
      minLength: 3,
      maxLength: 5,
      maxConcurrent: 8,
    });
  });

  it("raises fall speed and spawn rate continuously with elapsed time", () => {
    expect(deriveDifficulty(10).fallSpeed).toBe(50);
    expect(deriveDifficulty(10).spawnInterval).toBe(1.9);
    expect(deriveDifficulty(20).fallSpeed).toBe(60);
    expect(deriveDifficulty(20).spawnInterval).toBe(1.8);
  });

  it("floors the spawn interval so spawns never become simultaneous", () => {
    expect(deriveDifficulty(150).spawnInterval).toBe(0.5);
    expect(deriveDifficulty(600).spawnInterval).toBe(0.5);
  });

  it("widens word-length bands over time", () => {
    expect(deriveDifficulty(0)).toMatchObject({ minLength: 3, maxLength: 5 });
    expect(deriveDifficulty(30)).toMatchObject({ minLength: 3, maxLength: 6 });
    expect(deriveDifficulty(60)).toMatchObject({ minLength: 4, maxLength: 7 });
    expect(deriveDifficulty(90)).toMatchObject({ minLength: 4, maxLength: 8 });
    expect(deriveDifficulty(120)).toMatchObject({ minLength: 5, maxLength: 8 });
  });

  it("keeps the concurrency cap fixed regardless of elapsed time", () => {
    expect(deriveDifficulty(0).maxConcurrent).toBe(8);
    expect(deriveDifficulty(600).maxConcurrent).toBe(8);
  });
});

describe("word preparation", () => {
  it("lowercases alphabetic ASCII candidates", () => {
    expect(normalizeWord("Hello")).toBe("hello");
    expect(normalizeWord("CAT")).toBe("cat");
  });

  it("rejects candidates containing anything outside a-z", () => {
    for (const candidate of [
      "",
      " ",
      "hello world",
      "ice-cream",
      "can't",
      "abc123",
      "123",
      "café",
      "naïve",
      "cat🐱",
    ]) {
      expect(normalizeWord(candidate)).toBeNull();
    }
  });

  it("validates candidate length within the default three-to-eight band", () => {
    expect(isValidWord("cat")).toBe(true);
    expect(isValidWord("asteroid")).toBe(true);
    expect(isValidWord("Cat")).toBe(true);
    expect(isValidWord("at")).toBe(false);
    expect(isValidWord("beautiful")).toBe(false);
    expect(isValidWord("can't")).toBe(false);
    expect(isValidWord("cat", 4, 5)).toBe(false);
  });

  it("normalizes, filters, and deduplicates a pool in first-seen order", () => {
    const pool = prepareWordPool([
      "Apple",
      "apple",
      "at",
      "blueberries",
      "blue",
      "can't",
      "dog",
      "dog",
      "café",
      "echo",
    ]);

    expect(pool).toEqual(["apple", "blue", "dog", "echo"]);
  });

  it("selects words inside a requested length band", () => {
    expect(wordsInBand(["cat", "apple", "planet", "elephant"], 4, 6)).toEqual([
      "apple",
      "planet",
    ]);
  });
});

describe("enrichment merge", () => {
  it("validates and merges successful API payloads into the pool", () => {
    const merged = enrichWordPool(["cat", "dog"], [
      { ok: true, word: "Apple" },
      { ok: true, word: "BIRD" },
    ]);

    expect(merged).toEqual(["cat", "dog", "apple", "bird"]);
  });

  it("ignores failed, malformed, out-of-band and duplicate responses", () => {
    const base = ["cat"];

    const merged = enrichWordPool(base, [
      { ok: false, word: "evil" },
      { ok: true },
      { ok: true, word: 42 },
      { ok: true, word: "can't" },
      { ok: true, word: "at" },
      { ok: true, word: "beautiful" },
      { ok: true, word: "CAT" },
      { word: "zebra" },
      null,
      "not an object",
    ]);

    expect(merged).toEqual(["cat"]);
    expect(base).toEqual(["cat"]);
  });

  it("honours a custom length band and can be used with wordsInBand", () => {
    const merged = enrichWordPool(
      ["cat"],
      [
        { ok: true, word: "bird" },
        { ok: true, word: "tiger" },
        { ok: true, word: "elephant" },
      ],
      4,
      5,
    );

    expect(merged).toEqual(["cat", "bird", "tiger"]);
    expect(wordsInBand(merged, 4, 5)).toEqual(["bird", "tiger"]);
  });
});
