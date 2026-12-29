# Supabase bandwidth efficiencies

## Refresh policy
- Event setup and welcome/progress pages: 60 seconds rather than 5 seconds.
- Active tasting, Ice Breaker and between-round waits: retain 5-second refreshes.
- Homepage and active-event banner: 60 seconds with pre-event access; 5 minutes when no accessible unfinished events; 5 seconds during live tasting.
- Returning to the visible app, regaining a connection, and local preparation changes still trigger immediate checks. Hidden/offline tabs do not poll.
- Removed unconditional 30-second downloads of the complete personal history from the homepage. History refreshes on access/phase changes or returning to the homepage.

## Less data per request
- Server-only security-invoker bourbon_event_catalog view preserves the existing discovery filters and eventSummary access checks, while replacing full ballots/answers and bottle identities with compact progress flags.
- Full event reads, commands, scoring, records and historical results still use bourbon_events; the compact projection is never written back.
- Live database measurement for the current event: 53,605 bytes full state versus 6,320 bytes compact state, about 88% less state transferred for catalog reads. This is not an estimate of the entire monthly bill.
- View SELECT is revoked from public/anon/authenticated and granted only to service_role.
- Per-session, memory-only browser read cache coalesces simultaneous catalog/invitation reads for 2 seconds and reuses personal history/award summaries for 60 seconds. Session changes and local mutations invalidate it; errors are not cached. Signal-bound live reads remain abortable and uncached.
- Authorized avatar links are reused for up to 60 seconds and invalidated after a photo save/remove. Immutable series logo links are reused for 10 minutes. Bounded cache only stores signed URLs; authorization decisions remain per-request. URLs still expire after one hour.

## Daily activity check preserved
vercel.json continues to call /api/health once daily at 13:23 UTC. The existing route performs a health action that selects only one event ID (LIMIT 1), then returns {ok:true/false}. No photos, historical records or ballots are downloaded and no model/ChatGPT task is required. Schedule and route are unchanged. This keeps the existing lightweight activity check; it does not guarantee continued free-tier eligibility or override Supabase's pausing/quota policies.

## Validation
415 application tests, including real PostgreSQL projection parity, access restrictions, private cache/session separation, image-link reuse, refresh policies, existing mobile resume behavior, full 12-person 12→6→3 simulated event and the unchanged daily health query. Website and Edge TypeScript checks passed. Hosted preview/production builds and Application checks required before completion. No real emails or tasting records modified. No physical phone browser testing performed.
