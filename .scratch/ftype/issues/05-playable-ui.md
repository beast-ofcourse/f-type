# 05: Playable game with interface and feel

**What to build:** A person can open the game in a browser and play it: a full-viewport canvas shows rotating word-asteroids, a ship, bullets, explosions and a visible lock reticle; a minimal DOM HUD shows score, combo, WPM and accuracy; start, pause and game-over overlays work with the keyboard; sound and motion make hits feel satisfying; the best score persists locally.

**Blocked by:** 04

**Status:** ready-for-agent

- [ ] Canvas renders the simulation clearly: readable word labels, coloured typed prefix, locked-target marker, ship, bullets and particle bursts
- [ ] HUD shows live score, combo, WPM and accuracy; game-over shows final stats and the persisted best score
- [ ] Enter starts and restarts, P/Escape pauses and resumes, M mutes audio, and Space/Backspace browser defaults are suppressed during play
- [ ] Sound effects are synthesized in-browser with no audio assets
- [ ] Visual design follows the agreed direction: dark high-contrast field, no violet, locally bundled fonts, no external requests
- [ ] Reduced-motion preferences suppress screen shake and heavy particles
- [ ] Menus have labelled controls, visible focus states, and the canvas scales with the viewport
