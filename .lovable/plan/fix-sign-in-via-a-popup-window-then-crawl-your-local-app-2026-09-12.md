# Fix: sign in via a popup window, then crawl your local app

## Why it fails today

The login popup works. The scan afterwards does not, because the browser will not let
this website read pages that live at a different address (your local app). That is a
browser security rule, not a bug in the login. A popup alone cannot get around it —
whoever reads the pages has to be running _inside_ your app's own page.

## What we build

A popup window that signs in **and does the reading itself**, then hands the results
back. Two paths, tried in order, both starting from the same button.

### Path 1 — popup with an attached reader (works when the popup can be scripted)

1. On the Generate page you press "Sign in and scan".
2. A real browser window opens on your local app's login page.
3. You type your username and password there and sign in as normal.
4. The page shows a small "Start scanning" bar. Press it once you are in.
5. The reader runs inside that window, walks the app's own pages with your live
   session up to the depth you picked, collects titles, headings, text, form fields,
   labels and table columns, and sends everything back to this tab.
6. The popup closes, the Generate page shows the pages captured, and the DPIA is drafted.

### Path 2 — fallback when the browser blocks scripting the popup

If the window cannot be driven from here (common with strict local apps), the popup
instead shows a one-line snippet with a copy button, plus a bookmark you can drag once
and reuse. You run it in the signed-in window; it collects the same data and copies a
bundle. You paste that bundle into the Generate page and the DPIA is drafted the same way.

Either way: no credentials are stored, nothing is installed, and your local app needs
no configuration change.

## Also changing

- Direct scanning is still attempted first — if your local app already allows it, the
  current one-step flow stays and no popup is needed.
- Blocked-read errors now explain the real cause in plain terms instead of implying
  wrong credentials.

## Technical notes

- `src/lib/collector-snippet.ts`: self-contained IIFE, same-origin BFS crawl reusing the
  extraction rules in `crawl-shared.ts`, depth and page caps, emits a versioned JSON
  bundle; delivered either via `postMessage` to the opener or via the clipboard.
- `src/lib/collected-bundle.ts`: Zod parse of an incoming bundle into `CrawledPage[]`,
  so the existing draft pipeline is untouched.
- `src/components/LoginWindow.tsx`: replace the iframe with `window.open`, poll
  `win.closed`, attempt `win.eval`/script injection for Path 1, catch the cross-origin
  `SecurityError` and switch to Path 2; `message` listener with strict origin check.
- `src/routes/generate.tsx`: "Sign in and scan" button, popup state, paste box for the
  fallback, page count, revised blocked/failed messaging.
- `src/lib/local-crawl.ts`: keep the direct attempt, distinguish a blocked read from a
  failed sign-in.
- No server change: `establishSession` keeps rejecting browser-only session auth.
