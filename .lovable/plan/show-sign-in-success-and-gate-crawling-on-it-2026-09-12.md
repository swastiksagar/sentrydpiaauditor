# Show sign-in success and gate crawling on it

## Goal

When someone enters sign-in details on the Generate page, Sentry should clearly say **whether the sign-in worked** — and only crawl the site after a successful sign-in. If the sign-in fails, crawling stops with a clear message instead of silently reading login screens.

## What changes

### 1. Verify the sign-in actually worked

- After signing in (form, basic, header, or cookie), Sentry re-reads the starting page with the new session.
- The sign-in counts as **successful** when the page comes back as real content (not a sign-in screen, not a 401/403).
- This check runs both for public sites (server crawl, `src/lib/dpia-engine.server.ts`) and for local/private addresses (browser crawl, `src/lib/local-crawl.ts`).

### 2. Crawl only after a successful sign-in

- If the verification fails, the crawl stops immediately — no pages are collected and no draft is generated.
- The user gets a plain message: the sign-in did not work, check the credentials or try another method (e.g. paste a session cookie).
- If no credentials were entered at all, behaviour stays exactly as it is today.

### 3. Show the sign-in status on the page

- A status line appears above the list of read pages once a scan finishes:
  - Green: "Signed in as expected — pages were read with your session."
  - Red: "Sign-in failed — nothing was crawled."
  - Grey: "No sign-in needed" when credentials were not provided.
- The existing per-page tags ("signed in" / "sign-in screen") stay as supporting detail.

### Technical notes

- `src/lib/auth-crawl.ts`: extend `CrawlResult` with a `loginStatus` field (`signed_in` | `failed` | `not_required`).
- `src/lib/dpia-engine.server.ts` (`crawlSiteCore`): after `establishSession`, fetch the base URL with the session; if it still looks like a login page or returns 401/403, return `loginStatus: "failed"` (and the existing login-wall stop handles the rest).
- `src/lib/local-crawl.ts` (`crawlLocal`): after `signInLocally`, verify with a credentialed re-fetch of the base page before queuing links.
- `src/routes/generate.tsx`: render the status banner from `loginStatus`; stop early with a clear error when it is `failed`.
- No credentials are stored — verification reuses the same in-memory session.

## Verification

- Typecheck and build pass.
- Browser check on the Generate page: correct credentials show the green "signed in" banner and crawled pages; wrong credentials show the red failure banner and nothing is crawled.
