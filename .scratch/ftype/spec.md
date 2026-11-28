# F-Type — Typing Game Spec

Status: ready-for-agent

## Problem Statement

I want to play a fast, replayable typing game in the browser where drifting word-asteroids are my targets and each correct keystroke fires a shot from my ship. This workspace is empty — there is no app, no build setup, and no agreed rules for how the game feels or works. Without a settled spec, an implementation would guess at targeting, difficulty, scoring, and failure behaviour, and the result would not be something I want to share by URL.

## Solution

An endless, single-player, keyboard-only browser game. Words fall as asteroids; typing the first letter of a word locks the most urgent matching target; each correct letter fires a bullet; completing the word destroys the asteroid. Mistakes break the combo but never lose the lock. One collision ends the run. Difficulty ramps smoothly with time, words are drawn from a bundled common-word pool with optional non-blocking API enrichment, and the whole thing ships as a static Vite + TypeScript + Canvas app deployed on Vercel.

## User Stories

1. As a player, I want to open the game in a browser and immediately see a clear start screen, so that I know I am in the right place.
2. As a player, I want to press Enter to begin, so that I can start without hunting for a button.
3. As a player, I want word-asteroids to enter from the top and drift downward, so that I have targets to shoot.
4. As a player, I want each asteroid to display its word legibly, so that I know what to type.
5. As a player, I want the first matching keystroke to lock a target automatically, so that I never have to manage a selection.
6. As a player, I want the closest-to-the-bottom matching word to lock when several words share a first letter, so that I defend against the most urgent threat.
7. As a player, I want a bullet to fire from my ship for every correct letter, so that typing physically feels like shooting.
8. As a player, I want the typed prefix of the locked word highlighted, so that I can see my progress at a glance.
9. As a player, I want the asteroid to explode when its word is complete, so that I get unambiguous confirmation of the kill.
10. As a player, I want the lock to survive a typo, so that I do not have to re-acquire my target after a slip.
11. As a player, I want a typo to flash an error and break my combo, so that mistakes have feedback without ending my flow.
12. As a player, I want to type lowercase letters only, so that the input model stays simple and predictable.
13. As a player, I want non-letter keys ignored, so that stray modifier or punctuation presses do not punish me.
14. As a player, I want a single collision to end the run, so that the game has real stakes.
15. As a player, I want a game-over screen showing score, WPM, accuracy, and best score, so that I can judge my run.
16. As a player, I want to press Enter to restart, so that I can immediately try again.
17. As a player, I want words to grow longer as time passes, so that the typing challenge escalates.
18. As a player, I want asteroids to fall faster as time passes, so that pressure increases.
19. As a player, I want spawns to become more frequent as time passes, so that the screen stays engaging.
20. As a player, I want a hard cap on simultaneous asteroids, so that words remain readable under pressure.
21. As a player, I want difficulty to rise continuously rather than in discrete waves, so that there are no jarring pauses.
22. As a player, I want points for each correct letter, so that fast typing pays off.
23. As a player, I want a bonus for completing a word, so that finishing a target matters.
24. As a player, I want a combo multiplier, so that sustained accuracy is rewarded.
25. As a player, I want my combo to reset on a typo, so that accuracy has weight.
26. As a player, I want score, combo, WPM, and accuracy visible during play, so that I can gauge my performance live.
27. As a player, I want my best score persisted locally, so that I have a long-term goal to beat.
28. As a player, I want P or Escape to pause, so that I can step away mid-run.
29. As a player, I want all motion, spawning, and timers frozen while paused, so that I lose no progress.
30. As a player, I want M to mute audio, so that I can play quietly.
31. As a player, I want browser defaults for Space and Backspace suppressed during play, so that typing never scrolls or navigates away.
32. As a player, I want common English words, so that I am not typing obscure or unpronounceable strings.
33. As a player, I want words between three and eight letters, so that they are typeable at speed.
34. As a player, I want the game to work with no network connection, so that it is always playable.
35. As a player, I want additional words fetched from an API when it is available, so that the pool feels varied across sessions.
36. As a player, I want API failures ignored silently, so that a slow or blocked service never delays or interrupts play.
37. As a player, I want a dark field with strong text contrast, so that words stay readable against the background.
38. As a player, I want typed letters in a distinct colour from untyped letters, so that progress is obvious.
39. As a player, I want the locked asteroid visibly marked, so that I know which word my keystrokes belong to.
40. As a player, I want particle bursts on destruction, so that kills feel satisfying.
41. As a player, I want brief, subtle screen shake on destruction, so that impacts have weight.
42. As a player, I want sound effects synthesized in the browser, so that there are no audio downloads.
43. As a player who prefers reduced motion, I want heavy motion effects disabled, so that I can play comfortably.
44. As a player on a smaller desktop window, I want the canvas to scale with the viewport, so that the game remains playable.
45. As a player using keyboard navigation, I want visible focus states and labelled controls on menus, so that I can operate them accessibly.
46. As a player, I want fonts and assets bundled locally, so that the game loads fast and makes no external requests.
47. As a developer, I want strict TypeScript, so that type errors are caught before runtime.
48. As a developer, I want game rules expressed as pure functions, so that they can be tested without a browser.
49. As a developer, I want a fixed-timestep update loop, so that behaviour is independent of display refresh rate.
50. As a developer, I want unit tests for lock resolution, key handling, scoring, statistics, and difficulty, so that regressions are caught early.
51. As a developer, I want unit tests for word filtering and validation, so that malformed external words cannot enter the pool.
52. As a maintainer, I want the word pool committed to the repository, so that builds are deterministic and offline.
53. As a maintainer, I want a deliberate word-refresh command, so that the pool can be updated without touching game code.
54. As a developer, I want a static production build, so that hosting is simple and cheap.
55. As a developer, I want the game deployed on Vercel, so that it is shareable by URL.
56. As a developer, I want no backend, environment variables, or serverless functions, so that there is no operational surface to maintain.

