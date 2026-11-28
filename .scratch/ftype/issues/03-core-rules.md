# 03: Pure core rules

**What to build:** Every game rule is observable through one pure, stateless API that can be exercised without a browser: target locking, key application, scoring, statistics, difficulty, and word normalization. This is the single primary test seam for the whole project.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Lock resolution picks the lowest (most urgent) active asteroid among words starting with the pressed letter
- [ ] A locked target is sticky until its word is completed; only its next expected letter is accepted
- [ ] A correct letter emits one bullet event and advances progress; completing a word emits a destruction event
- [ ] A typo emits an error event, resets the combo, and preserves both lock and progress
- [ ] Only lowercase `a–z` input is accepted; other keys are ignored without penalty
- [ ] Scoring applies per-letter points plus a completion bonus scaled by a combo multiplier; stats derive WPM and accuracy
- [ ] Difficulty derives continuous fall speed, spawn interval, widening word-length bands, and a fixed concurrency cap from elapsed time
- [ ] All behaviours above are covered by tests that assert inputs-to-outputs only, with no rendering or I/O details
