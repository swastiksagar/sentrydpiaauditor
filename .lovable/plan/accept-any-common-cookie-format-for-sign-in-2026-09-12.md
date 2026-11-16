# Accept any common cookie format for sign-in

## What changes

The "Session cookie" option becomes a smart cookie importer that understands the formats people actually copy from their browser, then converts them into one clean cookie header for the scan.

### Accepted paste formats

1. **Cookie header** (current): `session=abc123; csrf=xyz`
2. **DevTools "Copy value" / single cookie**: `session=abc123`
3. **Browser extension export (EditThisCookie / Cookie-Editor JSON)**: a JSON array like `[{"name":"session","value":"abc","domain":".example.com"}, ...]`
4. **DevTools Network tab "Set-Cookie" lines**: full `Set-Cookie:` header lines with attributes (`Path=/; HttpOnly; Secure`) — attributes are stripped, only name/value kept
5. **Netscape cookie file lines** (from `curl`/export tools): domain, flag, path, secure, expiry, name, value — name/value extracted

### Behaviour

- A parser normalizes whichever format is pasted into a single `name=value; ...` cookie string before the crawl starts (in `src/lib/auth-crawl.ts` or a new `src/lib/cookie-parse.ts`, used by both the server crawler and the local in-browser crawler).
- If a JSON export includes `domain` fields, cookies that do not match the target site's host are dropped so the scan only sends cookies meant for that site.
- A small preview appears under the cookie box after pasting: "3 cookies detected: session, csrf, locale" so the user can confirm the paste worked before scanning.
- Empty or unparseable input shows a clear message ("Could not find any cookies in that text — paste a cookie string or a cookie export") instead of a generic sign-in failure.
- Login verification and crawl gating stay unchanged: a wrong/expired cookie still stops the scan.

### Files touched

- `src/lib/cookie-parse.ts` (new): format detection + normalization
- `src/lib/auth-crawl.ts`: accept the normalized string; update the hint text
- `src/lib/dpia-engine.server.ts`: parse before building the session
- `src/lib/local-crawl.ts`: same parsing for local scans
- `src/routes/generate.tsx`: cookie-format hint text + detected-cookies preview

## Notes

- Cookies are used only for that one scan and are never stored, same as today.
- HttpOnly cookies cannot be read by page scripts, but they CAN be copied by the user from DevTools, so pasting them here works fine.
