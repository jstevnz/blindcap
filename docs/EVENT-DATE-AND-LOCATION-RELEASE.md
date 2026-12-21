# Event dates and locations

Adds optional calendar date and one-line location/address to standalone events and annual series editions. Unknown details show “To be announced.” Assigned event administrators can update these from Edit event. Shared welcome screens, event headers, series-year cards, participant invitations and host invitations use the saved event details. Previously delivered emails cannot change.

Dates use YYYY-MM-DD and UTC calendar formatting, avoiding phone timezone day shifts. Input validation rejects invalid dates, overlong locations and control characters. Ordinary tasters and blind-locked administrators cannot edit details. No bottle visibility, scoring, roster or ballot permissions change.

The additive planned_editions JSON column stores future-year defaults, returned only to series managers. Yorktown Bourbon Night 2026 is not currently an event record; its defaults are saved as Sunday, December 27, 2026, at 4405 Yorktown Dr., McDonald, PA 15057. Creating that year prefills these editable values. No event or invitations were created.

Validation: 333 tests, frontend and backend type checks, production build. Tests cover calendar validation, unknown plans, safely escaped rendering, host-only editing, preserved tasting state, invitation email/welcome details, private defaults, year-specific creation, explicit overrides and clearing. Includes the prior newcomer/history regression test. No real emails were sent during testing.
