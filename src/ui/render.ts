import { FIELD, type GameState } from "../core/simulation";

export interface FrameOptions {
  readonly reducedMotion: boolean;
  readonly errorFlash: number;
  readonly shake: number;
  readonly time: number;
}

export interface Renderer {
  resize(): void;
  render(state: GameState, options: FrameOptions): void;
}

interface Point {
  readonly x: number;
  readonly y: number;
}

interface Star extends Point {
  readonly radius: number;
}

export interface LabelRun {
  readonly text: string;
  readonly typed: boolean;
}

const COLORS = {
  ground: "#070b10",
  field: "#0a1219",
  ink: "#eaf2f6",
  muted: "#8ba2b1",
  amber: "#ffb454",
  cyan: "#4ad7e8",
  coral: "#ff7a66",
} as const;

const MONO = '"F-Type Mono", monospace';
const LABEL_FONT = `600 17px ${MONO}`;

function hash(value: string): number {
  let result = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    result = Math.imul(result ^ value.charCodeAt(index), 16777619);
  }
  return result >>> 0;
}

function asteroidVertices(id: string, radius: number): readonly Point[] {
  let seed = hash(id);
  const count = 11;
  const vertices: Point[] = [];
  for (let index = 0; index < count; index += 1) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const jitter = 0.74 + (seed / 4294967296) * 0.34;
    const angle = (index / count) * Math.PI * 2;
    vertices.push({ x: Math.cos(angle) * radius * jitter, y: Math.sin(angle) * radius * jitter });
  }
  return vertices;
}

export function labelRuns(word: string, typed: number): readonly LabelRun[] {
  const count = Math.max(0, Math.min(word.length, typed));
  if (word.length === 0) return [];
  if (count === 0) return [{ text: word, typed: false }];
  if (count === word.length) return [{ text: word, typed: true }];
  return [
    { text: word.slice(0, count), typed: true },
    { text: word.slice(count), typed: false },
  ];
}

const stars: readonly Star[] = Array.from({ length: 48 }, (_, index) => {
  const value = hash(`star-${index}`);
  return {
    x: value % FIELD.width,
    y: (value >>> 10) % FIELD.collisionY,
    radius: 0.5 + ((value >>> 20) % 100) / 220,
  };
});

function drawBackdrop(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = COLORS.field;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  ctx.strokeStyle = "rgba(139, 162, 177, 0.045)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 80; x < FIELD.width; x += 80) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, FIELD.height);
  }
  for (let y = 60; y < FIELD.height; y += 60) {
    ctx.moveTo(0, y);
    ctx.lineTo(FIELD.width, y);
  }
  ctx.stroke();

  ctx.fillStyle = "rgba(234, 242, 246, 0.16)";
  for (const star of stars) {
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.setLineDash([8, 12]);
  ctx.strokeStyle = "rgba(74, 215, 232, 0.24)";
  ctx.beginPath();
  ctx.moveTo(0, FIELD.collisionY);
  ctx.lineTo(FIELD.width, FIELD.collisionY);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = "rgba(139, 162, 177, 0.5)";
  ctx.font = `10px ${MONO}`;
  ctx.textAlign = "right";
  ctx.textBaseline = "bottom";
  ctx.fillText("defense line", FIELD.width - 12, FIELD.collisionY - 8);
}

