# Crawl sites that need a sign-in

Today the Generate page can only read pages that are open to anyone. Anything behind a login returns the login screen, so the assessment is drafted from almost no content. This adds an optional "This site needs a sign-in" section to the link mode, so Sentry can log in first and then read the real pages.

## What you get

- A checkbox under the address field: **This site requires a sign-in**.
- When ticked, you choose how the site signs people in:
  - **Username and password form** — the usual login page. You give the login page address (defaults to the one detected), the username and the password.
  - **Basic authentication** — the browser-style username/password pop-up.
  - **Token or API header** — a header name and value (for example `Authorization: Bearer …`).
  - **Session cookie** — paste a cookie string copied from your own signed-in browser session.
- Sentry signs in once, keeps the session for the whole crawl, and reads every page as a signed-in user. Local addresses keep working the same way, signed in from your own browser.
- After the scan you see which pages were read, plus a clear warning if the pages read still look like a login screen — so you never get an assessment drafted from an empty shell.
- Credentials are used for that one scan only. They are never saved to the database and never appear in the saved assessment or activity log.

## More accurate assessments

- Login-wall detection: if a read page looks like a sign-in page (password field, "sign in" title, redirect back to login), that page is flagged and excluded from the material, and the page list shows it.
- The scan collects more of the signal that matters behind a login: form field names and labels, table headings, and page headings are kept alongside the body text, so the draft can name the actual personal data fields the app collects rather than guessing.
- The material handed to the drafting step is labelled per page (URL, title, whether it was authenticated), and the drafting prompt is told to only state what the material supports and to mark anything else as a gap.
- If the whole scan produced only login screens, the Analyse step stops with a plain message and the paste/upload fallback instead of drafting a vague assessment.

## Technical notes

- `src/lib/crawl-shared.ts`: add `looksLikeLoginPage(html)` and `extractSignals(html)` (form input names/labels, table headers, headings) used by both crawl paths.
- New `src/lib/auth-crawl.ts` types shared by client and server: `CrawlAuth = { kind: "none" | "form" | "basic" | "header" | "cookie", ... }`.
- `src/lib/dpia-engine.server.ts`:
  - `readPage` accepts a session (cookie jar string + extra headers) and returns `Set-Cookie` values so the jar carries across the crawl.
  - New `establishSession(auth, baseUrl)`: for `form`, GET the login page, parse the first form containing a password field, map username/password onto its field names (carrying hidden fields such as CSRF tokens), POST with `redirect: "manual"`, and collect cookies; for `basic`, build the `Authorization: Basic` header; for `header`/`cookie`, pass through verbatim.
  - `crawlSiteCore` takes the session and applies it to every request; each page records `authenticated` and `login_wall` flags.
  - Auth failure throws a specific message ("the sign-in did not succeed — check the username and password, or use a session cookie instead").
- `src/lib/generate.functions.ts`: `crawlSite` input gains an optional `auth` object; credentials only live in the request body and are never logged or persisted.
- `src/lib/local-crawl.ts`: `crawlLocal` gains the same `auth` argument — `basic`/`header` set request headers, `form` posts the login form with `credentials: "include"`, `cookie` is not settable cross-origin from the browser so that option is hidden for local addresses with an explanation.
- `src/routes/generate.tsx`: auth section state (kind, login URL, username, password, header name/value, cookie), passed into both crawl paths; page list shows a "login screen" tag; new error panel when every page hit a login wall. Password fields use `type="password"` and are cleared after a successful save.
- `draftAssessmentCore` prompt gains the instruction to distinguish observed fields from assumptions; no schema or storage changes, so saving, controls, risks and exports are untouched.
