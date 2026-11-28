import {
  applyKey,
  deriveDifficulty,
  deriveStats,
  initialTypingState,
  wordsInBand,
  type Difficulty,
  type Stats,
  type TypingState,
} from "./rules";

export const FIELD = {
  width: 800,
  height: 600,
  spawnY: 0,
  collisionY: 540,
  shipY: 580,
} as const;

export type Phase = "ready" | "playing" | "paused" | "gameover";

export interface GameAsteroid {
  readonly id: string;
  readonly word: string;
  readonly baseX: number;
  readonly x: number;
  readonly y: number;
  readonly rotation: number;
  readonly wobblePhase: number;
}

export interface Bullet {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly targetX: number;
  readonly targetY: number;
}

export interface Particle {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly life: number;
}

export type GameEvent =
  | { readonly type: "bullet"; readonly asteroidId: string }
  | {
      readonly type: "destroyed";
      readonly asteroidId: string;
      readonly word: string;
      readonly x: number;
      readonly y: number;
    }
  | { readonly type: "typo"; readonly asteroidId: string | null; readonly key: string }
  | { readonly type: "collision"; readonly asteroidId: string; readonly word: string };

export interface StepResult {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
}

export interface GameOptions {
  readonly seed: number;
  readonly words: readonly string[];
}

export interface GameState {
  readonly phase: Phase;
  readonly seed: number;
  readonly words: readonly string[];
  readonly rngState: number;
  readonly elapsed: number;
  readonly spawnTimer: number;
  readonly nextId: number;
  readonly asteroids: readonly GameAsteroid[];
  readonly bullets: readonly Bullet[];
  readonly particles: readonly Particle[];
  readonly typing: TypingState;
}

export function createGame(options: GameOptions): GameState {
  return {
    phase: "ready",
    seed: options.seed,
    words: options.words,
    rngState: options.seed >>> 0,
    elapsed: 0,
    spawnTimer: 0,
    nextId: 0,
    asteroids: [],
    bullets: [],
    particles: [],
    typing: initialTypingState,
  };
}

export function startGame(state: GameState): GameState {
  if (state.phase !== "ready") {
    return state;
  }
  return { ...state, phase: "playing" };
}

export function pauseGame(state: GameState): GameState {
  if (state.phase !== "playing") {
    return state;
  }
  return { ...state, phase: "paused" };
}

export function resumeGame(state: GameState): GameState {
  if (state.phase !== "paused") {
    return state;
  }
  return { ...state, phase: "playing" };
}

export function restartGame(state: GameState, seed: number = state.seed): GameState {
  return { ...createGame({ seed, words: state.words }), phase: "playing" };
}

const RNG_INCREMENT = 0x6d2b79f5;
const ROTATION_SPEED = 0.6;
const WOBBLE_AMPLITUDE = 6;
const WOBBLE_FREQUENCY = 2;
const SPAWN_MARGIN = 60;
const BULLET_SPEED = 900;
const PARTICLE_COUNT = 8;
const PARTICLE_LIFE = 0.6;
const PARTICLE_SPEED = 140;
const SHIP_X = FIELD.width / 2;

function nextRandom(rngState: number): { readonly value: number; readonly rngState: number } {
  const next = (rngState + RNG_INCREMENT) >>> 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, rngState: next };
}

function spawnAsteroid(state: GameState, difficulty: Difficulty): GameState {
  const band = wordsInBand(state.words, difficulty.minLength, difficulty.maxLength);
  const candidates = band.length > 0 ? band : state.words;
  if (candidates.length === 0) {
    return state;
  }

  const xRoll = nextRandom(state.rngState);
  const phaseRoll = nextRandom(xRoll.rngState);
  const wordRoll = nextRandom(phaseRoll.rngState);
  const word = candidates[Math.floor(wordRoll.value * candidates.length)]!;
  const margin = SPAWN_MARGIN + word.length * 6;
  const baseX = margin + xRoll.value * (FIELD.width - margin * 2);

  return {
    ...state,
    rngState: wordRoll.rngState,
    nextId: state.nextId + 1,
    asteroids: [
      ...state.asteroids,
      {
        id: `a-${state.nextId}`,
        word,
        baseX,
        x: baseX,
        y: FIELD.spawnY,
        rotation: 0,
        wobblePhase: phaseRoll.value * Math.PI * 2,
      },
    ],
  };
}

function moveAsteroids(
  asteroids: readonly GameAsteroid[],
  fallSpeed: number,
  elapsed: number,
  dt: number,
): readonly GameAsteroid[] {
  return asteroids.map((asteroid) => ({
    ...asteroid,
    y: asteroid.y + fallSpeed * dt,
    x: asteroid.baseX + WOBBLE_AMPLITUDE * Math.sin(elapsed * WOBBLE_FREQUENCY + asteroid.wobblePhase),
    rotation: asteroid.rotation + ROTATION_SPEED * dt,
  }));
}

