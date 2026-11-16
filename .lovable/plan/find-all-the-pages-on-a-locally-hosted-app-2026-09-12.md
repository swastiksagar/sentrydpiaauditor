# Find all the pages on a locally hosted app

Your scan stopped at 3 pages even though the app has 9. The page limit is not the cause — "Whole site" already allows up to 300. The scanner only follows plain links it can see in the raw page it downloads, so it misses pages that are:

- drawn by the app after it loads (typical for modern single-page apps, where the menu links only exist once JavaScript runs),
- reachable only from a menu that appears after sign-in,
- skipped because the downloaded page came back nearly empty (under 200 characters of text), which is exactly what a single-page app returns.

## What will change

1. **Wider page discovery.** Before crawling, also look at `sitemap.xml`, `robots.txt`, and the app's JavaScript bundles for route paths (`/settings`, `/users`, and similar), plus form targets and menu data embedded in the page. These candidates get added to the queue alongside normal links.
2. **Stop discarding near-empty pages.** Pages that come back as an app shell are currently dropped silently. They will be kept as "found, little text" so the count is honest and any signals on them (form fields, headings) still feed the assessment.
3. **A scan report you can read.** After a scan, the page list gets a short summary: pages read, pages found but unreadable, and the reason for each (blocked by the browser, error code, empty). So a 3-of-9 result is visible and explainable instead of silent.
4. **Manual page list.** An optional "Also scan these pages" box on the Generate page where you can paste extra paths (one per line, e.g. `/dashboard`, `/users`). These are crawled with the same session as the rest — the reliable route for apps whose menu is drawn entirely in JavaScript.
5. Same treatment for the in-browser collector used after you sign in yourself, so it discovers routes the same way.

## Technical notes

- `src/lib/crawl-shared.ts`: add `extraCandidates(html, base)` (form actions, `data-href`, JSON route strings) and `parseSitemap(xml)`; keep `internalLinks` behaviour unchanged.
- `src/lib/local-crawl.ts` and `src/lib/dpia-engine.server.ts`: seed the queue from `sitemap.xml` / `robots.txt` and from same-host `<script src>` bundles scanned for `"/path"` literals; drop the `text.length < 200` skip in favour of recording the page with a `note` field; record a `skipped: { url, reason }[]` on `CrawlResult`.
- `src/lib/auth-crawl.ts`: extend `CrawlResult`/`CrawledPage` with `note` and add `skipped`.
- `src/lib/collector-snippet.ts`: same route-literal and sitemap seeding inside the injected collector; raise nothing else.
- `src/routes/generate.tsx`: extra-paths textarea (passed as `extraPaths: string[]` through `crawlLocal` and the `crawl` server fn), and a scan summary block listing read vs skipped pages with reasons.
- Server-side private-host rejection and all existing sign-in modes stay as they are.
