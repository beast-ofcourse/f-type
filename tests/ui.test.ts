import { describe, expect, it } from "vitest";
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

  it("toggles pause with p or escape only while playing or paused", () => {
    expect(commandFor("p", "playing")).toBe("togglePause");
    expect(commandFor("P", "paused")).toBe("togglePause");
    expect(commandFor("Escape", "playing")).toBe("togglePause");
    expect(commandFor("Escape", "paused")).toBe("togglePause");
    expect(commandFor("p", "ready")).toBe("ignore");
    expect(commandFor("Escape", "gameover")).toBe("ignore");
  });

  it("mutes from any phase and only types lowercase while playing", () => {
    expect(commandFor("m", "playing")).toBe("toggleMute");
    expect(commandFor("M", "gameover")).toBe("toggleMute");
    expect(commandFor("a", "playing")).toBe("type");
    expect(commandFor("z", "playing")).toBe("type");
    expect(commandFor("A", "playing")).toBe("ignore");
    expect(commandFor("1", "playing")).toBe("ignore");
    expect(commandFor("a", "paused")).toBe("ignore");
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
    expect(hudView(stats, 4, 12345, 9000)).toEqual({
      score: "12,345",
      combo: "×4",
      wpm: "62",
      accuracy: "99%",
      best: "9,000",
    });
  });

  it("shows a full-precision best score in the game-over panel", () => {
    expect(hudView({ wpm: 0, accuracy: 1 }, 0, 0, 120)).toMatchObject({ wpm: "0", accuracy: "100%" });
    const over = overlayView("gameover", stats, 12345, 20000);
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
    expect(overlayView("ready", stats, 0, 300)).toMatchObject({
      hidden: false,
      title: "F-TYPE",
      action: "Start game",
      showStats: false,
    });
    expect(overlayView("playing", stats, 0, 300)).toMatchObject({ hidden: true, showStats: false });
    expect(overlayView("paused", stats, 0, 300)).toMatchObject({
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
