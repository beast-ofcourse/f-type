import "./style.css";
import {
  createGame,
  getStats,
  pauseGame,
  restartGame,
  resumeGame,
  startGame,
  stepGame,
  typeKey,
} from "./core/simulation";
import type { GameEvent } from "./core/simulation";
import { wordPool } from "./core/wordPool";
import { enrichPool } from "./enrichment";
import { readBestScore, writeBestScore } from "./ui/bestScore";
import type { ScoreStore } from "./ui/bestScore";
import { GameAudio } from "./ui/audio";
import { commandFor, shouldSuppressDefault } from "./ui/keys";
import type { Command } from "./ui/keys";
import { createRenderer } from "./ui/render";
import { hudView, overlayView } from "./ui/view";

function element<T extends Element>(selector: string): T {
  const found = document.querySelector<T>(selector);
  if (found === null) throw new Error(`Missing element: ${selector}`);
  return found;
}

function text(node: HTMLElement, value: string): void {
  if (node.textContent !== value) node.textContent = value;
}

const canvas = element<HTMLCanvasElement>("#game-canvas");
const overlay = element<HTMLElement>("#overlay");
const overlayTitle = element<HTMLElement>("#overlay-title");
const overlayCopy = element<HTMLElement>("#overlay-copy");
const overlayKeys = element<HTMLElement>("#overlay-keys");
const overlayStats = element<HTMLElement>("#overlay-stats");
const overlayAction = element<HTMLButtonElement>("#overlay-action");
const muteButton = element<HTMLButtonElement>("#mute-button");
const scoreField = element<HTMLElement>("[data-field=score]");
const comboField = element<HTMLElement>("[data-field=combo]");
const wpmField = element<HTMLElement>("[data-field=wpm]");
const accuracyField = element<HTMLElement>("[data-field=accuracy]");
const bestField = element<HTMLElement>("[data-field=best]");
const finalScore = element<HTMLElement>("[data-final=score]");
const finalWpm = element<HTMLElement>("[data-final=wpm]");
const finalAccuracy = element<HTMLElement>("[data-final=accuracy]");
const finalBest = element<HTMLElement>("[data-final=best]");

const renderer = createRenderer(canvas);
const audio = new GameAudio();
const storage: ScoreStore | null = (() => {
  try {
    const candidate = window.localStorage;
    candidate.getItem("ftype.probe");
    return candidate;
  } catch {
    return null;
  }
})();

let best = readBestScore(storage);
let state = createGame({ seed: Date.now() >>> 0, words: wordPool });
void enrichPool(wordPool).then((enriched) => {
  state = { ...state, words: enriched };
});
let muted = false;
let errorFlash = 0;
let shake = 0;
let accumulator = 0;
let last = performance.now();

const FIXED_DT = 1 / 60;
const MAX_STEPS = 8;

const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
let reducedMotion = motionQuery.matches;
motionQuery.addEventListener("change", (event) => {
  reducedMotion = event.matches;
});

function paintHud(): void {
  const view = hudView(getStats(state), state.typing.combo, state.typing.score, best);
  text(scoreField, view.score);
  text(comboField, view.combo);
  text(wpmField, view.wpm);
  text(accuracyField, view.accuracy);
  text(bestField, view.best);
  document.body.classList.toggle("is-typo", errorFlash > 0);
}

function paintOverlay(): void {
  const view = overlayView(state.phase, getStats(state), state.typing.score, best);
  overlay.hidden = view.hidden;
  overlayStats.hidden = !view.showStats;
  text(overlayTitle, view.title);
  text(overlayCopy, view.copy);
  text(overlayKeys, view.keys);
  text(overlayAction, view.action);
  text(finalScore, view.score);
  text(finalWpm, view.wpm);
  text(finalAccuracy, view.accuracy);
  text(finalBest, view.best);

  if (!view.hidden) {
    overlayAction.focus({ preventScroll: true });
  } else if (document.activeElement === overlayAction) {
    canvas.focus({ preventScroll: true });
  }
}

function paintMute(): void {
  text(muteButton, muted ? "sound off" : "sound on");
  muteButton.setAttribute("aria-pressed", String(muted));
}

function handleEvents(events: readonly GameEvent[]): void {
  for (const event of events) {
    switch (event.type) {
      case "bullet":
        audio.shot(state.typing.accepted % 6);
        break;
      case "destroyed":
        audio.destroy();
        if (!reducedMotion) shake = 5;
        break;
      case "typo":
        audio.typo();
        errorFlash = 0.18;
        break;
      case "collision":
        audio.collision();
        best = writeBestScore(storage, state.typing.score);
        paintOverlay();
        break;
    }
  }
}

function syncPhase(): void {
  accumulator = 0;
  last = performance.now();
  paintOverlay();
  paintHud();
}

function applyCommand(command: Command, key: string): void {
  switch (command) {
    case "start":
      audio.unlock();
      state = startGame(state);
      syncPhase();
      break;
    case "restart":
      audio.unlock();
      state = restartGame(state, Date.now() >>> 0);
      errorFlash = 0;
      shake = 0;
      syncPhase();
      break;
    case "togglePause":
      state = state.phase === "paused" ? resumeGame(state) : pauseGame(state);
      syncPhase();
      break;
    case "toggleMute":
      muted = !muted;
      audio.setMuted(muted);
      paintMute();
      break;
    case "type": {
      const result = typeKey(state, key);
      state = result.state;
      handleEvents(result.events);
      break;
    }
    case "ignore":
      break;
  }
}

window.addEventListener("keydown", (event) => {
  if (shouldSuppressDefault(event.key, state.phase)) event.preventDefault();
  const command = commandFor(event.key, state.phase);
  if (command === "ignore") return;
  if (
    event.target instanceof HTMLElement &&
    event.target.closest("button") !== null &&
    (event.key === "Enter" || event.key === " ")
  ) {
    return;
  }
  event.preventDefault();
  applyCommand(command, event.key);
});

overlayAction.addEventListener("click", () => {
  const command: Command =
    state.phase === "gameover"
      ? "restart"
      : state.phase === "paused"
        ? "togglePause"
        : "start";
  applyCommand(command, "");
});

muteButton.addEventListener("click", () => applyCommand("toggleMute", ""));

function frame(now: number): void {
  const elapsed = Math.min(Math.max((now - last) / 1000, 0), 0.1);
  last = now;

  if (state.phase === "playing") {
    accumulator += elapsed;
    let steps = 0;
    while (accumulator >= FIXED_DT && steps < MAX_STEPS && state.phase === "playing") {
      const result = stepGame(state, FIXED_DT);
      state = result.state;
      handleEvents(result.events);
      accumulator -= FIXED_DT;
      steps += 1;
    }
    if (steps === MAX_STEPS) accumulator = 0;
  } else {
    accumulator = 0;
  }

  errorFlash = Math.max(0, errorFlash - elapsed);
  shake = Math.max(0, shake - elapsed * 20);
  paintHud();
  renderer.render(state, { reducedMotion, errorFlash, shake, time: now / 1000 });
  requestAnimationFrame(frame);
}

renderer.resize();
window.addEventListener("resize", renderer.resize);
paintMute();
paintOverlay();
paintHud();
requestAnimationFrame(frame);
