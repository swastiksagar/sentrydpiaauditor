# Scan the whole site: up to 500 pages, with pause, resume and a live counter

Today the page ceiling is 300, but scans usually stop far earlier: a fixed time budget cuts the crawl off, and "Continue scanning" is a manual button that restarts on the leftover addresses. There is also no way to see progress while it runs, or to pause it.

## What to change

1. **Raise the ceiling to 500 pages and actually use it.**
   - Time budgets raised so a large site can finish instead of being cut off mid-way.
   - Thorough (browser-rendered) scans get a larger budget still, since rendering is slower.
   - Local-network scans read several pages at once instead of strictly one at a time.

2. **Scanning continues automatically until the site is exhausted.**
   When a run ends with addresses still queued, the next batch starts on its own, up to 500 pages — no manual "Continue scanning" press.

3. **Live progress.**
   While scanning, the Generate page shows: pages read so far, addresses still queued, and the address currently being read, updating as each batch finishes.

4. **Pause, Resume and Stop.**
   - **Pause** finishes the batch in flight and holds; nothing is lost.
   - **Resume** picks up from the queued addresses, skipping everything already read.
   - **Stop** ends the scan and keeps everything collected so far, ready to generate the assessment.

5. **Continuation that doesn't redo work.**
   Already-read addresses are passed along and skipped; new pages merge with earlier ones with no duplicates. Discovery summary, skipped list and per-page notes are combined across runs.

## Technical notes

- `src/lib/dpia-engine.server.ts`: `MAX_PAGES = 500`; raise the normal and thorough deadlines; accept an optional `skipUrls` list so continuation runs skip visited pages; SSRF protections unchanged.
- `src/lib/local-crawl.ts`: `MAX_LOCAL_PAGES = 500`, batched reads (4–6 at a time), raised deadline, same skip list.
- `src/lib/collector-snippet.ts`: raise its own 300 cap to 500.
- `src/lib/generate.functions.ts`: pass `skipUrls` through the server function input.
- `src/routes/generate.tsx`: scan controller holding `status` (idle/scanning/paused/done), accumulated pages, queue and visited set; loop that issues one crawl call per batch and checks the pause flag between calls; progress line plus Pause/Resume/Stop buttons; default depth 500; the old "Continue scanning" button is replaced by this flow.
- Assessment generation still uses the merged text of all scanned pages, capped as today for the AI input size.

## Trade-offs

A 500-page scan can take several minutes; the live counter plus Pause/Stop keep it under the user's control. Progress updates arrive per batch (every few pages), not per single page. "Thorough scan" stays opt-in and remains the slowest option.
