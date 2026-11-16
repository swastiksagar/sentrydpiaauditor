# Refine Generate and evidence accuracy

## What changes

- Reorganize the Generate page into a clear source panel, scan settings, and a visually distinct optional sign-in section.
- Align mode choices, page-scan choices, credential fields, and the main action consistently across desktop and mobile.
- Make sign-in status and scanned-page evidence easier to read without changing existing authentication methods.
- Strengthen assessment drafting so every claim is tied to scanned or uploaded evidence; unsupported details are marked for review rather than invented.
- Add a clear review notice explaining that generated DPIAs are evidence-based drafts and require human validation; no system can guarantee 100% accuracy from incomplete source material.

## Technical details

- Update `src/routes/generate.tsx` presentation and responsive classes only for the Generate/sign-in experience.
- Update the drafting instructions in `src/lib/dpia-engine.server.ts` to require conservative extraction, explicit gaps, and no unsupported claims.
- Preserve crawling, login verification, saving, and export behavior.
- Verify the page at desktop and mobile widths, then check current build and runtime signals.
