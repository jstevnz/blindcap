# Background taster completion times

Existing server round-open and first-valid-submission timestamps supply the measurements; no new timer, schema, event migration or session change is needed. Edits retain the first submission time. No individual countdown appears during play. Pace data remains hidden until public Reveal.

Each taster receives per-round seconds and pour counts, a mean across normal bourbon rounds, a completion marker, and a stable account/seat association. Ice Breaker and tie-breaks are excluded. Only fully timed tasters qualify for fastest/slowest; ties share honors. Missing, invalid or unrecorded historic times are not invented. Different round sizes remain visible for context.

Final Reveal shows fastest/slowest and expandable details. Year-by-year series timing history and individual event history retain these summaries. The default editable close-out email includes fastest, slowest and each participant’s average. Existing organizer preview/approval/send behavior is unchanged; no automatic email is added.

Validation: all 392 tests passed. The isolated Yorktown 2026 12-person flow verifies hidden pace before Reveal, twelve complete three-round records afterward, and generated recap text. Unit tests cover averages, exclusions, invalid and missing data, duplicate submissions, ties and identical browser/backend calculations. Website and Edge TypeScript checks pass. Real inbox delivery and browser/device visual inspection were not exercised. No real event data or email delivery was used in testing.
