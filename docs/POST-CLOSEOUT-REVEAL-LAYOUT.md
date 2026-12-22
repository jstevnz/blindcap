# Reveal-first organizer history after close-out

After the recap campaign is fully sent, organizers see The Reveal as the default event view with the same round/reveal navigation as participants. Organizer preview links no longer compete with the summary. Wrap-up notes, recap delivery tools and event-edit access move below the reveal into a closed Admin edit disclosure. An explicit Back to The Reveal button returns from event settings.

Before completion, wrap-up controls remain prominent; partial/pending/unconfirmed deliveries do not trigger compression. The series admin section closes after a fully completed send. An old pour-sheet email link no longer overrides the revealed-event landing tab.

The server adds only the completed campaign sent timestamp to existing authorized post-event metadata. Ordinary participants still receive no organizer access. Blind-participant flags, results, scores, profiles, passwords and permissions are unchanged. No email is sent automatically. No schema change.

Verification: 363 tests including a connected 12-person simulation with captured email delivery, the persisted sent marker and closed Admin edit rendering; both TypeScript checks and production build. No real emails, live test events or browser visual checks.
