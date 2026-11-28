# 04: Fixed-timestep simulation and entities

**What to build:** A headless, deterministic game simulation is playable end to end through the rules seam: words spawn and drift, the player locks and types them, bullets fly, words explode, and a collision ends the run. Simulation state is explicit and independent of frame rate.

**Blocked by:** 02, 03

**Status:** ready-for-agent

- [ ] A fixed-timestep accumulator drives updates independently of render frame rate
- [ ] Asteroids spawn at the top from the current length band, drift downward with slight wobble and rotation, and respect the concurrency cap
- [ ] Spawn rate and fall speed follow the derived difficulty curve continuously
- [ ] Bullets travel from the ship to their target; completing a word destroys it and emits particles
- [ ] Reaching the collision line ends the run exactly once, with no extra lives
- [ ] Game states (start, playing, paused, game over) have explicit transitions and frozen timers while paused
- [ ] Simulation behaviour is verified through tests of observable state transitions
