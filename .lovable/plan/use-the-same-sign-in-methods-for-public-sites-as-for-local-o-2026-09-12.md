# Use the same sign-in methods for public sites as for local ones

Today "Sign in myself" — where a window opens on the application's own login screen, you sign in normally, and the pages are then collected with your live session — is only offered for addresses on your own network. Public web addresses only get the automated options (username/password form, basic auth, token header, session cookie), which often fail on modern logins with JavaScript forms, CSRF tokens, one-time codes or SSO.

## What changes

- Every sign-in method is offered for every address. "Sign in myself" becomes available for public sites, and the pasted session cookie option stays available everywhere.
- Choosing "Sign in myself" on a public site behaves exactly as it does for a local app: a window opens on the login page, you sign in, press "Start scanning", and the pages collected in that signed-in window are used to write the draft. If the browser will not let this page drive the other window, the same copy-the-collector and paste-back fallback appears.
- The recommendation text adapts: "Sign in myself" is described as the most reliable option for any application with a real login, not only local ones.
- The green/red sign-in status banner, per-page tags, page counts and the "continue scanning" behaviour stay the same.

## What does not change

- Nothing scans private network addresses from the server — local addresses are still read from your own browser, public addresses are still read by Sentry unless you pick "Sign in myself".
- Credentials are never stored. In "Sign in myself" mode nothing is typed into Sentry at all.
- The server keeps rejecting browser-only session sign-in, so this cannot be used to make the server reach anywhere it should not.

## Technical notes

- `src/routes/generate.tsx`
  - Remove the `local` gate in `buildAuth()` for `kind: "session"` and the `local`-only filter on `AUTH_KINDS`, keeping every kind visible for both address types.
  - Drop the effect that forces `session` -> `form` when the address is not local; keep `session` as the default suggestion for any address once "this site requires a sign-in" is ticked.
  - In `collectSource()`, branch on `auth.kind === "session"` before the `isLocalHost` branch: in that mode always use the `LoginWindow` collector path and the existing `collectedBundleToCrawlResult` conversion, for local and public alike.
  - Update the hint copy under the sign-in section accordingly.
- `src/components/LoginWindow.tsx`: unchanged — `window.open` plus the injection/bookmarklet fallback already works for any origin.
- `src/lib/collector-snippet.ts`, `src/lib/collected-bundle.ts`, `src/lib/local-crawl.ts`, `src/lib/dpia-engine.server.ts`: unchanged.
