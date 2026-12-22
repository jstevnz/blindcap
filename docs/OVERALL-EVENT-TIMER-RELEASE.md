# Overall event timer

Adds a compact live overall timer for hosts and tasters in the event interface. The server records the first successful Start event command as startedAt and the public Reveal as revealedAt. Pour-sheet preparation does not start the clock. The clock includes the Ice Breaker, all rounds, breaks, tie-breaks and the host's final announcement; it does not stop when the championship ballots or final results are complete. Repeating Reveal or returning to preparation does not reset the recorded timestamps.

Snapshots expose only start/end and server-observation timestamps. The browser advances the display once a second using a monotonic clock anchored to the latest server observation, avoiding differences in device wall clocks. Existing event refreshes resynchronize it; it adds no per-second network calls. Refreshing, navigating away or closing a tab does not reset the persisted timer. The displayed total is fixed after Reveal.

Revealed event history and series timing details retain the overall duration and offer an average over recorded events. Historical start/reveal times are not invented; events without a complete recorded interval have no overall total. Existing round timings, scoring, roles and email behavior are unchanged. No schema changes or production event backfills.

Validation: 352 tests, frontend/backend type checks and production build. Dedicated tests cover server-owned timestamps, first-Start preservation, Ice Breaker and announcement delays, repeated Reveal, invalid/missing legacy timing, equal host/taster timing without bottle data, live/final rendering and history totals. The full 12-person simulation now checks persistence from Start to Reveal and the saved series-year interval.
