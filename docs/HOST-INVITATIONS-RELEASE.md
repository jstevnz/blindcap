# Host invitations and immediate blind handoff

A new annual edition with a separate coordinator requires the creator’s blind-participation checkbox. Creating the edition seals creator access immediately, adds an audited lock and records a private hosting invitation. The host receives a personalized event/year email with event logo when present, creator name, responsibilities and a sign-in-protected acceptance link. Nothing reveals bottle details in the email or acceptance response.

Existing standalone events use Events → Assign host & participate blind. Explicit confirmation delegates to the selected host, removes previous co-admin grants and seals creator/previous-primary access during setup, including after invitations and submissions. Prior exposure cannot be undone. Later co-admin grants remain an explicit host-team management action. No existing event is automatically changed.

Acceptance requires an approved authenticated account, a current assigned hosting role, a matching invitation, affirmative confirmation and current revision. Acceptance is idempotent. Revoked hosts cannot use old links. Assignments grant hosting access immediately; the acceptance page records responsibility confirmation rather than serving as a bearer credential. Pending hosts are routed through the acceptance page before the normal host UI.

Creators who participate blind use ordinary taster access. Site ownership is not an event-access bypass. Explicit emergency unlock remains available only from Event management, is recorded and permanently removes the actor’s blind designation. Creator identity is retained for ordinary members creating a series edition with another host, so they can recover via that same existing deliberate emergency path.

Delivery errors do not roll back the saved blind lock or create duplicate events. The UI reports the issue and provides a resend control. Sends use existing rate limits, idempotency and server-only Resend credentials. No historical assignment is emailed by this release. Email dispatch occurs on future assignment or explicit resend only.

Validation: full app tests, frontend and Edge TypeScript checks, production build; new tests cover identity, roles, immediate sealing with existing submissions, stale/revoked/unchecked acceptance, email content and matching backend policy. No schema migration or changes to ballots/scoring/history.
