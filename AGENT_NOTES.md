# Agent notes

Notes from the daily code-improvement agent (made with Claude). Newest entry first.
Each dated entry is used to rotate which repo gets worked on next.

## 2026-12-09

Focus: small correctness fixes, clearer failure messages, and the headline refresh's logging.

- Calendar reminder: the `.ics` download is no longer cancelled by revoking its URL immediately; text is escaped and long lines folded per RFC 5545.
- The live preview drops an old "Couldn't load headlines" error as soon as the topics change.
- `scripts/fetch-news.ts` downloads each fallback topic file from the live site once (not once per window), logs failed section and ticker feeds, and writes a failed-feed table to the Actions job summary (`GITHUB_STEP_SUMMARY`; no workflow change).
- Topic picker: the free-text box has an accessible label, and a status line explains the 12-topic limit.
- Weather ear: a cached forecast is only reused for the same place; a blocked location is explained; loading is announced.
- The "Install the app" button no longer throws if the browser withdraws its install prompt.
- New tests: `tests/unit/calendar.test.ts`, a per-place weather cache test, and browser tests for the reminder download, the preview error, the topic limit, blocked location and the install prompt.

Local verification note: same as 2026-12-03 (fonts mocked locally with `NEXT_FONT_GOOGLE_MOCKED_RESPONSES`). `fetch-news.ts` was exercised offline with a mocked `fetch` (no calls to Google News).

Ideas for later:
- The shared-paper view and reader have the same sidebar layout; they could share a component.
- The service worker's `cacheFirst` has no offline fallback when an uncached `/brand/` or static asset fails (it rejects inside `respondWith`).
- The weather ear's "Remove" link is 8 px text; a larger tap target would help.
- Scrapbook: the unclip animation's `.finished` promise can reject if the animation is cancelled; catch it and remove the clipping anyway.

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
