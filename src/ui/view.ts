import { comboMultiplier, type Stats } from "../core/rules";
import type { Phase } from "../core/simulation";

export interface ScoreSnapshot {
  readonly stats: Stats;
  readonly score: number;
  readonly best: number;
}

export interface HudInput extends ScoreSnapshot {
  readonly combo: number;
}

export interface HudView {
  readonly score: string;
  readonly combo: string;
  readonly wpm: string;
  readonly accuracy: string;
  readonly best: string;
}

export interface OverlayView {
  readonly hidden: boolean;
  readonly title: string;
  readonly copy: string;
  readonly action: string;
  readonly keys: string;
  readonly showStats: boolean;
  readonly score: string;
  readonly wpm: string;
  readonly accuracy: string;
  readonly best: string;
}

function number(value: number): string {
  return Math.round(value).toLocaleString("en-US");
}

function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function multiplier(combo: number): string {
  const value = comboMultiplier(combo);
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export function hudView(input: HudInput): HudView {
  return {
    score: number(input.score),
    combo: `×${multiplier(input.combo)}`,
    wpm: number(input.stats.wpm),
    accuracy: percent(input.stats.accuracy),
    best: number(input.best),
  };
}

export function overlayView(phase: Phase, input: ScoreSnapshot): OverlayView {
  const common = {
    score: number(input.score),
    wpm: number(input.stats.wpm),
    accuracy: percent(input.stats.accuracy),
    best: number(input.best),
  };

  if (phase === "ready") {
    return {
      ...common,
      hidden: false,
      title: "F-TYPE",
      copy: "Words drift toward the line. Type the first letter to lock the lowest target, then finish the word to destroy it. Every correct key fires a shot. One hit ends the run.",
      action: "Start game",
      keys: "Press enter to start · P or esc to pause · M to mute",
      showStats: false,
    };
  }

  if (phase === "paused") {
    return {
      ...common,
      hidden: false,
      title: "Paused",
      copy: "Nothing moves until you return. Your lock and your run are exactly where you left them.",
      action: "Resume game",
      keys: "Press P or esc to resume",
      showStats: false,
    };
  }

  if (phase === "gameover") {
    return {
      ...common,
      hidden: false,
      title: "Run over",
      copy: "One asteroid reached the line. The words are gone; the score is yours.",
      action: "Play again",
      keys: "Press enter to restart",
      showStats: true,
    };
  }

  return { ...common, hidden: true, title: "", copy: "", action: "", keys: "", showStats: false };
}
