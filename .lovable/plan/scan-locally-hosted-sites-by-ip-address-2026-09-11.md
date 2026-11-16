# Scan locally hosted sites by IP address

Today the Generate page sends a link to our servers to read. Those servers sit outside your network, so an address like `http://192.168.1.50:3000` can never be reached. This adds a second path: your own browser reads the local pages, and only the extracted text is sent on to build the DPIA.

## What you get

- On the Generate page, entering an address that is on your own network (`192.168.x.x`, `10.x.x.x`, `172.16–31.x.x`, `localhost`, `127.0.0.1`, `*.local`, or any host with a port on those ranges) is detected automatically and marked "Local address — read from this browser".
- A "Pages to read" choice on every scan (1 page, 5 pages, or 10 pages), replacing the fixed depth. This applies to public links too.
- Reading a local address follows same-host links, lists the pages found with their titles and character counts, exactly as public scans do today.
- From there everything is unchanged: draft the assessment, controls, risk register, then save.

## Honest limitation and the fallback

Browsers deliberately restrict a page served over `https://` from reading `http://` addresses on a private network. So a local scan will succeed when:

- your local app is reachable over `https`, or
- your local app returns permissive cross-origin headers (many dev servers do), or
- you open the app from a local address yourself.

When the browser blocks it, we will not fail silently. The page will explain plainly what happened and offer two working routes in the same place:

- paste the page text into the existing text mode, or
- save the page (Ctrl+S) or print it to PDF and upload it — the file reader already handles HTML and PDF.

We will also show a copyable one-line command the user can run on their own machine to dump a page's text, ready to paste.

## Technical notes

- New `src/lib/crawl-shared.ts`: move the browser-safe helpers (`stripHtml`, `pageTitle`, `internalLinks`, `PRIORITY`) out of `dpia-engine.server.ts` so both sides use one implementation. The server file imports from it; no behaviour change to the public path.
- New `src/lib/local-crawl.ts` (browser-only, called from event handlers): `isLocalHost(url)` classifier and `crawlLocal({ url, depth })` that fetches with `mode: "cors"`, parses with `DOMParser`, walks same-host links up to depth, and returns the same `{ site, pages, text }` shape `crawlSiteCore` returns. Distinguishes `TypeError` (blocked/unreachable) from HTTP errors and throws a specific, plain-language message.
- `src/lib/generate.functions.ts` / `dpia-engine.server.ts`: `normalizeUrl` accepts and forwards the chosen depth; also reject private/loopback hosts server-side with a message pointing to the local mode (prevents SSRF against the hosting network).
- `src/routes/generate.tsx`: depth selector state; in `collectSource`, branch on `isLocalHost(url)` to call `crawlLocal` instead of the server fn; on a blocked local fetch, surface the fallback panel with the paste/upload guidance instead of a bare toast.
- Same source text flows into `draftAssessment`, so no change to AI prompts, saving, controls, risks, or exports.
