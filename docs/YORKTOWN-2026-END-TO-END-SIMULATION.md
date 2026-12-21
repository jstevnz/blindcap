# Yorktown 2026 end-to-end simulation

Result: PASS. No live records changed. No real emails sent. No blocking application defect found.

The test uses an isolated PGlite PostgreSQL-compatible database with production migrations, the same application handlers as the published backend, and rendered components. All 44 deployed backend source files (version 66) were compared with the local sources and matched. This is not live browser automation, a real Supabase Auth email exchange, or an inbox-deliverability test. Existing-account records are seeded as approved and verified, then the real invitation acceptance function establishes their event access.

## Scenario

- Twelve already-registered test tasters, including a synthetic Jeff Stevens site-owner identity marked blind.
- A separate synthetic Zoe Simulation Host receives and accepts hosting. No actual Zoe/Roxy account is modified.
- Existing 2021–2025 historical data is cloned into isolation. Actual profile IDs and addresses are not used; every email address is under example.test.
- The 2026 defaults use December 27, 4405 Yorktown Dr., McDonald, PA 15057, delivery before Christmas Eve and bourbon-only acknowledgment.
- Host and invitations: captures the host invitation, twelve successful participant invitations and one intentionally failed invitation attempt. Retry sends only the failed invitation.
- Preparation: verifies acceptance, bottle entry, mandatory bourbon acknowledgment, physical delivery confirmed by both taster and host paths, reloads, homepage next-step changes, shared blind status and host start restrictions.
- Pour preparation: one host-only readiness message when all acceptances and bottle entries are in; duplicate checks do not duplicate mail. Pour sheets are available before all physical deliveries finish. No bottle identities appear in the notice.
- Ice Breaker: twelve ballots, duplicate choice rejection, tied winners, host reveal, and Steve intentionally missing Pepsi to check the corresponding award.
- Bourbon: all twelve tasters submit in each 12 → 6 → 3 round. Edits replace open ballots, closed ballots reject edits, and duplicate ranks fail. A separate qualification-tie branch completes a blind runoff. Cups stay fixed. Earlier blind comparisons show all tasters; championship comparisons remain hidden until Reveal.
- Results: host-only full-field preview, then final reveal with twelve distinct places and scores within 0–100. Awards and personal records match their owners. Each taste profile includes all three rounds and 21 pour observations (12 + 6 + 3).
- Recap: preview and editing send nothing; selected Happy Hour and dinner details are included only after explicitly adding them to the draft. The host receives thanks by name. Winner, Swill, standings and comparisons with prior years are included. Private notes remain private. Confirmed sending captures twelve messages; another send does not duplicate them. The approved recap appears in the year’s shared history. Host-only history credits hosting, not tasting.
- Cleanup: deleting the simulated event removes its year, invitations, progress, notification rows, private notes and recap outbox. Prior historical records, series stats and the owner's earlier awards return exactly to baseline.

## Communications captured

| Message | Successful captures |
| --- | ---: |
| Host invitation | 1 |
| Participant invitations | 12 |
| Host pour-sheet readiness | 1 |
| Post-event recap | 12 |
| Total | 26 |

One additional invitation attempt intentionally received a simulated temporary failure, making 27 transport attempts. No request left the process. Per-round progress is communicated in the interface; extra round-by-round emails are not expected.

## Verification and artifacts

337 tests passed, including the new connected regression test; frontend/backend type checks and production build passed. This adds regression coverage and review artifacts only; no production behavior change was necessary.

Run `node --import tsx --test tests/yorktown-2026-complete-flow.test.ts` from the application root to regenerate:

- `work/yorktown-2026-full-simulation.html`: readable timeline, generated standings, and all 26 captured messages with design previews.
- `work/yorktown-2026-full-simulation.json`: machine-readable checks and simulated data.

All standings in these artifacts are simulated, not predictions or actual event results. The planned small live test remains useful for the actual sign-in session, mobile navigation and real mailbox path.
