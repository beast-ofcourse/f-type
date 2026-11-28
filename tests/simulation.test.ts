import { describe, expect, it } from "vitest";
import {
  FIELD,
  createGame,
  getStats,
  pauseGame,
  restartGame,
  resumeGame,
  startGame,
  stepGame,
  type GameState,
  typeKey,
} from "../src/core/simulation";

function newGame(seed = 1): GameState {
  return createGame({ seed, words: ["cat", "dog", "sun", "moon"] });
}

function advance(state: GameState, steps: number): GameState {
  let current = state;
  for (let i = 0; i < steps; i += 1) {
    current = stepGame(current, 1 / 60).state;
  }
  return current;
}

function advanceKeepingAloft(state: GameState, steps: number): GameState {
  let current = state;
  for (let i = 0; i < steps; i += 1) {
    const next = stepGame(current, 1 / 60).state;
    current = { ...next, asteroids: next.asteroids.map((asteroid) => ({ ...asteroid, y: 0 })) };
  }
  return current;
}

function typed(state: GameState, keys: string): GameState {
  let current = state;
  for (const key of keys) {
    current = typeKey(current, key).state;
  }
  return current;
}

describe("phase lifecycle", () => {
  it("starts in ready with an empty field and no elapsed time", () => {
    const game = newGame();

    expect(game.phase).toBe("ready");
    expect(game.elapsed).toBe(0);
    expect(game.asteroids).toEqual([]);
    expect(game.bullets).toEqual([]);
    expect(game.particles).toEqual([]);
  });

  it("starts a ready game without advancing its clock", () => {
    const started = startGame(newGame());

    expect(started.phase).toBe("playing");
    expect(started.elapsed).toBe(0);
  });

  it("ignores start once the game is already playing", () => {
    const playing = startGame(newGame());

    expect(startGame(playing)).toBe(playing);
  });

  it("freezes the clock and all state while paused, then resumes", () => {
    const playing = advance(startGame(newGame()), 10);
    const paused = pauseGame(playing);

    expect(paused.phase).toBe("paused");
    expect(advance(paused, 300)).toBe(paused);
    expect(stepGame(paused, 1).state).toBe(paused);

    const resumed = resumeGame(paused);
    expect(resumed.phase).toBe("playing");
    expect(advance(resumed, 10).elapsed).toBeGreaterThan(paused.elapsed);
    expect(playing.elapsed).toBe(paused.elapsed);
  });

  it("ignores pause and resume in phases where they do not apply", () => {
    const ready = newGame();
    const playing = startGame(ready);
    const paused = pauseGame(playing);

    expect(pauseGame(ready)).toBe(ready);
    expect(resumeGame(ready)).toBe(ready);
    expect(resumeGame(playing)).toBe(playing);
    expect(pauseGame(paused)).toBe(paused);
  });

  it("restarts into a fresh playing run with the clock reset", () => {
    const played = advance(startGame(newGame()), 120);

    const restarted = restartGame(played);

    expect(restarted.phase).toBe("playing");
    expect(restarted.elapsed).toBe(0);
    expect(restarted.asteroids).toEqual([]);
    expect(restarted.bullets).toEqual([]);
    expect(restarted.particles).toEqual([]);
  });
});

describe("spawning and drift", () => {
  it("spawns from the current length band at the top of the field", () => {
    const game = createGame({ seed: 1, words: ["at", "cat", "dog", "elephant", "beautiful"] });
    const spawned = stepGame(startGame(game), 1 / 60).state;

    expect(spawned.asteroids).toHaveLength(1);
    expect(["cat", "dog"]).toContain(spawned.asteroids[0]?.word);
    expect(spawned.asteroids[0]?.y).toBeLessThan(5);
    expect(spawned.asteroids[0]?.x).toBeGreaterThan(0);
    expect(spawned.asteroids[0]?.x).toBeLessThan(FIELD.width);
    expect(spawned.asteroids[0]?.baseX).toBe(spawned.asteroids[0]?.x);
  });

  it("caps simultaneous asteroids at the difficulty limit", () => {
    const game = advanceKeepingAloft(startGame(newGame()), 3000);

    expect(game.asteroids).toHaveLength(8);
  });

  it("drifts asteroids downward with wobble and rotation", () => {
    const spawned = stepGame(startGame(newGame()), 1 / 60).state;
    const original = spawned.asteroids[0]!;

    const drifted = advance(spawned, 60).asteroids.find((a) => a.id === original.id)!;

    expect(drifted.y).toBeGreaterThan(original.y);
    expect(drifted.x).not.toBe(original.x);
    expect(drifted.rotation).toBeGreaterThan(original.rotation);
    expect(Math.abs(drifted.x - drifted.baseX)).toBeLessThan(10);
  });

  it("moves faster later in a run according to the difficulty curve", () => {
    const spawned = stepGame(startGame(newGame()), 1 / 60).state;
    const id = spawned.asteroids[0]!.id;

    function driftInOneStep(elapsed: number): number {
      const state = { ...spawned, elapsed };
      const before = state.asteroids[0]!.y;
      const after = stepGame(state, 1 / 60).state.asteroids.find((a) => a.id === id)!.y;
      return after - before;
    }

    expect(driftInOneStep(0)).toBeCloseTo(40 / 60, 2);
    expect(driftInOneStep(100)).toBeCloseTo(140 / 60, 2);
  });

  it("reproduces an identical run from the same seed", () => {
    const first = advance(startGame(newGame(42)), 600);
    const second = advance(startGame(newGame(42)), 600);

    expect(second).toEqual(first);
  });
});

