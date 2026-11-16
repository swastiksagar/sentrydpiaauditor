# Sentry DPIA: cleanup, profiles, trash, full-site scan, email codes

Eight changes across look-and-feel, account handling, and scanning.

## 1. Solid white, simpler, easier-to-read UI

- Replace the frosted-glass look with solid white surfaces, light grey page background, and thin grey borders.
- Remove the animated colour blobs behind every page.
- Darken body text and secondary text so labels and small print are comfortably readable; slightly larger base text size.
- Keep one accent colour for buttons, links and active states; flatten heavy shadows and gradients.
- Applies everywhere: header, cards, forms, tables, assessment workspace, integrations, generate, sign-in.

## 2. Trash

- Deleting an assessment moves it to Trash instead of erasing it.
- New "Trash" view listing deleted assessments with date deleted, plus Restore and Delete permanently.
- Deleted assessments disappear from the register, counts and dashboards.

## 3. Per-assessment dashboard

- New "Dashboard" tab at the top of each assessment showing:
  - Status, workflow stage, and overall completion.
  - Questionnaire answered / controls completed / evidence count.
  - Inherent vs residual risk score with the risk matrix summary.
  - Top risks and recent activity.

## 4. Profile

- Account menu in the header (avatar + name) with Profile and Sign out.
- Profile page: change display name, upload/replace profile picture, see email and account created date.
- Pictures stored in a private avatars area; the header avatar updates immediately.

## 5. Generate: scan the whole site

- Replace the fixed 10-page cap with a full-site crawl that keeps following internal links until the site is exhausted.
- A safety ceiling (default 300 pages) and a live "scanned X pages" counter, with Stop to finish early with what was collected.
- Same behaviour for direct scans, local-network scans and the signed-in collector.

## 6. Email verification codes at sign-in

- Email sign-in switches to a one-time 6-digit code: enter email, receive a code by email, type it to sign in.
- Password sign-in stays available as an option; Google sign-in unchanged.
- Codes expire and can be resent after a short cooldown.

## Technical notes

- Tokens in `src/styles.css`: `--background` white/near-white, `--card` opaque, `--glass*` remapped to solid values so existing classes keep working; drop `animate-drift` usage in `Shell`/`GlassBackdrop`.
- Migration: `assessments.deleted_at timestamptz`, index, owner-scoped policies unchanged; all list queries filter `deleted_at is null`. Trash route `/trash`.
- Migration: `profiles.avatar_url`; private `avatars` storage bucket with owner-scoped policies; signed URLs for display.
- Crawl: raise/remove `slice(0, depth - 1)` caps in `dpia-engine.server.ts`, `local-crawl.ts`, `collector-snippet.ts`; switch to a visited-set BFS queue with `MAX_PAGES = 300` and progress callbacks.
- Auth: `supabase.auth.signInWithOtp({ email })` + `verifyOtp({ type: 'email' })` on `/auth`; email sign-in enabled via the Cloud auth tool.
