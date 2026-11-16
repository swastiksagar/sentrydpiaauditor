# Plan: Complete the status workflow — move back to Draft and Reject

The assessment page currently lets you move forward (Start → Submit for approval → Approve/Send back), but there is no way to send an assessment back to Draft, and "Reject" is only a quiet "Send back" action. This plan completes the loop.

## What you'll be able to do

Full two-way status flow on the assessment page:

- **In review** → new **Move back to draft** button (outline style, next to Submit for approval)
- **Awaiting approval** → rename **Send back** to **Reject** (danger/red styling) so the action is clear; keep **Approve** as-is
- **Rejected** → keep **Submit for approval** and also offer **Move back to draft**
- **Approved** → keep **Reopen for review**; optionally add **Move back to draft** if you want full control (included)

Every status change already records an activity entry and fires workflow automation, so no extra plumbing is needed.

## Register page status dropdown

The register already has a status selector per card — verify it includes all five states (Draft, In review, Awaiting approval, Approved, Rejected) so an assessment can be moved to Draft or Rejected from the register too, matching the detail page.

## Technical details

- File: `src/routes/assessments.$id.tsx` — add the new buttons using the existing `setStatus.mutate("draft" | "rejected")` mutation (no backend change needed; statuses already exist).
- File: `src/routes/register.tsx` — confirm the status dropdown lists all statuses.
- Verify: typecheck + build, screenshot the action bar in each status.
