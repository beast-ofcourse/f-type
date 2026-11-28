# 01: Project scaffold and quality gates

**What to build:** A developer can clone this empty workspace, install dependencies, run a type check, run tests, and produce a static production build with a single set of npm scripts. The project is Vite + strict TypeScript + Vitest with no framework, no backend, and no runtime configuration.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] A Vite + TypeScript project exists with strict type checking enabled and no `any` escapes
- [ ] `npm run typecheck`, `npm test`, and `npm run build` all pass from a clean install
- [ ] The production build is a self-contained static bundle with no external CDN requests
- [ ] An HTML entry point exists with a labelled root container suitable for a full-viewport canvas game
- [ ] Vitest is configured and a smoke test proves the harness works
