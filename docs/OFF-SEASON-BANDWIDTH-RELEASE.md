# Automatic off-season bandwidth savings

With no accessible unfinished event, the member homepage and active-event banner perform initial/resume/local-change checks but schedule no timed polling. New invitations are discovered when opening the site, returning to a visible tab, reconnecting or refreshing. An untouched open page does not discover remote invitations until one of these actions. Once discovered, pre-event checks resume at 60 seconds; live tasting remains 5 seconds. The banner updates its scheduling reference directly from discovery so a newly found event cannot remain stuck in idle mode.

The per-session memory cache can reuse personal history and award summaries for 15 minutes. Local writes invalidate it; changed event access/phase uses uncached signal-bound reads. Reloading the page clears the memory cache. Saved historical edits from another session can require a page reload or cache expiry to appear.

Series Photos initially shows a View photos button, without querying gallery metadata or downloading images. The existing Photos navigation link and year-specific photo links open it automatically, including repeated clicks on the same anchor. Private access, thumbnails, full-image selection and upload handling remain unchanged.

No backend/database changes. The daily /api/health schedule is unchanged: one minimal ID read per day. No ChatGPT automation is involved. Free-tier availability remains subject to Supabase policies.

Verification: targeted refresh, cache, access and photo tests; website TypeScript; hosted preview build; full Application checks on publication. No personal event data or emails changed. No physical mobile browser testing performed.
