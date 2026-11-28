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
import type { GameEvent, GameState } from "./core/simulation";
import { wordPool } from "./core/wordPool";
import { enrichPool } from "./enrichment";
import { readBestScore, writeBestScore } from "./ui/bestScore";
import type { ScoreStore } from "./ui/bestScore";
import { GameAudio } from "./ui/audio";
import { commandFor, shouldSuppressDefault } from "./ui/keys";
import type { Command } from "./ui/keys";
import { createRenderer } from "./ui/render";
import { applyTheme } from "./ui/theme";
import { hudView, overlayView } from "./ui/view";
import type { ScoreSnapshot } from "./ui/view";

function element<T extends Element>(selector: string): T {
  const found = document.querySelector<T>(selector);
  if (found === null) throw new Error(`Missing element: ${selector}`);
  return found;
}

function text(node: HTMLElement, value: string): void {
  if (node.textContent !== value) node.textContent = value;
}

interface Runtime {
  best: number;
  state: GameState;
  muted: boolean;
  errorFlash: number;
  shake: number;
  accumulator: number;
  last: number;
  reducedMotion: boolean;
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

const FIXED_DT = 1 / 60;
const MAX_STEPS = 8;

const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

applyTheme();
const renderer = createRenderer(canvas);
const audio = new GameAudio();
// Storage is optional: a blocked localStorage must not prevent the game from starting.
const storage: ScoreStore | null = (() => {
  try {
    const candidate = window.localStorage;
    candidate.getItem("ftype.probe");
    return candidate;
  } catch {
    return null;
  }
})();

const runtime: Runtime = {
  best: readBestScore(storage),
  state: createGame({ seed: Date.now() >>> 0, words: wordPool }),
  muted: false,
  errorFlash: 0,
  shake: 0,
  accumulator: 0,
  last: performance.now(),
  reducedMotion: motionQuery.matches,
};

void enrichPool(wordPool).then((enriched) => {
  runtime.state = { ...runtime.state, words: enriched };
});

motionQuery.addEventListener("change", (event) => {
  runtime.reducedMotion = event.matches;
});

function scoreSnapshot(): ScoreSnapshot {
  return { stats: getStats(runtime.state), score: runtime.state.typing.score, best: runtime.best };
}

function paintHud(): void {
  const view = hudView({ ...scoreSnapshot(), combo: runtime.state.typing.combo });
  text(scoreField, view.score);
  text(comboField, view.combo);
  text(wpmField, view.wpm);
  text(accuracyField, view.accuracy);
  text(bestField, view.best);
  document.body.classList.toggle("is-typo", runtime.errorFlash > 0);
}

function paintOverlay(): void {
  const view = overlayView(runtime.state.phase, scoreSnapshot());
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
  text(muteButton, runtime.muted ? "sound off" : "sound on");
  muteButton.setAttribute("aria-pressed", String(runtime.muted));
}

function handleEvents(events: readonly GameEvent[]): void {
  for (const event of events) {
    switch (event.type) {
      case "bullet":
        audio.shot(runtime.state.typing.accepted % 6);
        break;
      case "destroyed":
        audio.playDestroy();
        if (!runtime.reducedMotion) runtime.shake = 5;
        break;
      case "typo":
        audio.typo();
        runtime.errorFlash = 0.18;
        break;
      case "collision":
        audio.collision();
        runtime.best = writeBestScore(storage, runtime.state.typing.score);
        paintOverlay();
        break;
    }
  }
}

function syncPhase(): void {
  runtime.accumulator = 0;
  runtime.last = performance.now();
  paintOverlay();
  paintHud();
}

function applyCommand(command: Command, key: string): void {
  switch (command) {
    case "start":
      audio.unlock();
      runtime.state = startGame(runtime.state);
      syncPhase();
      break;
    case "restart":
      audio.unlock();
      runtime.state = restartGame(runtime.state, Date.now() >>> 0);
      runtime.errorFlash = 0;
      runtime.shake = 0;
      syncPhase();
      break;
    case "togglePause":
      runtime.state = runtime.state.phase === "paused" ? resumeGame(runtime.state) : pauseGame(runtime.state);
      syncPhase();
      break;
    case "toggleMute":
      runtime.muted = !runtime.muted;
      audio.setMuted(runtime.muted);
      paintMute();
      break;
    case "type": {
      const result = typeKey(runtime.state, key);
      runtime.state = result.state;
      handleEvents(result.events);
      break;
    }
    case "ignore":
      break;
  }
}

window.addEventListener("keydown", (event) => {
  if (shouldSuppressDefault(event.key, runtime.state.phase)) event.preventDefault();
  const command = commandFor(event.key, runtime.state.phase);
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
    runtime.state.phase === "gameover"
      ? "restart"
      : runtime.state.phase === "paused"
        ? "togglePause"
        : "start";
  applyCommand(command, "");
});

muteButton.addEventListener("click", () => applyCommand("toggleMute", ""));

function frame(now: number): void {
  const elapsed = Math.min(Math.max((now - runtime.last) / 1000, 0), 0.1);
  runtime.last = now;

  if (runtime.state.phase === "playing") {
    runtime.accumulator += elapsed;
    let steps = 0;
    while (runtime.accumulator >= FIXED_DT && steps < MAX_STEPS && runtime.state.phase === "playing") {
      const result = stepGame(runtime.state, FIXED_DT);
      runtime.state = result.state;
      handleEvents(result.events);
      runtime.accumulator -= FIXED_DT;
      steps += 1;
    }
    if (steps === MAX_STEPS) runtime.accumulator = 0;
  } else {
    runtime.accumulator = 0;
  }

  runtime.errorFlash = Math.max(0, runtime.errorFlash - elapsed);
  runtime.shake = Math.max(0, runtime.shake - elapsed * 20);
  paintHud();
  renderer.render(runtime.state, {
    reducedMotion: runtime.reducedMotion,
    errorFlash: runtime.errorFlash,
    shake: runtime.shake,
    time: now / 1000,
  });
  requestAnimationFrame(frame);
}

renderer.resize();
window.addEventListener("resize", renderer.resize);
paintMute();
paintOverlay();
paintHud();
requestAnimationFrame(frame);
