# 02: Committed word pool and refresh command

**What to build:** The game has a deterministic, offline word pool of common English words between three and eight letters, committed to the repository. A maintainer can deliberately regenerate it with one command. Malformed candidates are rejected through the shared rules seam.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] A committed word pool contains deduplicated, lowercase, alphabetic words of length three to eight drawn from a frequency-ordered common-English source
- [ ] A single refresh command regenerates the pool from that source; ordinary builds never make network requests
- [ ] Word filtering and validation are exposed through the pure rules seam and covered by tests (rejects spaces, hyphens, apostrophes, digits, non-ASCII, wrong lengths; deduplicates)
- [ ] Words can be selected by a requested length band, and each band contains usable words
