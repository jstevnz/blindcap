# Email readability

Adds one escaped, shared HTML formatter for app-generated email: bold section headings, clearly separated event facts, bulleted lists, numbered next steps, readable type and canonical Blindcap action buttons. Invitation records and scouting facts are now lists. Bottle-delivery and hosting instructions use checklists. The closing recap keeps its award artwork, stat tiles and final standings, while its narrative uses the shared formatting and groups numeric comparisons into bullets under THE NIGHT IN NUMBERS. Selected evening-story headings and TABLE TALK are emphasized.

The shared sender supplies HTML when a specialized layout was not provided, covering account messages and pour-sheet notices as well as invitations. Existing specialized layouts and logo attachments are preserved. Supabase-managed templates outside this sender are not modified. Plain-text email remains available, with literal bullet/numbered lists. Content is escaped; this is not an unrestricted HTML or Markdown renderer. Only canonical Blindcap links are turned into clickable links/buttons. Idempotency keys, recipients and access checks are unchanged.

No live emails are sent or resent during development. Messages already delivered cannot be reformatted. Saved draft text is preserved; the updated renderer improves its layout. Future generated drafts also use the new list structure.

Validation: 343 tests pass, including the full 12-person event/communications simulation, five formatting/security checks, both type checks and the production build. Tests verify bold scouting and event labels, semantic lists, escaped user text, working invitation links, CID logo preservation, formatted recap stats and standings, plain-text preservation and sender fallback formatting.
