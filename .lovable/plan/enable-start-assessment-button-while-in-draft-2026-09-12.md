# Enable "Start assessment" button while in Draft

## Goal

When an assessment is in `draft` status, the user should be able to click the **Start assessment** button even if required scoping fields are still empty. The button currently disables itself until purpose and data categories are filled.

## What will change

- In `src/routes/assessments.$id.tsx`, remove the `disabled={outstanding.length > 0}` guard from the **Start assessment** button that appears when `record.status === "draft"`.
- Keep the outstanding-check notice and workflow stepper so users still see what is recommended before moving forward.
- The button will continue to transition the assessment from `draft` to `in_review` on click.

## Verification

- TypeScript check passes.
- Open a draft assessment and confirm the **Start assessment** button is clickable even when purpose/data categories are empty.
- Clicking it moves the assessment to "In review" and logs the status change.
