# Code0 development checklist

These are proposed sessions. None has been completed in Code0 yet. Use the [Frigga extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) inside VS Code. Use the disposable test database. Keep credentials, tokens and real reports out of prompts and screenshots.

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

Ask Code0 to compare server/src/services/complaintEscalation.js with escalationService.js and the timer in server.js. Plan one scheduled implementation with retry-safe events and notifications. Remove write effects from GET handlers. Keep the disposable demo representative of the updated behavior.

- Run overlapping sweeps on an overdue assigned complaint. Count one escalation event and one notification per intended recipient.
- Repeat with resolved, rejected and future-due reports. Verify no escalation.
- Simulate a notification failure, retry and check both delivery and deduplication.

## Evidence to add to README after each session

Record the task, actual prompt, Code0 recommendation, accepted and rejected changes, independent checks and observed results. Link the relevant commit or test. Run `npm test`, `npm run lint` and `npm run test:e2e` from the project root. Report failures as well as successful retests. Remove the pending note only after three to five genuine activities.
