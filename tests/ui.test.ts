import { describe, expect, it } from "vitest";
import { createGame, startGame, stepGame, typeKey } from "../src/core/simulation";
import { commandFor, shouldSuppressDefault } from "../src/ui/keys";
import { hudView, overlayView } from "../src/ui/view";
import { readBestScore, writeBestScore, type ScoreStore } from "../src/ui/bestScore";
import { labelRuns } from "../src/ui/render";

function store(value: string | null = null): ScoreStore & { written: Array<readonly [string, string]> } {
  const written: Array<readonly [string, string]> = [];
  return {
    written,
    getItem: () => value,
    setItem: (key, next) => {
      written.push([key, next]);
    },
  };
}

const stats = { wpm: 62.4, accuracy: 0.987 };

describe("keyboard commands", () => {
  it("starts from the menu and restarts after a collision", () => {
    expect(commandFor("Enter", "ready")).toBe("start");
    expect(commandFor("Enter", "gameover")).toBe("restart");
    expect(commandFor("Enter", "playing")).toBe("ignore");
  });

  it("toggles pause with uppercase P or escape only while playing or paused", () => {
    expect(commandFor("P", "playing")).toBe("togglePause");
    expect(commandFor("P", "paused")).toBe("togglePause");
    expect(commandFor("p", "paused")).toBe("togglePause");
    expect(commandFor("Escape", "playing")).toBe("togglePause");
    expect(commandFor("Escape", "paused")).toBe("togglePause");
    expect(commandFor("p", "ready")).toBe("ignore");
    expect(commandFor("Escape", "gameover")).toBe("ignore");
  });

  it("mutes from any phase and only types lowercase while playing", () => {
    expect(commandFor("M", "playing")).toBe("toggleMute");
    expect(commandFor("m", "paused")).toBe("toggleMute");
    expect(commandFor("M", "gameover")).toBe("toggleMute");
    expect(commandFor("a", "playing")).toBe("type");
    expect(commandFor("z", "playing")).toBe("type");
    expect(commandFor("A", "playing")).toBe("ignore");
    expect(commandFor("1", "playing")).toBe("ignore");
    expect(commandFor("a", "paused")).toBe("ignore");
  });

  it("types lowercase p and m as letters instead of commands during play", () => {
    expect(commandFor("p", "playing")).toBe("type");
    expect(commandFor("m", "playing")).toBe("type");
    expect(commandFor("P", "playing")).toBe("togglePause");
    expect(commandFor("M", "playing")).toBe("toggleMute");
  });

  it("completes a word containing both p and m", () => {
    let game = stepGame(startGame(createGame({ seed: 1, words: ["pump"] })), 1 / 60).state;
    let destroyed = false;

    for (const key of "pump") {
      expect(commandFor(key, "playing")).toBe("type");
      const result = typeKey(game, key);
      game = result.state;
      if (result.events.some((event) => event.type === "destroyed")) destroyed = true;
    }

    expect(destroyed).toBe(true);
    expect(game.asteroids).toEqual([]);
    expect(game.typing.score).toBe(90);
  });

  it("suppresses browser defaults for space and backspace during play", () => {
    expect(shouldSuppressDefault(" ", "playing")).toBe(true);
    expect(shouldSuppressDefault("Backspace", "playing")).toBe(true);
    expect(shouldSuppressDefault(" ", "ready")).toBe(false);
    expect(shouldSuppressDefault("Backspace", "paused")).toBe(false);
    expect(shouldSuppressDefault("ArrowDown", "playing")).toBe(false);
  });
});

describe("display view models", () => {
  it("formats live stats with rounded values", () => {
    expect(hudView({ stats, combo: 4, score: 12345, best: 9000 })).toEqual({
      score: "12,345",
      combo: "×3",
      wpm: "62",
      accuracy: "99%",
      best: "9,000",
    });
  });

  it("shows the real combo multiplier rather than the streak count", () => {
    const view = (combo: number): string =>
      hudView({ stats, combo, score: 0, best: 0 }).combo;

    expect(view(0)).toBe("×1");
    expect(view(1)).toBe("×1.5");
    expect(view(2)).toBe("×2");
  });

  it("shows a full-precision best score in the game-over panel", () => {
    expect(hudView({ stats: { wpm: 0, accuracy: 1 }, combo: 0, score: 0, best: 120 })).toMatchObject({
      wpm: "0",
      accuracy: "100%",
    });
    const over = overlayView("gameover", { stats, score: 12345, best: 20000 });
    expect(over).toMatchObject({
      hidden: false,
      title: "Run over",
      action: "Play again",
      showStats: true,
      score: "12,345",
      wpm: "62",
      accuracy: "99%",
      best: "20,000",
    });
  });

  it("shows instructions on the menu and no stats while playing", () => {
    expect(overlayView("ready", { stats, score: 0, best: 300 })).toMatchObject({
      hidden: false,
      title: "F-TYPE",
      action: "Start game",
      showStats: false,
    });
    expect(overlayView("playing", { stats, score: 0, best: 300 })).toMatchObject({
      hidden: true,
      showStats: false,
    });
    expect(overlayView("paused", { stats, score: 0, best: 300 })).toMatchObject({
      hidden: false,
      title: "Paused",
      action: "Resume game",
      showStats: false,
    });
  });
});

describe("best score", () => {
  it("treats missing and malformed values as zero", () => {
    expect(readBestScore(null)).toBe(0);
    expect(readBestScore(store())).toBe(0);
    expect(readBestScore(store("-4"))).toBe(0);
    expect(readBestScore(store("12.5"))).toBe(0);
    expect(readBestScore(store("900"))).toBe(900);
  });

  it("only persists a new record", () => {
    const low = store("500");
    expect(writeBestScore(low, 400)).toBe(500);
    expect(low.written).toEqual([]);

    const high = store("500");
    expect(writeBestScore(high, 750)).toBe(750);
    expect(high.written).toEqual([["ftype.bestScore", "750"]]);
  });
});

describe("word label segments", () => {
  it("splits typed prefix from the remaining letters", () => {
    expect(labelRuns("typing", 3)).toEqual([
      { text: "typ", typed: true },
      { text: "ing", typed: false },
    ]);
    expect(labelRuns("typing", 0)).toEqual([{ text: "typing", typed: false }]);
    expect(labelRuns("typing", 99)).toEqual([{ text: "typing", typed: true }]);
    expect(labelRuns("typing", -2)).toEqual([{ text: "typing", typed: false }]);
  });
});