## Implementation Decisions

- **Architecture**: Vite with strict TypeScript, a single full-viewport canvas for simulation and rendering, and plain DOM/CSS for HUD and overlays. No UI framework, no backend, no runtime environment variables.
- **Update model**: fixed-timestep simulation accumulator with a separate render pass, so rules are deterministic and decoupled from frame rate.
- **Core rules module**: pure, stateless functions forming the single testable seam of the system. It owns lock resolution, key application, word normalization, scoring, statistics derivation, and difficulty derivation. Callers pass in explicit state and receive explicit results; the module performs no I/O.
- **Lock resolution**: when unlocked, the candidate is the active asteroid whose word begins with the pressed character and whose vertical position is lowest (closest to the collision line). When locked, only the next expected character of the locked word is accepted.
- **Key application result**: reports accepted progress, bullets emitted, destruction event, and typo event, so the caller can drive audio, particles, and HUD without re-deriving rules.
- **Mistake semantics**: a typo zeroes the combo and emits an error event but preserves both lock and typed progress.
- **Word normalization**: lowercase `a–z` only; any candidate containing spaces, hyphens, apostrophes, digits, or non-ASCII characters is discarded.
- **Word source**: a committed word pool generated once at build time from a frequency-ordered common-English list, filtered to three-to-eight-letter alphabetic words and deduplicated. A refresh command regenerates it explicitly; normal builds never depend on network access.
- **Optional enrichment**: at startup, a small number of parallel requests to a keyless, CORS-enabled random-word API using minimum and maximum length filters, each bounded by an abort timeout. Responses are validated with the same normalization rule and merged into the pool. All failures are ignored and never block game start.
- **Difficulty derivation**: continuous functions of elapsed time for fall speed and spawn interval, plus widening word-length bands over time and a fixed concurrency cap. No discrete waves or between-wave pauses.
- **Scoring**: letter points plus a completion bonus scaled by a combo multiplier that grows with consecutive completed words and resets on typo. WPM and accuracy are derived from accepted and rejected keystrokes over elapsed time.
- **Game states**: start menu, playing, paused, and game over, with explicit transitions wired to Enter, P/Escape, and M. Best score is persisted in local storage.
- **Rendering and feel**: rotating irregular asteroid shapes with centred word labels; distinct colour for typed prefix, untyped remainder, locked target, bullets, and errors; particle bursts, short screen shake, and WebAudio-synthesized effects. Reduced-motion preferences suppress heavy effects. Visual tokens, typography, and motion are decided by the implementing agent using the design-taste skills and are not open questions.
- **Accessibility and assets**: semantic labelled DOM for menus and HUD, visible focus rings, suppressed browser defaults for gameplay keys, locally bundled fonts, and no external asset requests.
- **Deployment**: Vercel with the Vite preset, a static build output, no custom domain, and no runtime configuration. The current Vercel connection defaults to a team scope that requires authorization before a project can be created.

## Testing Decisions

- **What makes a good test**: assert externally observable outcomes from inputs — which asteroid gets locked, what a keystroke produces, what score results, what difficulty values a given elapsed time yields, which candidate words survive validation. Tests never assert internal function calls, private state, or rendering details.
- **Seam**: one primary seam — the pure core rules API. It is the highest point at which all game behaviour is observable without a browser, so all rule tests pass through it. Word validation is exposed through that same seam rather than as a separate I/O-dependent seam.
- **Modules covered**: core rules (lock precedence, sticky lock, typo semantics, normalization, scoring, combo reset, statistics, difficulty bands, concurrency cap) and word preparation (filtering, deduplication, length bands, enrichment validation).
- **Not unit-tested**: canvas rendering, particle timing, audio synthesis, and the network fetch itself. These are verified by a real browser playthrough rather than mocked tests, because their observable behaviour is visual and temporal.
- **Prior art**: none. This is a greenfield workspace, so the Vitest convention and test layout will be established here rather than copied from an existing pattern.
- **Verification gates**: type check, unit tests, production build, then a manual browser run covering start, lock, completion, typo, pause, collision, restart, and API-unavailable play, with viewport checks at desktop and narrow widths.

## Out of Scope

- Touch or mobile input, and any phone-specific layout beyond graceful canvas scaling.
- Multiplayer, online leaderboards, accounts, authentication, or any backend service.
- More than one life, continues, checkpoints, or discrete wave/victory screens.
- Themed word packs, dictionary definitions, part-of-speech selection, or player-configurable word sources.
- API keys, paid APIs, or runtime dependence on any external service.
- Custom domains, DNS, preview-environment configuration, and non-Vercel deployment targets.
- Audio asset files, external fonts or CDNs, and a visual editor for themes.
- Localization, screen-reader narration of gameplay, and accessibility beyond labelled controls, focus states, and reduced-motion handling.

## Further Notes

- No issue tracker or triage-label vocabulary is configured in this workspace, so this document has not been published and carries no triage label. Run `/setup-matt-pocock-skills` to configure a tracker, then publish this spec and apply `ready-for-agent`.
- There is no domain glossary or ADR set in the workspace; terminology used here is the plain language from the agreed plan.
- The Vercel connection must be authorized for its default team scope before project creation; an authorization link will be surfaced at deploy time.
- All visual, typographic, colour, and motion decisions are owned by the implementing agent under the design-taste skills and require no further user input.
