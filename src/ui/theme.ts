export const palette = {
  ground: "#070b10",
  field: "#0a1219",
  ink: "#eaf2f6",
  muted: "#8ba2b1",
  amber: "#ffb454",
  cyan: "#4ad7e8",
  coral: "#ff7a66",
  asteroidFill: "#14212b",
  asteroidLockedFill: "#1b2b34",
  asteroidStroke: "#3a5664",
  labelBackdrop: "#050a0f",
} as const;

export const layout = {
  narrowWidth: 720,
  topInset: 72,
  topInsetNarrow: 96,
  bottomInset: 20,
} as const;

const CSS_VARIABLES: Readonly<Record<string, string>> = {
  "--ground": palette.ground,
  "--field": palette.field,
  "--ink": palette.ink,
  "--muted": palette.muted,
  "--amber": palette.amber,
  "--cyan": palette.cyan,
  "--coral": palette.coral,
  "--field-top-inset": `${layout.topInset}px`,
  "--field-top-inset-narrow": `${layout.topInsetNarrow}px`,
  "--field-bottom-inset": `${layout.bottomInset}px`,
};

export function applyTheme(): void {
  for (const [name, value] of Object.entries(CSS_VARIABLES)) {
    document.documentElement.style.setProperty(name, value);
  }
}

export function withAlpha(color: string, alpha: number): string {
  const red = Number.parseInt(color.slice(1, 3), 16);
  const green = Number.parseInt(color.slice(3, 5), 16);
  const blue = Number.parseInt(color.slice(5, 7), 16);
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}
