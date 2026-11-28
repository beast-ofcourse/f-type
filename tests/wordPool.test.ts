import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { deriveDifficulty, isValidWord, wordsInBand } from "../src/core/rules";
import { wordPool } from "../src/core/wordPool";

describe("committed word pool", () => {
  it("exposes validated, unique words from the committed asset", () => {
    expect(wordPool.length).toBeGreaterThan(5000);
    expect(new Set(wordPool).size).toBe(wordPool.length);

    for (const word of wordPool) {
      expect(isValidWord(word)).toBe(true);
    }
  });

  it("selects words inside a requested length band", () => {
    const selected = wordsInBand(wordPool, 4, 6);

    expect(selected.length).toBeGreaterThan(1000);
    for (const word of selected) {
      expect(word.length).toBeGreaterThanOrEqual(4);
      expect(word.length).toBeLessThanOrEqual(6);
    }
    expect(selected).toContain("about");
    expect(selected).not.toContain("the");
    expect(selected).not.toContain("development");
  });

  it("populates every difficulty band with thousands of words", () => {
    for (const elapsedSeconds of [0, 30, 60, 90, 120]) {
      const { minLength, maxLength } = deriveDifficulty(elapsedSeconds);
      expect(wordsInBand(wordPool, minLength, maxLength).length).toBeGreaterThan(1000);
    }
  });
});

describe("word pool asset and refresh command", () => {
  it("keeps the frequency-ordered pool committed as JSON", () => {
    const asset: unknown = JSON.parse(
      readFileSync(new URL("../src/assets/word-pool.json", import.meta.url), "utf8"),
    );

    expect(Array.isArray(asset)).toBe(true);
    expect((asset as string[]).slice(0, 3)).toEqual(["the", "and", "for"]);
  });

  it("regenerates the pool only through an explicit command", () => {
    const pkg = JSON.parse(
      readFileSync(new URL("../package.json", import.meta.url), "utf8"),
    ) as { scripts: Record<string, string> };

    expect(pkg.scripts["refresh:words"]).toBeDefined();
    expect(pkg.scripts.build).not.toMatch(/refresh:words|scripts\//);
    expect(pkg.scripts.dev).not.toMatch(/refresh:words|scripts\//);
  });
});
