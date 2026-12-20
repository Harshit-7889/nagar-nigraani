# Nagar Nigraani implementation plan

Based on the [Frigga Cloud gap report](FRIGGA_GAP_REPORT.md). The target demonstration is a citizen reporting a Pune issue, an official claiming and resolving it, and the citizen rating the outcome.

**Initial verification** — Both clean installations, lint, 12 automated checks and the production build passed on Windows with Node 24.19.0, npm 11.17.0 and disposable MongoDB 7.0.24. A separate check restarted the API process and retrieved the original complaint with the original session. See the [setup instructions](../README.md#setup-instructions).

**Browser verification** — Headless Chrome passed the mobile citizen and desktop official journey, including registration, refresh, text-only submission, assignment, work, resolution, rating and logout. A second scenario passed network retry, session expiration and draft recovery. A third verified missing and out-of-bounds locations, AI timeout fallback, missing upload configuration, photo removal and successful resubmission. Two further scenarios verified landing navigation and category selection across five viewport widths, and search, filters, maps and report cards on a mobile official dashboard. The README contains current synthetic screenshots.

**Performance** — Route-level loading reduced the production entry JavaScript from the earlier 692.12 KiB to 476.64 KiB minified and from 222.35 to 157.32 KiB gzipped. The PWA can still precache other chunks. The history query test examined at most 20 documents for a page of 20. Production-scale performance and service worker upgrades remain unverified.

**Local verification** — The full browser journey passed, but separate checks of the notification and ledger for a completed rating remain for the Code0 rating test. P1-04 is implemented locally. P2-02 and P3-01 have local changes pending deployment checks.

**Outstanding** — The CI workflow has only been checked locally. Live Gemini and Cloudinary calls, a public repository, signed-out clone verification and submission remain pending. The original LICENSE heading says VIT. The README now links to those terms without asserting a different license. Confirm the intended license before publication.

**Reserved for Code0** — P0-04, the server-side portion of P0-05 and P1-01. The UI supports resolution and rating without a photo. Follow the [three-session checklist](CODE0_CHECKLIST.md) to verify server-side rules. No Code0 usage is claimed for this work.

**Next, complete P0-01 and the Code0 sessions.** Record the actual deadline from the email receipt time. Estimates below are focused work hours for one developer with working tools. The 72-hour window includes rest and contingency. Recalculate the schedule if part of that window has already elapsed.

| Priority | Decision | Estimated effort |
| --- | --- | --- |
| P0 | Complete before submission. Start evidence collection immediately and finish publication last. | 16–24 h |
| P1 | Address reliability and engineering quality after the core path works. Promote any failure that blocks the demo or corrupts data to P0. | 8–12 h |
| P2 | Improve performance and maintainability after regression checks pass. | 5–8 h |
| P3 | Finish remaining cleanup when time permits. | 1–2 h |

## P0 · Submission requirements and core workflow

### [ ] P0-01 · Begin the Code0 record and check submission access · 0.5–1 h

- Confirm access to the [Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) and GitHub. Check whether an existing remote is available before initializing this downloaded folder. Preserve prior project history and attribution where available.
- Start a development log. Use Code0 during 3–5 actual tasks. Suggested opportunities are P0-04 permissions, P0-05 feedback, P0-06 validation and P1-01 escalation.
- **Done when** the first real activity is recorded and a repository destination is identified. Keep adding evidence until P0-09. If the extension is unavailable, resolve access early and continue independent tasks. Leave unperformed activities explicitly incomplete.

### [x] P0-02 · Establish a safe, repeatable environment · 1.5–2 h

- Run npm ci at the root and in server/. Record Node and npm versions. Add .env.example and server/.env.example using the variables in README. Separate demo and test databases from existing data. Guard seed and test cleanup against other databases.
- In server/src/config/env.js and server bootstrap, remove the JWT secret fallback. Validate required configuration before listening. Keep secrets out of client variables, logs and Git. Explain optional Gemini and Cloudinary configuration.
- **Done when** missing configuration produces a clear startup failure without exposing values, valid configuration connects to isolated MongoDB, and a write can be read back after restart. The existing health response alone cannot verify persistence.

### [x] P0-03 · Create demo accounts and a regression test baseline · 2–3 h

Requires P0-02. Add a development-only seed command for two citizens, two officials, an admin, an assigned complaint and an overdue complaint. Use synthetic data and local credentials. Keep public registration citizen-only.

- Add a server test command using Node's test runner and HTTP integration tests. Import the Express app without starting the scheduled sweep. Isolate test records between cases.
- Convert the five checks in the gap report into repeatable assertions. Add registration, duplicate email, incorrect password, authenticated profile, inactive user and role-denial cases. Check password hashing and response fields.
- **Done when** seeding twice creates no duplicates, both dashboards are accessible, and a clean test run verifies the expected HTTP responses and stored records.

### [ ] P0-04 · Enforce permissions and state transitions · 2.5–4 h

Requires P0-03. Start with failing tests. Change server/src/routes/complaintRoutes.js, controllers/complaintController.js and controllers/userController.js under server/src. Extract shared permission and transition checks.

| Action | Proposed rule | Acceptance check |
| --- | --- | --- |
| Claim | Official claims an open, unassigned report with a conditional write | Two concurrent claims yield one winner and one conflict |
| Start and resolve | Assigned official or admin follows Assigned → InProgress → Resolved | Another official cannot act. A closed case cannot restart |
| Reassign | Admin-only endpoint accepts an active eligible assignee | General status payload cannot change ownership. Reassignment records the actor |
| Reject or reopen | Document permitted roles, source states and reason requirements. Block unsupported transitions | Invalid requests leave status and timeline unchanged |
| Read and comment | Default to private citizen reports. Reuse the timeline ownership rule | Citizen B cannot view or comment on A's report or earn points from it |
| View a profile | Return only fields needed by the caller | Another citizen's email stays private |

**Done when** tests cover allowed and denied operations, including unchanged data after rejection. Confirm the proposed privacy and role rules against the intended product behavior and document them.

### [ ] P0-05 · Repair resolution and feedback · 1.5–2.5 h

Requires P0-04. Update submitCitizenRating, the Complaint model, src/components/ReportedComplaints.jsx and the resolution form. Proposed default is optional proof so the reviewer can complete the demo without Cloudinary.

- Render feedback independently of the proof image. Accept only integer ratings 1–5 from the creator. Use one conditional update matching Resolved and an empty rating to store the rating and close the report.
- **Done when** rating works with and without proof, an open report stays open, another user is denied, fractions fail, and simultaneous submissions produce one rating, one event and one points award. Refresh must show the saved outcome.

### [x] P0-06 · Validate input and return useful errors · 2–3 h

Requires P0-03. Update auth and complaint controllers, middleware/errorHandler.js and middleware/auth.js. Trim text, check types and lengths, validate email, mobile, password, IDs, categories, severity, media URLs and comments. Retain server-side Pune bounds checks.

- Map malformed input and Mongoose cast or validation errors to 400, invalid sessions to 401, forbidden actions to 403, missing records to 404 and conflicts to 409. Use safe messages for unexpected failures. Distinguish a database outage from an expired token.
- **Done when** invalid types, whitespace, malformed IDs, duplicate registration and simulated database failures produce predictable responses without sensitive details or unintended writes.

### [x] P0-07 · Make reporting usable outside Pune for evaluation · 1.5–2 h

Requires P0-02 and P0-06. In src/pages/ReportComplaint.jsx reject empty coordinates before numeric conversion or media upload. Explain the Pune restriction before requesting location. Document browser location simulation with a verified Pune point for local demos. Preserve production bounds.

- Test denied permission, out-of-bounds coordinates, text-only submission, Gemini timeout and Cloudinary failure. Retain draft contents, provide retry guidance and allow manual classification when AI is unavailable.
- **Done when** a remote reviewer can submit a simulated Pune report and find it after restart. Verify longitude precedes latitude in MongoDB and check creator, department, severity and due date. Invalid submissions must create no records.

### [ ] P0-08 · Verify the full journey · 2.5–3.5 h

Requires P0-04 through P0-07. Run once before P1 work and repeat affected cases after fixes. Add a browser regression test for the main journey using separate citizen and official sessions.

1. Register, sign in, refresh and submit a complaint. Verify it appears only in the correct citizen history.
2. Claim it as an official, start work and resolve it. Check the timeline and citizen notification.
3. Rate as the creator, refresh both dashboards and compare stored status, events, ledger and profile totals. Log out and verify protected access ends.
4. Repeat the critical screens at mobile width. Check empty, loading, failure and retry states.

**Done when** the browser test and production build pass and a test log records commit, environment, expected result, observed response, database checks and any retests. Mark skipped checks honestly.

### [ ] P0-09 · Prepare the README, repository and interview demo · 2–2.5 h

Requires P0-01 and P0-08. Start drafting during setup. Finish after the last code change.

- Replace the clone placeholder and mobileEASE-main path. Include actual repository name, prerequisites, both installation and start commands, MongoDB setup, environment files, seed command, test commands, ports and reviewer login steps. Retain the problem, features, technology and architecture sections.
- Review all six doc/screenshot-*.jpg files. Embed accurate redacted screenshots or a short demo covering submission, assignment, resolution and feedback. Document Pune-only capture, provider dependencies, test results and unresolved limitations.
- Include 3–5 verified Code0 entries using the template below. Explain earlier project work and what changed during the assessment. Rehearse the request path from ReportComplaint.jsx through Axios, authentication, the controller and MongoDB, then explain how updates reach the citizen.
- Resolve the VIT/MIT discrepancy against the intended license and retain attribution before publishing. Review staged files and any retained history for secrets, personal data and generated output. Exclude both .env files, dependencies and build output.
- **Done when** a clean clone follows README successfully, the public URL and media work while signed out, and the correct repository link is submitted through the employer's channel before the deadline. A hosted demo is optional.

## P1 · Reliability and engineering quality

| Task | Depends on | Implementation and acceptance criteria | Hours |
| --- | --- | --- | --- |
| [ ] P1-01 · Escalation | P0-03 | Consolidate server.js, escalationService.js and applyEscalationUpdates into one scheduled service. Remove writes from list and analytics reads. Conditionally claim overdue active records and deduplicate event and notification delivery. Run overlapping sweeps twice. Expect one event and one notification per intended recipient, with resolved and rejected cases unchanged. | 2–3 |
| [x] P1-02 · Consistent complaint writes | P0-03, P0-05 | Define essential complaint, assessment, event and points writes. Use a transaction on a replica set or retry-safe operations for standalone MongoDB. Guard duplicate submissions with a stable request identifier. Bind trusted AI results to a server-side assessment and caller, keeping user overrides separate. Inject a secondary failure and retry. Verify one complaint, consistent related records and no acceptance of altered AI scores as trusted data. | 3–4 |
| [x] P1-03 · Session and network recovery | P0-06 | In src/utils/apiClient.js and complaintApi.js handle expired sessions once, stop unauthorized polling, show stale results and provide a retry action. Test offline recovery, logout, expired tokens and server errors. Preserve drafts and avoid duplicate submissions. | 1.5–2.5 |
| [ ] P1-04 · Automated checks | P0-03, P0-08 | Add lint scripts for both packages and CI for clean installs, isolated MongoDB tests, browser regression and production build. Mock external providers in CI. Confirm a failed assertion fails the job and the fixed commit passes. | 1.5–2.5 |

## P2 · Performance and maintainability

| Task | Depends on | Implementation and acceptance criteria | Hours |
| --- | --- | --- | --- |
| [x] P2-01 · Bound reads | P0-03 | Paginate listMyComplaints with stable ordering, constrain getHeatmap by viewport or period, update callers and review query plans on representative data. Verify no missing or repeated history rows and bounded map responses. | 2–3 |
| [ ] P2-02 · Reduce initial JavaScript | P0-08 | Lazy-load dashboard and map code with loading and error states. Compare the initial chunk against the audit baseline of 1,059.49 KiB minified and 329.94 KiB gzipped. Check direct route loads and service worker updates. | 1–2 |
| [x] P2-03 · Simplify modules | P0-08, P1-01 | Separate analytics and workflow logic from complaintController.js. Split OfficialDashboard.jsx by responsibility. Rename the Firebase.js JWT adapter and update imports. Test legacy status mapping, especially rejected and resolved-but-unrated reports. Run the full suite before and after. | 2–3 |

## P3 · Project cleanup

### [ ] P3-01 · Align project identity and historical documentation · 1–2 h

After P0-02, align the traffic-hero package name and lockfile with Nagar Nigraani. Update the traffic-only PWA description and use the exact public/logo.png filename in vite.config.js. Mark MERN_TRANSFORMATION_PLAN.md as historical and link to the current architecture. **Done when** the build passes on a case-sensitive host, the installed app shows the correct name and icon, and the docs accurately describe JWT authentication.

## Execution schedule

| Elapsed time from email | Work and exit condition |
| --- | --- |
| 0–24 h | Start P0-01 through P0-03, then P0-04 and P0-05. Demonstrate both roles and protected workflow transitions. |
| 24–48 h | Finish P0-06 through P0-08. Address P1-01 and P1-02 as capacity allows. Capture evidence during each task. |
| 48–64 h | Complete remaining P1 work where feasible. Repeat P0-08, finish P0-09 documentation and rehearse the clean clone. Only take P2 or P3 work if the core demo is stable. |
| 64–72 h | Freeze feature changes. Fix submission blockers, verify signed-out access and submit early. Retain the final link and submission confirmation. |

If time runs short, defer P3 and P2 first. Record unfinished P1 items as limitations. Protect time for real Code0 usage, database verification, the complete demo and public repository checks.

## Evidence template

Copy one row per actual Code0 activity into the README. Keep detailed test output separately and link it where useful.

| Task and problem | Code0 suggestion | Decision and rationale | Independent check | Observed result and commit |
| --- | --- | --- | --- | --- |
| | | | | |

For each test record the scenario, environment, expected result, actual result, stored data checked, pass/fail status and retest commit. Only mark a task complete after its acceptance checks pass.
