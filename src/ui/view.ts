import type { Stats } from "../core/rules";
import type { Phase } from "../core/simulation";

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

export function hudView(stats: Stats, combo: number, score: number, best: number): HudView {
  return {
    score: number(score),
    combo: `×${combo}`,
    wpm: number(stats.wpm),
    accuracy: percent(stats.accuracy),
    best: number(best),
  };
}

export function overlayView(phase: Phase, stats: Stats, score: number, best: number): OverlayView {
  const common = {
    score: number(score),
    wpm: number(stats.wpm),
    accuracy: percent(stats.accuracy),
    best: number(best),
  };

  if (phase === "ready") {
    return {
      ...common,
      hidden: false,
      title: "F-TYPE",
      copy: "Words drift toward the line. Type the first letter to lock the lowest target, then finish the word to destroy it. Every correct key fires a shot. One hit ends the run.",
      action: "Start game",
      keys: "Press enter to start · p or esc to pause · m to mute",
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
      keys: "Press p or esc to resume",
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