describe("typing and effects", () => {
  function oneWordGame(): GameState {
    return stepGame(startGame(createGame({ seed: 1, words: ["cat"] })), 1 / 60).state;
  }

  it("fires a bullet at the locked asteroid for a correct letter", () => {
    const game = oneWordGame();
    const asteroid = game.asteroids[0]!;

    const result = typeKey(game, "c");

    expect(result.state.typing.lockedId).toBe(asteroid.id);
    expect(result.state.typing.typed).toBe(1);
    expect(result.events).toEqual([{ type: "bullet", asteroidId: asteroid.id }]);
    expect(result.state.bullets).toHaveLength(1);
    expect(result.state.bullets[0]).toMatchObject({
      x: FIELD.width / 2,
      y: FIELD.shipY,
      targetX: asteroid.x,
      targetY: asteroid.y,
    });
  });

  it("reports a typo without firing or disturbing the lock", () => {
    const game = oneWordGame();
    const id = game.asteroids[0]!.id;
    const locked = typeKey(game, "c");

    const result = typeKey(locked.state, "z");

    expect(result.events).toEqual([{ type: "typo", asteroidId: id, key: "z" }]);
    expect(result.state.bullets).toHaveLength(locked.state.bullets.length);
    expect(result.state.typing.lockedId).toBe(id);
    expect(result.state.typing.typed).toBe(1);
    expect(getStats(result.state).accuracy).toBe(0.5);
  });

  it("destroys the asteroid and emits particles when its word is completed", () => {
    const game = oneWordGame();
    const asteroid = game.asteroids[0]!;

    const result = typeKey(typed(game, "ca"), "t");

    expect(result.events).toContainEqual({
      type: "destroyed",
      asteroidId: asteroid.id,
      word: "cat",
      x: asteroid.x,
      y: asteroid.y,
    });
    expect(result.state.asteroids).toEqual([]);
    expect(result.state.particles).toHaveLength(8);
    expect(result.state.typing.score).toBe(80);
    expect(getStats(result.state).accuracy).toBe(1);
  });

  it("flies bullets to their target and expires them", () => {
    const fired = typeKey(oneWordGame(), "c").state;
    const bullet = fired.bullets[0]!;

    const moving = stepGame(fired, 1 / 60).state.bullets[0]!;

    expect(moving.y).toBeLessThan(bullet.y);
    expect(advance(fired, 120).bullets).toEqual([]);
  });

  it("decays destruction particles", () => {
    const destroyed = typeKey(typed(oneWordGame(), "ca"), "t").state;

    expect(advance(destroyed, 60).particles).toEqual([]);
  });

  it("ignores typing outside a playing run", () => {
    const ready = newGame();
    const result = typeKey(ready, "c");

    expect(result.state).toBe(ready);
    expect(result.events).toEqual([]);
  });
});

describe("collision", () => {
  it("ends the run once when the first asteroid reaches the collision line", () => {
    let game = startGame(createGame({ seed: 1, words: ["cat"] }));
    let collisionCount = 0;

    for (let i = 0; i < 1200; i += 1) {
      const result = stepGame(game, 1 / 60);
      collisionCount += result.events.filter((event) => event.type === "collision").length;
      game = result.state;
      if (game.phase === "gameover") {
        break;
      }
    }

    expect(game.phase).toBe("gameover");
    expect(collisionCount).toBe(1);
    expect(game.asteroids.some((asteroid) => asteroid.y >= FIELD.collisionY)).toBe(true);
    expect(stepGame(game, 1 / 60).events).toEqual([]);
    expect(stepGame(game, 1 / 60).state).toBe(game);

    const restarted = restartGame(game);
    expect(restarted.phase).toBe("playing");
    expect(restarted.elapsed).toBe(0);
    expect(restarted.asteroids).toEqual([]);
  });
});
