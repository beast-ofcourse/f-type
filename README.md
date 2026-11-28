# F-Type

A keyboard-first typing game where words are asteroids. Type a word to lock the most urgent target, fire a shot with every correct letter, and destroy it before it crosses the defense line. One collision ends the run.

[Play it at f-type.vercel.app](https://f-type.vercel.app)

![F-Type gameplay](docs/screenshot.png)

## Controls

| Key | Action |
| --- | --- |
| `Enter` | Start a run / restart after game over |
| `a`–`z` | Type; the first matching letter locks the lowest matching asteroid |
| `Shift+P` or `Esc` | Pause / resume |
| `Shift+M` | Mute / unmute (the sound button works too) |
| `Backspace`, `Space` | Normal typing; browser defaults are suppressed during play |

Lowercase `p` and `m` are always typed as letters. The uppercase variants are reserved for pause and mute.

## Scoring

Each accepted letter scores 10 points; completing a word adds a 50-point bonus multiplied by the combo multiplier (`1 + 0.5 × streak`). A typo breaks the streak but keeps the current target and progress. Score, combo multiplier, WPM and accuracy are shown live, and the best score is kept in local storage.

## Development

```bash
npm install
npm run dev          # local dev server
npm run typecheck    # strict TypeScript
npm test             # Vitest
npm run build        # typecheck + static production build in dist/
```

`npm run refresh:words` regenerates the committed word pool from a frequency-ordered common-English list. Regular builds and gameplay never need the network. At startup the game optionally requests a few extra words from a public API; failures are ignored and never delay play.

## Architecture

- `src/core/rules.ts` — pure game rules and the project's single test seam
- `src/core/simulation.ts` — deterministic, fixed-timestep simulation with seedable RNG
- `src/core/wordPool.ts` and `src/assets/word-pool.json` — offline, committed word pool
- `src/enrichment.ts` — optional, abort-bounded API enrichment
- `src/ui/` — canvas renderer, HUD/overlays, keyboard mapping, audio, theme tokens
- `src/main.ts` — boot, fixed-timestep loop and DOM wiring

Rendering and rules are deliberately separate: the simulation can be tested in Node without a browser. The repository also contains `.scratch/ftype/` (spec and tickets) and `docs/agents/` (agent workflow configuration).

## Deployment

Static Vite build on Vercel. Vercel detects the framework and builds `dist/` automatically; there are no environment variables, serverless functions or custom domains.

## License

MIT — see [LICENSE](LICENSE).
