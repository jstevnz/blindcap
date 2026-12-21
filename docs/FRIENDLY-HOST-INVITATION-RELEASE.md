# Friendly host invitation

Rewrites host invitation subject and body to lead with appreciation for the host's time. Removes mission/cape/keeper jokes, directive “your job” framing and the emergency-access discussion from the email. The existing host welcome screen and access controls remain unchanged.

The email explains that BlindCap was created to make hosting easier through clear pour sheets, progress tracking and automated scoring. It provides a direct acceptance link, summarizes what participant invitations ask recipients to do, and uses the event's saved date, address, drop-off deadline and bourbon-only requirement. Unknown plans remain generic rather than inventing a deadline. First name, creator name and event title are personalized; Kim is not hardcoded.

Event details are now passed as structured input into the email copy helper, replacing fragile insertion based on matching a sentence in the previous draft. The shared readable HTML layout, logo attachment, idempotency key, authorization and blind-participation assurance are preserved. No live messages are sent or resent during development.

Validation: 344 tests, including appreciative tone, saved 2026 participant requirements, no invented rules for other events, subject sanitization, matching frontend/backend copy and the full 12-person communications simulation; both type checks and production build.
