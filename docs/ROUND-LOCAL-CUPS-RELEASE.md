# Randomized cups per round, unchanged bourbon scoring

New Bourbon Tasting events and series editions use `cupNumbering: round`. Setup events adopt this mode when opened through the backend. Started and completed legacy events keep their recorded numbering policy and history; their state is not rewritten.

Normal rounds generate and persist fresh bottle-to-cup permutations numbered 1 through the number of bottles in that round (12 → 6 → 3 in the twelve-bottle format). Randomization may give a bottle the same number again. Existing per-flight anonymous IDs remain distinct between rounds. Tasters cannot submit an earlier round's alias into a later ballot. Tie-breaks within a round retain that round's cup mapping.

Scoring, advancement and awards remain tied to stable internal bottle IDs. Round 1 ratings continue to be copied server-side by bottle ID into later ballots. No scoring formula, round weights, advancement bands, taste-profile method or historical results are changed.

Round 1 advance preparation remains stable across edits, withdrawal and replacement. Removing someone after pours are prepared still leaves gaps instead of renumbering other prepared cups. Replacements still get an explicit free cup and empty/refill instruction. Normal later rounds always receive a newly numbered sheet. Host guidance and pour-ready emails explain using the new sheet and emptying/replacing prior pours.

Between-round recaps retain that round's blind cup numbers; public Reveal joins each saved round to its bottle and owner. Final overall standings, awards, host preview, personal bottle summary, series standings and homepage sample omit an overall cup number. Per-round cup mappings remain available in round recaps and the expanded score breakdown. Existing fixed-cup metadata remains preserved for legacy interoperability.

## Checks

369 tests pass. Added complete 2–16 bottle tournaments checking 1..N permutations, persisted mappings, immutable prior rounds, per-round public aliases, final mappings and tie-break numbering. Paired identical ballots in fixed versus randomized formats produce identical scores, advancement, winner and Swill for all fifteen supported field sizes. Later profile ratings match the original bottle's Round 1 values.

The connected twelve-taster simulation now uses the production-created round-local policy and completes invitations, acceptance, submission/drop-off, Ice Breaker, 12 → 6 → 3 rounds, a qualification tie branch, Reveal, awards/history and captured recap delivery. Pre-start contingency fixtures also use the new policy. Legacy fixed-cup tests remain to guard recorded older events.

Both TypeScript checks pass. The local Next.js native build cannot load its compiler under the current Mac runtime; a hosted preview build must pass before production publication. No live event scoring, real email delivery, browser visual inspection or live data migration is performed by these tests.
