# Code0 development checklist

The five completed review sessions are summarized in the [README](../README.md#ai-assisted-development). The items below are follow-up ideas for future testing.

## 1. Complaint permissions

Ask Code0 to trace complaintRoutes.js and the assignment, status, timeline, comment and user controllers. Have it propose a shared authorization rule and tests before editing.

- Verify that a second official cannot start another official's work or change assignment through the status endpoint.
- Verify that only an admin can reassign to an active official, and that a closed complaint stays closed.
- Verify that another citizen cannot comment on a private report or obtain a private email address. Check that denied operations create no points, events or updates.

## 2. Rating eligibility and concurrency

The interface already shows feedback without an image. Ask Code0 to enforce rating eligibility in submitCitizenRating and cover concurrent requests in server/test/api.test.js.

- Check integer ratings 1 through 5 on the creator's Resolved report.
- Reject another citizen, an open report, fractional ratings and duplicate submissions.
- Send two simultaneous valid requests. Check that only one closes the complaint and that one Rated event and one ledger award exist for an eligible test account.

## 3. Escalation consistency

Ask Code0 to compare services/complaints/src/complaints/complaintEscalation.js with escalationService.js and the timer in services/complaints/src/scheduler.js. Plan one scheduled implementation with retry-safe events and notifications. Remove write effects from GET handlers. Keep the disposable demo representative of the updated behavior.

- Run overlapping sweeps on an overdue assigned complaint. Count one escalation event and one notification per intended recipient.
- Repeat with resolved, rejected and future-due reports. Verify no escalation.
- Simulate a notification failure, retry and check both delivery and deduplication.
