# 06: Optional enrichment and verification pass

**What to build:** The game gains extra words from a live source when available without ever depending on it, and the whole experience is verified in a real browser at desktop and narrow widths.

**Blocked by:** 05

**Status:** ready-for-agent

- [ ] At startup a small number of parallel, keyless, CORS-enabled requests request words with length filters, each bounded by an abort timeout
- [ ] Responses are validated through the same seam and merged; all failures are ignored silently and never delay the start
- [ ] A browser playthrough covers start, lock, completion, typo, pause, collision, restart, and play with the API unavailable
- [ ] Viewport checks at desktop and narrow widths show no overflow, overlap, or unreadable words
- [ ] Type check, tests, and production build all pass together
