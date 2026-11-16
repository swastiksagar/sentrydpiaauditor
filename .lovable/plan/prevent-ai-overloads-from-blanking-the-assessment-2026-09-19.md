# Prevent AI overloads from blanking the assessment

## Changes

- Keep retries limited to `429` and temporary server failures, honoring `Retry-After` with bounded exponential backoff.
- Stop launching every control-domain request at once; draft controls sequentially so one provider limit is not multiplied across concurrent requests.
- If a control domain remains busy, leave only that domain blank, continue creating the assessment, and show one readable warning after navigation.
- Preserve terminal provider errors exactly; do not switch models or providers for access denials, invalid requests, or unavailable endpoints.

## Technical details

- Update the shared AI request helper to parse safe provider messages and distinguish retryable overloads from terminal failures.
- Update the Generate save flow to serialize control drafting and retain failed-domain counts without throwing an uncaught server-function error.

## Verification

- Confirm the app builds.
- Exercise assessment creation with control drafting and verify progress updates without a blank screen.
- Confirm a simulated busy response produces a bounded retry and a recoverable warning.