function drawAsteroid(ctx: CanvasRenderingContext2D, asteroid: GameState["asteroids"][number], locked: boolean): void {
  const radius = 20 + asteroid.word.length * 1.7;
  const vertices = asteroidVertices(asteroid.id, radius);

  ctx.save();
  ctx.translate(asteroid.x, asteroid.y);
  ctx.rotate(asteroid.rotation);
  ctx.beginPath();
  vertices.forEach((vertex, index) => {
    if (index === 0) ctx.moveTo(vertex.x, vertex.y);
    else ctx.lineTo(vertex.x, vertex.y);
  });
  ctx.closePath();
  ctx.fillStyle = locked ? "#1b2b34" : "#14212b";
  ctx.fill();
  ctx.strokeStyle = locked ? COLORS.amber : "#3a5664";
  ctx.lineWidth = locked ? 1.8 : 1.2;
  ctx.stroke();

  ctx.strokeStyle = "rgba(139, 162, 177, 0.16)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let index = 0; index < vertices.length; index += 3) {
    const vertex = vertices[index]!;
    ctx.moveTo(0, 0);
    ctx.lineTo(vertex.x, vertex.y);
  }
  ctx.stroke();
  ctx.restore();

  if (!locked) return;
  const reach = radius + 13;
  const arm = 11;
  ctx.strokeStyle = COLORS.amber;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const sideX of [-1, 1]) {
    for (const sideY of [-1, 1]) {
      const x = asteroid.x + sideX * reach;
      const y = asteroid.y + sideY * reach;
      ctx.moveTo(x - sideX * arm, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y - sideY * arm);
    }
  }
  ctx.stroke();
  ctx.fillStyle = COLORS.amber;
  ctx.font = `10px ${MONO}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillText("locked", asteroid.x, asteroid.y - reach - 6);
}

function drawWord(ctx: CanvasRenderingContext2D, asteroid: GameState["asteroids"][number], typed: number): void {
  ctx.font = LABEL_FONT;
  const width = ctx.measureText(asteroid.word).width;
  const left = asteroid.x - width / 2;

  ctx.fillStyle = "rgba(5, 10, 15, 0.92)";
  ctx.strokeStyle = asteroid.y > 480 ? "rgba(255, 122, 102, 0.4)" : "rgba(139, 162, 177, 0.18)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(left - 9, asteroid.y - 14, width + 18, 28, 3);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  let x = left;
  for (const run of labelRuns(asteroid.word, typed)) {
    ctx.fillStyle = run.typed ? COLORS.amber : COLORS.ink;
    ctx.fillText(run.text, x, asteroid.y + 0.5);
    x += ctx.measureText(run.text).width;
  }
}

function drawShip(ctx: CanvasRenderingContext2D, options: FrameOptions): void {
  const x = FIELD.width / 2;
  const y = FIELD.shipY;
  const flame = options.reducedMotion ? 8 : 6 + Math.sin(options.time * 14) * 2;

  ctx.save();
  ctx.strokeStyle = COLORS.cyan;
  ctx.fillStyle = "rgba(74, 215, 232, 0.1)";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x, y - 16);
  ctx.lineTo(x + 14, y + 12);
  ctx.lineTo(x, y + 5);
  ctx.lineTo(x - 14, y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x - 4, y + 12);
  ctx.lineTo(x, y + 12 + flame);
  ctx.lineTo(x + 4, y + 12);
  ctx.stroke();
  ctx.restore();
}

function drawBullets(ctx: CanvasRenderingContext2D, state: GameState): void {
  ctx.strokeStyle = COLORS.cyan;
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  for (const bullet of state.bullets) {
    const dx = bullet.targetX - bullet.x;
    const dy = bullet.targetY - bullet.y;
    const distance = Math.hypot(dx, dy) || 1;
    const tail = 20 / distance;
    ctx.beginPath();
    ctx.moveTo(bullet.x, bullet.y);
    ctx.lineTo(bullet.x - dx * tail, bullet.y - dy * tail);
    ctx.stroke();
    ctx.fillStyle = COLORS.ink;
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawParticles(ctx: CanvasRenderingContext2D, state: GameState, reducedMotion: boolean): void {
  const limit = reducedMotion ? Math.min(3, state.particles.length) : state.particles.length;
  for (let index = 0; index < limit; index += 1) {
    const particle = state.particles[index]!;
    ctx.globalAlpha = Math.min(1, particle.life / 0.4);
    ctx.fillStyle = index % 3 === 0 ? COLORS.amber : COLORS.coral;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function createRenderer(canvas: HTMLCanvasElement): Renderer {
  const context = canvas.getContext("2d");
  if (context === null) throw new Error("Canvas 2D context unavailable");
  const ctx: CanvasRenderingContext2D = context;

  let width = 0;
  let height = 0;
  let dpr = 1;

  function resize(): void {
    const rect = canvas.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
  }

  function render(state: GameState, options: FrameOptions): void {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = COLORS.ground;
    ctx.fillRect(0, 0, width, height);

    const topInset = width <= 720 ? 96 : 72;
    const bottomInset = 36;
    const availableHeight = Math.max(1, height - topInset - bottomInset);
    const scale = Math.min(width / FIELD.width, availableHeight / FIELD.height);
    const offsetX = (width - FIELD.width * scale) / 2;
    const offsetY = topInset + (availableHeight - FIELD.height * scale) / 2;
    const shakeX = options.reducedMotion ? 0 : Math.sin(options.time * 97) * options.shake;
    const shakeY = options.reducedMotion ? 0 : Math.cos(options.time * 131) * options.shake * 0.6;

    ctx.save();
    ctx.translate(offsetX + shakeX, offsetY + shakeY);
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.rect(0, 0, FIELD.width, FIELD.height);
    ctx.clip();

    drawBackdrop(ctx);
    const lockedId = state.typing.lockedId;
    for (const asteroid of state.asteroids) {
      drawAsteroid(ctx, asteroid, asteroid.id === lockedId);
    }
    for (const asteroid of state.asteroids) {
      drawWord(ctx, asteroid, asteroid.id === lockedId ? state.typing.typed : 0);
    }
    drawBullets(ctx, state);
    drawShip(ctx, options);
    drawParticles(ctx, state, options.reducedMotion);
    ctx.restore();

    if (options.errorFlash > 0) {
      ctx.strokeStyle = `rgba(255, 122, 102, ${Math.min(0.55, options.errorFlash * 3)})`;
      ctx.lineWidth = 3;
      ctx.strokeRect(1.5, 1.5, width - 3, height - 3);
    }
  }

  return { resize, render };
}
