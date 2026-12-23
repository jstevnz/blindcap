# Restore the original championship field

New Bourbon Tasting events and unopened setup events use `roundFormat: three-round`. Existing started/completed events retain their recorded format. Yorktown Bourbon Night 2026 was verified to be in setup with twelve participants, no started timestamp and no round groups.

| Bottles | Round sizes |
| --- | --- |
| 2 | 2 → 2 |
| 3 | 3 → 2 |
| 4 | 4 → 2 |
| 5–6 | 5/6 → 3 → 2 |
| 7–8 | 7/8 → 4 → 2 |
| 9–10 | 9/10 → 5 → 3 |
| 11–12 | 11/12 → 6 → 3 |
| 13–14 | 13/14 → 7 → 4 |
| 15–16 | 15/16 → 8 → 4 |

Round 1 samples every bottle, using 1–5 profile ratings and Another Round/Pass. Intermediate rounds with four or more bottles retain Another Round/Pass; an intermediate three-bottle round uses unique ranks. The championship uses unique ranks and its existing occasion labels. Round 1 profile ratings carry forward for 20 points; decisions/ranks contribute up to 80.

Three-round competition bands are 0–33, 34–66, 67–100. Two-round bands are 0–49, 50–100. All finalists score strictly above earlier eliminations. Final rankings, tie handling and the lowest-overall Swill award follow existing rules. Cup numbers still randomize per round while scores remain attached to the bottle. The host-only announcement sheet remains in place.

Creation previews, home-page walkthrough/FAQ/sample results, welcome instructions, event rules and round guidance now describe the restored format. Menus, ballots, timers, private pour sheets, history, score explanations and recap data use the recorded plan.

The reviewed SQL at docs/sql/restore-three-round-format.sql changes only roundFormat and revision for eligible unopened events. It locks rows, preserves all remaining JSON exactly, and returns a preservation check. It leaves host/blind access, invitations, submitted bottles, drop-offs and any already-prepared Round 1 cup assignments intact. Running it again is a no-op. No schema/permission changes.

Validation: 386 tests passed, including full events for every size 2–16, disjoint score bands, legacy-format compatibility, SQL conversion exclusions/preservation, and isolated Yorktown 2026 invitations → acceptance → submission/drop-off → Ice Breaker → 12→6→3 → reveal → awards → edited recap. Website and backend TypeScript checks passed. Additional host/taster markup captures cover the three-round flow and responsive CSS. Actual browser/device rendering and real email inbox delivery were not exercised. No real emails sent by testing.