function moveBullets(bullets: readonly Bullet[], dt: number): readonly Bullet[] {
  return bullets.flatMap((bullet) => {
    const dx = bullet.targetX - bullet.x;
    const dy = bullet.targetY - bullet.y;
    const distance = Math.hypot(dx, dy);
    const travel = BULLET_SPEED * dt;
    if (distance <= travel) {
      return [];
    }
    const factor = travel / distance;
    return [{ ...bullet, x: bullet.x + dx * factor, y: bullet.y + dy * factor }];
  });
}

function moveParticles(particles: readonly Particle[], dt: number): readonly Particle[] {
  return particles
    .map((particle) => ({
      ...particle,
      x: particle.x + particle.vx * dt,
      y: particle.y + particle.vy * dt,
      life: particle.life - dt,
    }))
    .filter((particle) => particle.life > 0);
}

function burstParticles(state: GameState, x: number, y: number): GameState {
  let next = state;
  for (let i = 0; i < PARTICLE_COUNT; i += 1) {
    const angleRoll = nextRandom(next.rngState);
    const speedRoll = nextRandom(angleRoll.rngState);
    const angle = angleRoll.value * Math.PI * 2;
    const speed = PARTICLE_SPEED * (0.5 + speedRoll.value * 0.5);
    next = {
      ...next,
      rngState: speedRoll.rngState,
      nextId: next.nextId + 1,
      particles: [
        ...next.particles,
        {
          id: `p-${next.nextId}`,
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: PARTICLE_LIFE,
        },
      ],
    };
  }
  return next;
}

function findCollision(asteroids: readonly GameAsteroid[]): GameAsteroid | undefined {
  let hit: GameAsteroid | undefined;
  for (const asteroid of asteroids) {
    if (asteroid.y >= FIELD.collisionY && (hit === undefined || asteroid.y > hit.y)) {
      hit = asteroid;
    }
  }
  return hit;
}

export function stepGame(state: GameState, dt: number): StepResult {
  if (state.phase !== "playing" || dt <= 0) {
    return { state, events: [] };
  }

  const elapsed = state.elapsed + dt;
  const difficulty = deriveDifficulty(elapsed);
  let next: GameState = {
    ...state,
    elapsed,
    asteroids: moveAsteroids(state.asteroids, difficulty.fallSpeed, elapsed, dt),
  };

  let spawnTimer = state.spawnTimer - dt;
  while (spawnTimer <= 0) {
    if (next.asteroids.length < difficulty.maxConcurrent) {
      next = spawnAsteroid(next, difficulty);
    }
    spawnTimer += difficulty.spawnInterval;
  }

  next = {
    ...next,
    spawnTimer,
    bullets: moveBullets(next.bullets, dt),
    particles: moveParticles(next.particles, dt),
  };

  const hit = findCollision(next.asteroids);
  if (hit !== undefined) {
    return {
      state: { ...next, phase: "gameover" },
      events: [{ type: "collision", asteroidId: hit.id, word: hit.word }],
    };
  }

  return { state: next, events: [] };
}

export function typeKey(state: GameState, key: string): StepResult {
  if (state.phase !== "playing") {
    return { state, events: [] };
  }

  const result = applyKey(state.typing, state.asteroids, key);
  if (result.state === state.typing) {
    return { state, events: [] };
  }

  let next: GameState = { ...state, typing: result.state };
  const events: GameEvent[] = [];

  for (const shot of result.bullets) {
    const target = state.asteroids.find((asteroid) => asteroid.id === shot.asteroidId);
    if (target === undefined) {
      continue;
    }
    next = {
      ...next,
      nextId: next.nextId + 1,
      bullets: [
        ...next.bullets,
        {
          id: `b-${next.nextId}`,
          x: SHIP_X,
          y: FIELD.shipY,
          targetX: target.x,
          targetY: target.y,
        },
      ],
    };
    events.push({ type: "bullet", asteroidId: shot.asteroidId });
  }

  const destroyed = result.destroyed;
  if (destroyed !== null) {
    const asteroid = state.asteroids.find((candidate) => candidate.id === destroyed.asteroidId)!;
    const x = asteroid.x;
    const y = asteroid.y;
    next = burstParticles({ ...next, asteroids: next.asteroids.filter((a) => a.id !== destroyed.asteroidId) }, x, y);
    events.push({ type: "destroyed", asteroidId: destroyed.asteroidId, word: destroyed.word, x, y });
  }

  const typo = result.typo;
  if (typo !== null) {
    events.push({ type: "typo", asteroidId: typo.asteroidId, key: typo.key });
  }

  return { state: next, events };
}

export function getStats(state: GameState): Stats {
  return deriveStats(state.typing, state.elapsed);
}
