# Private night history and published recaps

New linked series events from 2026 onward offer an admin-only Beyond the bottles editor for Happy Hour, Credit Card Roulette, the reigning Swill, dinner thank-yous, transportation, the tasting and other stories. No historical years are backfilled. Site owners, series owners and authorized event admins can save these notes before, during and after the event. Regular participants cannot read or write them. The new service-only RLS table has no anonymous or authenticated grants and cascades when its edition is deleted.

Every section is private by default. Checking a section only makes it available for insertion into the editable recap; an admin must explicitly add it, save the preview, and confirm sending. Unchecked notes never enter the draft or sent model. Original saved notes stay separate and remain editable after the email is sent.

A successful email dispatch publishes the frozen subject, message and result snapshot into that year's series history and History & Awards. The existing series membership rules protect these read-only views. The projection contains rendered email content only: no recipient addresses, private notes, delivery logs or drafts. Drafts and entirely unconfirmed sends do not publish anything. Later private-note edits do not rewrite the sent history. The source-year and reveal checks exclude pre-2026 imported years and unfinished events.

Validation: authorization, private-by-default selection, optimistic revisions, no-email note saves, explicit story insertion, published snapshot sanitization, draft exclusion, immutable sent history, 2026 boundaries, RLS/grants and deletion cascade are tested. No live emails are sent by this release.
