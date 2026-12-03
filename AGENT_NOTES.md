# Agent notes

Notes from the daily code-improvement agent (made with Claude). Newest entry first.
Each dated entry is used to rotate which repo gets worked on next.

## 2026-12-03

Focus: failure states and browsers that refuse to store data.

- Saving preferences, editions, clippings and the theme no longer throws when localStorage is full or blocked. "Print my edition" and "Keep this paper" explain the problem instead of silently doing nothing.
- A corrupt edition archive no longer crashes the reader.
- Headline downloads time out after 15 s, and the weather forecast after 10 s, with a readable message.
- The reader, shared papers and the live preview have a "Try again" button when headlines fail to load.
- The weather ear rejects malformed Open-Meteo responses instead of printing "NaN°".
- New unit tests: `tests/unit/storage.test.ts`, `tests/unit/sources.test.ts`, plus more in the weather and clippings tests. New browser tests cover blocked storage, the retry buttons and the theme toggle.

Local verification note: this sandbox can't reach fonts.googleapis.com, so `next build` ran with
`NEXT_FONT_GOOGLE_MOCKED_RESPONSES` (stand-in fonts, local only). CI builds with the real fonts.

Ideas for later:
- The shared-paper view and reader have the same sidebar layout; they could share a component.
- `PreviewPanel` keeps showing an old error while new topics load. Clearing the error when the topic list changes would help.
- The service worker's `cacheFirst` has no offline fallback when an uncached `/brand/` or static asset fails.
- `scripts/fetch-news.ts` could log a per-run summary of failed feeds in the Actions job summary.
- The e2e suite expects Chromium from `npx playwright install`. A note in the README for running it against a system Chrome (the default when not in CI) already exists; keep it current when Playwright is bumped.
