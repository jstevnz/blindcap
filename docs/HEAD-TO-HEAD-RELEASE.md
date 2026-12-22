# Head-to-head championship format

New events and setup events use `roundFormat: head-to-head`; already-started and historical events retain their stored format. JSON state is additive; no schema migration or live ballot changes.

Progression halves the field upward until two remain: 2→2, 3/4→2, 5/6→3→2, 7/8→4→2, 9→5→3→2, 10→5→3→2, 11/12→6→3→2, 13/14→7→4→2, 15/16→8→4→2. The initial full-field round is always played, including a two-bottle event.

Round 1 uses four 1–5 profile ratings plus Another Round/Pass. Later nonfinal rounds with four or more pours use Another Round/Pass for 80 points, carrying the original profile contribution for 20. A three-bottle nonfinal round uses unique 1: Top Shelf, 2: Solid Pour, 3: Last Call rankings. The final always has two bourbons and retains Promoted and Laid / Long Day Solid Pour. All ranks remain unique and used ranks are disabled. Tie-breaks use rankings only and preserve the parent round's cup map.

Four-round scoring bands: 0–24, 25–49, 50–74, 75–100. Three-round bands remain 0–33, 34–66, 67–100; two-round bands remain 0–49, 50–100. The original profile is looked up by stable bourbon ID in every later ballot. Distinct advancement bands guarantee both finalists score above every earlier elimination, even at extreme scores. Scores stay within 0–100. Ties may have equal displayed scores but their finishing order is resolved by runoffs.

A new internal contender stage allows Round 3 without changing the meaning of historical final stages. Menus, return-to-event presence, next-round host buttons, rules, create-event guide, welcome instructions, homepage example, round comparisons, score breakdown, saved cup maps, timers and all-round taste-profile calculations include it. Overall standings omit cup numbers; round recaps retain their own mappings. The existing random-cup policy continues.

Pre-release validation: 374 tests and both type checks pass, including full 2–16 tournaments, intermediate/finishing tie-breaks, exact progression, rank labels, all-round taste profile and strict nonoverlapping bands. The connected twelve-person simulation now runs 12→6→3→2, four bourbon rounds plus Ice Breaker timing, 23 per-taster observations, captured communications, Reveal, awards, saved year history and close-out. No real mail or live event mutations occur in these tests.

A hosted preview build is required before production publication because the local Mac runtime cannot load Next's native compiler. After publication, the user-requested post-release rehearsal will be rerun against sources verified to match the published versions. Rendered component checks are not a live phone-browser visual inspection.
