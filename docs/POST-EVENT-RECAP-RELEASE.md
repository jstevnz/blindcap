# Post-event recap release

Each completed, revealed series year now offers a Post-event recap editor to the site owner, series owner and authorized event admins. Historical years support recorded results; individual-ballot anomalies are used only when live results exist. No automatic sending is introduced.

The draft uses the logo, saved award names, ranked bottles and owners, proof averages, prior revealed years, normalized distiller finishes, duplicate entries, and championship first/last voting splits. The pouring thank-you uses eligible event admins, excluding blind-locked participants. Historical hosts can be named in the editable message. Subject and message are editable plain text; HTML is escaped and displayed in a sandboxed preview. Missing addresses are flagged; known addresses are deduplicated and sent individually.

Two additive service-only RLS tables retain the draft and delivery statuses, with no grants to browser roles. Each edition has one campaign. A confirmed send freezes the reviewed draft. Changed results or recipients require a refreshed preview. Atomic status claims prevent concurrent sends to the same recipient; known sent recipients are never retried. Unconfirmed outcomes are flagged for investigation rather than automatically retried. Deleting the edition cascades through its recap and delivery records.

Validation: 248 tests passed, including authorization, unrevealed-result blocking, no-send previews, editing, stale-result rejection, duplicate-send protection, uncertain delivery, HTML escaping, historical missing data, RLS/grants and cascade deletion. Both TypeScript checks and the production build passed. No real emails were sent during validation.
