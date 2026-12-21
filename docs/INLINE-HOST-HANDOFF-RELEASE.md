# Inline host handoff

Observed setup path: creator adds Zoe as a co-admin, saves a three-person roster including themselves, and expects to be blind. Adding a co-admin intentionally preserves creator permissions; the blind handoff previously appeared only in Event management or the alternate annual-edition creation form. The connected 12-person simulation covered the explicit handoff and missed this setup-screen usability gap.

The event setup screen now prominently offers “Assign host & participate blind.” It preselects an existing non-blind active co-admin when available, requires explicit acknowledgment and uses the same revision-checked blind-access endpoint. Co-admin addition is separately labeled “keep my host access.” The confirmation explains that saved participants and invitations are preserved and that already-viewed details cannot be unseen. Unsaved participant edits should be saved first.

The setup team view refreshes whenever the event revision changes, so roster saving and invitation publication do not leave the confirmation using stale revision data. After successful sealing, the event page clears its private state and navigates to the participant welcome screen if invited, otherwise back home while the assigned host finishes setup. Host assignment takes effect before acceptance of the newly emailed hosting invitation. The existing emergency unlock remains in Event management.

The existing endpoint implementation is extracted into a testable service without changing authorization. The regression scenario reproduces the user's exact order in an isolated database: add co-admin, save Jeff/Roxy/Tester, publish invitations, accept Roxy and submit a private bottle, seal Jeff with Zoe selected, and verify all seat IDs, invitations, accepted grants, saved bottles and cups are identical. Jeff cannot view the team or another bottle, accepts the existing taster invitation, and remains blind after Zoe accepts. An older setup revision is rejected without sending mail.

No production event, bottle, participant, invitation or access flag is changed by this release. The user confirms the handoff in the new control. No live emails are sent by development or testing. No schema or scoring changes.

Validation: 338 tests, frontend and backend type checks, production build.
