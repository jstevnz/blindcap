# Series leaderboard order

The user selected a 60/20/10/10 blend: Tumbler wins, average finish, years participated and avoiding Swill. The calculation determines row order only. Public responses and the UI omit composite scores, ranks, component points and confidence values. Familiar win/Swill counts, average placement and years remain visible.

Win credit is total wins divided by the most wins held by a participant in this series, worth up to 60 points. Finish credit averages the proportion of each year's field beaten (last=0, first=1) with equal weight per recorded year, worth up to 20 points. To avoid overvaluing a single appearance, this finish component phases in over three years with valid recorded placements: one third after one, two thirds after two, full credit after three. Win credit is not reduced by this confidence adjustment. Participation is appearances divided by distinct recorded series years, worth 10 points. Swill avoidance is one minus Swills divided by appearances, worth 10 points.

Missing placements earn no finish credit and are excluded from average-placement calculations. Unrevealed years never contribute. Profile-linked name changes merge correctly, and duplicate person/year records cannot double-count appearances or awards. Deleting a year or series recalculates from remaining records. No stored events, ballots or awards are rewritten.

Ratings are rounded to two decimals internally, then tied ratings sort by wins, adjusted average finish, attendance and fewest Swills; identical records share an internal rank with alphabetical display order. All calculation helpers are mirrored in the backend.

The separate per-taster group-alignment idea is deferred until after the next completed 2026 event. See FUTURE-PICK-ACCURACY.md. It is not part of this bottle-submission leaderboard.
