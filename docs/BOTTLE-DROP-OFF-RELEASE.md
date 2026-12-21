# Taster preparation and physical bottle delivery

Accepted tasters now see a highlighted next action on the homepage active-event card and persistent event bar: Submit your bottle → Confirm bottle drop-off → Ready / waiting for host. A three-step checklist includes the accepted invitation and marks completed steps. Each link opens the relevant section of the event welcome page. Pending invitations retain the existing accept/join flow.

Drop-off confirmation means physical delivery, distinct from attendance withdrawal and saving bottle details. The page repeats hidden-bag and name/initial instructions, requires a saved bottle and explicit confirmation, and offers undo before tasting. Hosts see drop-off counts and per-participant status and can confirm receipt on behalf of a taster. There is no added requirement blocking host start; once tasting begins, the welcome page moves participants into the current event flow and drop-off editing locks.

The timestamp is set server-side in the existing event JSON. Accepted tasters can change only their own status; assigned hosts can change participant status. Blind site owners retain ordinary taster access. Other tasters never receive another person’s delivery status. No schema migration or public permissions are added.

Unchanged roster saves and unchanged bottle details retain delivery status. Changed bottle name/distillery/proof clears it for reconfirmation; replacement seats never inherit it. Existing events default to unconfirmed rather than inventing prior deliveries. Existing email instructions now direct tasters to confirm drop-off in Blindcap after delivery. No emails are sent by deploying this release.

Checks: complete test suite, frontend and Edge TypeScript checks, production build. New tests exercise stage progression, own-seat authorization, host confirmation, undo, idempotent timestamps, preserved roster status, changed/replacement bottles, post-start locking, private summaries and checklist rendering. The 12-person database-backed contingency scenario also preserves surviving delivery confirmations through withdrawals, replacement and final reveal.
