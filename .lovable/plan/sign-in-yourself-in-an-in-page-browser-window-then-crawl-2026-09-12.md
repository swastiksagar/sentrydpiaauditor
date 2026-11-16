# Sign in yourself in an in-page browser window, then crawl

## The short answer to your question

For a locally hosted app, the most reliable sign-in method is **not** for us to guess your login form. It is to let _you_ sign in, and then read the app with that same live session. Guessing form fields breaks on modern apps (JavaScript logins, CSRF tokens, one-time codes, SSO), which is exactly why the automated username/password path keeps mis-reporting success or failure.

## What you will see on the Generate page

1. You type the local address, e.g. `http://192.168.1.50:3000`.
2. A new option appears: **Sign in myself (recommended for local apps)**.
3. A window opens _inside the page_ — a framed browser panel with the address shown along the top, your app's login screen loaded inside it, and buttons below. You stay on the Generate page and can clearly watch the login happen.
4. You sign in exactly as you normally would — password, 2FA, SSO, anything.
5. Below the panel: **I'm signed in — start scanning**.
6. We check the session first. If the app still shows a login screen, you get a red **Still signed out** message and nothing is crawled.
7. If the session works, the banner turns green — **Signed in successfully** — the panel closes, and crawling starts immediately with that session, producing the real assessment data from the pages behind the login.

If your app refuses to display inside another page (some apps block framing), the panel detects it and offers the same flow in a separate browser window instead, with the same confirm button.

The existing username/password, token and cookie options stay available as fallbacks.

## Why this works where the current method fails

The login window and the crawl both run inside your own browser on your own machine, so the app's session cookie is already attached to every request we make. There is no password handling, no form guessing, and no false "signed in" result — the verification reads an actual protected page before anything is queued.

## Honest limitation

Your local app must allow the page to read it across origins (CORS), the same requirement the current local scan already has. If it doesn't, the sign-in window still helps you confirm the login, but the read will be blocked and we will show the existing guidance: paste the page text or upload an export instead. If your local app is plain `http://` while this app is `https://`, the browser may also block both the frame and the read — we detect that and say so plainly rather than reporting a silent failure.

## Technical notes

- `src/lib/auth-crawl.ts`: extend `CrawlAuth` with `{ kind: "session"; loginUrl?: string }` and add it to `AUTH_KINDS` (browser-only).
- `src/components/LoginWindow.tsx` (new): in-page framed browser panel — address strip, `<iframe src={loginUrl}>` sandboxed with `allow-same-origin allow-forms allow-scripts`, load-failure/X-Frame-Options detection with a `window.open` fallback, Cancel and "I'm signed in" actions.
- `src/lib/local-crawl.ts`: handle the `session` mode — skip form submission entirely, verify by fetching the base URL with `credentials: "include"` and running the existing `looksLikeLoginPage` / `hasLoginSuccessEvidence` checks before any link is queued, then reuse the current crawl loop unchanged.
- `src/routes/generate.tsx`: show the login window for local addresses, wire the confirm button into the existing crawl call, reuse the green/red/grey `LoginStatus` banner and per-page badges.
- `src/lib/dpia-engine.server.ts`: reject a `session` auth arriving server-side with a clear error; no other change.
- No credentials are ever typed into or stored by Sentry DPIA in this mode.
