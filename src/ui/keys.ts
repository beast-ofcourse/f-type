import type { Phase } from "../core/simulation";

export type Command = "start" | "restart" | "togglePause" | "toggleMute" | "type" | "ignore";

export function commandFor(key: string, phase: Phase): Command {
  if (key === "Enter") {
    if (phase === "ready") return "start";
    if (phase === "gameover") return "restart";
    return "ignore";
  }

  if (key === "p" || key === "P" || key === "Escape") {
    return phase === "playing" || phase === "paused" ? "togglePause" : "ignore";
  }

  if (key === "m" || key === "M") return "toggleMute";

  if (phase === "playing" && key.length === 1 && key >= "a" && key <= "z") {
    return "type";
  }

  return "ignore";
}

export function shouldSuppressDefault(key: string, phase: Phase): boolean {
  return phase === "playing" && (key === " " || key === "Backspace");
}
