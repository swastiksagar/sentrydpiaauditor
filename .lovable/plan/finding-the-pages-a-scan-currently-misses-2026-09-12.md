# Finding the pages a scan currently misses

Today a scan reads a page's raw HTML and follows the links it finds, plus sitemap, robots and a few route names pulled out of the site's scripts. Pages that never appear as a plain link in that HTML — menus drawn by JavaScript, pages only reachable after clicking something, or sections behind a search box — stay invisible. Scans also stop after about a minute, so large sites get cut off mid-way.

## What to add

1. **Render pages like a real browser (biggest win).**
   For public sites, load each page through a rendering service so JavaScript-built menus, dashboards and tab contents exist before links are collected. Falls back to the current plain read if rendering is unavailable.

2. **Try well-known page names.**
   Probe a curated list of common paths (login, dashboard, settings, profile, admin, users, reports, billing, privacy, terms, api docs, health, etc.) and keep the ones that answer. Cheap, and it finds pages nothing links to.

3. **Keep mining scripts on every page, not just the first.**
   Route names are currently only read from the first page's scripts. Do it for each newly seen script bundle, and also read route names from inline scripts and embedded JSON state.

4. **Follow more than plain links.**
   Collect targets from buttons and elements carrying navigation data (data-href, data-url, onclick paths), form actions, iframes, and JSON API responses that list page slugs.

5. **Longer, resumable scanning.**
   Raise the time budget and, when the budget runs out with pages still queued, return a "continue scanning" state so the user can press once more and pick up exactly where it stopped instead of restarting.

6. **Show what was found but not read.**
   The result panel lists every discovered address with its outcome: read, empty, blocked, requires sign-in, or queued. The user can tick queued ones and rescan just those, or paste extra addresses (already supported) with the list visible next to the box.

7. **Signed-in local apps.**
   The in-browser collector gets the same treatment: it already runs inside the signed-in page, so it can read the live rendered menu, click-free route lists from the app's router, and follow them in-page.

## Technical notes

- `src/lib/crawl-shared.ts`: add `commonPathCandidates()`, widen `extraCandidates()` (data attributes, form actions, iframes, inline scripts, embedded JSON), and extract route literals from inline script bodies.
- `src/lib/dpia-engine.server.ts`: per-page script mining, probe common paths once per host, raise the deadline, and return `pending: string[]` plus a `resumeFrom` token in `CrawlResult` when the budget expires. Optional rendering step behind a feature check so the crawler degrades gracefully.
- `src/lib/local-crawl.ts` and `src/lib/collector-snippet.ts`: mirror the widened discovery and read the SPA router's route table when exposed on `window`.
- `src/routes/generate.tsx`: discovery table (address, outcome), "Continue scanning" button when pages are pending, rescan-selected action.
- Page cap stays at 300; private-network protection on the server stays unchanged.

## Trade-offs

Rendering pages is slower and needs an external rendering service, so it is opt-in per scan ("Thorough scan") rather than the default. Everything else adds only a few extra requests.
