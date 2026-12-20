# Nagar Nigraani | Frigga Cloud submission review

**Verdict — Keep the existing MERN application.** The strongest demonstration is a Pune resident reporting a civic issue, an official taking responsibility and resolving it, and the resident confirming the outcome. The main gaps are workflow integrity, a reproducible demonstration, testing evidence and the required Code0 record. Prioritize those before adding features.

This review covers the local project snapshot. It distinguishes source findings from executed checks. Recommendations below are pending work.

## 1. Assessment coverage

| Evaluation area | Evidence already present | Outstanding work |
| --- | --- | --- |
| Technical implementation · 25% | React/Vite pages, Axios client, Express routers, Node server and six Mongoose models. Auth checks active users and roles. | Verify persistence against isolated MongoDB and enforce workflow permissions consistently. |
| Code quality · 20% | Separate routes, controllers, middleware, models and utilities. Both packages have lockfiles. | Consolidate escalation, centralize validation and add repeatable lint and test commands. |
| Problem solving · 15% | Department routing, Pune location checks, severity deadlines, human review and timelines address a practical civic problem. | Explain the choices and demonstrate what happens when location, evidence or AI is unavailable. |
| AI tool usage · 15% | The app includes Gemini-assisted classification. | No Code0 activity record found. The assessment separately requires actual use of the VS Code extension for 3–5 activities. |
| Functionality and testing · 10% | Build succeeded and five basic HTTP checks passed. | Neither package defines a test script. No project test suite or documented database test results found. |
| GitHub and documentation · 10% | README covers the problem, features, stack, architecture, roles, models, API and environment. Six JPGs exist in doc/. | Fix clone instructions, show current screens, document limitations and verify public access. This folder has no Git metadata. Remote visibility is unknown. |
| Independent understanding · 5% | The request flow can be traced across the client and API. | Prepare to explain an authorization decision, a database write, an error case and a verified Code0 suggestion. |

## 2. What was verified

Using Node 24.19.0 and the installed dependencies, the production Vite build generated assets and a PWA service worker in temporary storage. The main JavaScript chunk was 1,059.49 KiB minified and 329.94 KiB gzipped. Vite issued a size warning.

The Express app was imported directly and served on a temporary loopback port without connecting to MongoDB.

| Request | Observed result |
| --- | --- |
| GET /api/health | 200, service status ok |
| GET /api/complaints/mine without a token | 401, unauthorized |
| POST /api/auth/register without fields | 400, required fields identified |
| POST /api/auth/login without fields | 400, email and password required |
| GET /api/unknown | 404, route not found |

The health route returns a static status. These checks do not establish database readiness. No local mongod process or executable on PATH was found. The configured database was left untouched because normal startup runs a write-capable escalation sweep. Clean installation, browser workflows, persistence, external providers, screenshot accuracy and public GitHub access remain unverified.

## 3. Highest-priority fixes

### A. Protect the citizen-to-official workflow

| Finding and source | Recommended change and proof |
| --- | --- |
| **Premature closure.** In server/src/controllers/complaintController.js, submitCitizenRating checks ownership and prior rating, then closes the complaint regardless of status. The range check also accepts fractions. | Require an integer from 1 through 5. Atomically match the creator, Resolved status and empty rating. Test that Open stays Open, 3.5 fails, and two concurrent submissions produce one rating and one points award. |
| **Assignment rules conflict.** complaintRoutes.js reserves reassign for admins, yet updateComplaintStatus accepts assignedTo from officials. markComplaintInProgress checks for an assignee without checking who owns the work or the prior status. | Remove assignment from the general status payload. Define allowed transitions and assignee/admin permissions in one service. Verify a second official cannot change assignment or restart a closed case. |
| **Feedback can disappear.** src/components/ReportedComplaints.jsx around lines 256–281 nests the rating UI inside the resolution-image condition. The API allows resolution without proof. | Choose a consistent rule. If proof is optional, render rating independently. If mandatory, enforce it on the server. Demonstrate the no-image case. |
| **Inconsistent citizen access.** getComplaintEvents checks ownership, while addComplaintComment accepts another complaint ID without that check and awards points. getUserById in userController.js returns email to any authenticated role with a valid user ID. | Define whether discussion is public. For private reports, reuse the timeline ownership rule. Expose only necessary public profile fields. Test two citizens and verify denied actions cause no new points or comments. |

Suggested normal path for the demo — Open → Assigned → InProgress → Resolved → Closed. Document separately who can reject, reopen or reassign and when. The schema enum only constrains individual status names.

### B. Make a clean installation demonstrable

1. Replace the README clone placeholder and stale mobileEASE-main directory. Include the tested Node version, MongoDB setup, npm ci in both package directories and separate frontend and server terminals. Add root and server .env.example files containing placeholders. Both local .env files are present and .gitignore excludes them. Inspect staged files before publishing.
2. Add a development-only, repeatable seed command for a disposable database. Public registration creates citizens only. Provide a synthetic official account, a sample assigned report and an overdue report. Keep credentials local. Verify a reviewer can log in as both roles without editing MongoDB manually.
3. Explain the Pune restriction before the demo. Supply a local-only sample location or browser location simulation instructions for remote reviewers. Keep server bounds checks. In src/pages/ReportComplaint.jsx the initial empty strings pass Number.isFinite(Number("")) because the conversion returns zero. Reject blank coordinates before upload and verify that denied location permission leaves the draft intact.
4. Document which features require Cloudinary and Gemini. Demonstrate a text-only report and test provider failures. Explain how reviewers can finish the workflow if resolution proof requires an upload.
5. Review doc/screenshot-1.jpg through screenshot-6.jpg against today's UI. Embed current, redacted screenshots with captions in README or link a short demo. Show reporting, assignment, resolution and feedback. Verify links while signed out. Include the public repository URL in the submission. Hosting the app is optional under the supplied brief.

### C. Improve validation and error handling

- **Startup configuration** — server/src/config/env.js supplies a predictable fallback JWT secret. Require a configured secret before listening. Verify that missing configuration stops startup with a clear message that contains no secret.
- **Request validation** — authController.js checks presence before string operations. Validate types, trimmed names, email format, mobile format and password length. Apply bounds to complaint text, media URLs and comments. Test wrong types, whitespace and invalid object IDs.
- **Error responses** — server/src/middleware/errorHandler.js forwards err.message and defaults to 500. Map cast and validation failures to 400, duplicates to 409 and unexpected failures to a generic 500. Keep diagnostic detail in server logs. In middleware/auth.js distinguish database failures from invalid tokens.
- **Client recovery** — src/utils/complaintApi.js logs polling errors to the console. Show stale data and retry controls, and handle expired sessions centrally in apiClient.js. Verify a network outage cannot look like a permanently empty list.

## 4. Data consistency and maintainability

| Priority | Source finding | Improvement |
| --- | --- | --- |
| High | server/src/server.js runs escalationService.js at startup and every five minutes. It sets the flag only. The controller's separate applyEscalationUpdates finds unflagged reports and writes events and notifications during reads. | A scheduled update can prevent the later notification. Use one escalation service with a conditional update and deduplicated event delivery. Run it twice and confirm one event and one notification per intended recipient. Keep list requests read-only. |
| High | createComplaint saves before related assessment, points and event operations. Later failure can leave a saved complaint despite a failed response. AI metadata is also supplied by the client. | Define essential writes, use a transaction where supported or retry-safe operations, and prevent duplicate submissions. Link trusted assessment data server-side. Simulate a failed secondary write and retry. |
| Medium | listMyComplaints and getHeatmap return unbounded results. The client polls for updates. | Paginate history, bound map queries and check query plans with representative data. Lazy-load the official dashboard and map, then compare bundle sizes. |
| Medium | OfficialDashboard.jsx and complaintController.js mix several responsibilities. Firebase.js adapts JWT data, and complaintApi.js translates legacy statuses. | Extract small workflow, analytics and dashboard modules after adding tests. Rename the auth adapter and test the status mapping, including rejected and unrated cases. |
| Low | Root package name is traffic-hero. vite.config.js references Logo.png while public/logo.png is lowercase and the manifest still emphasizes traffic. The transformation plan lists auth migration as next. LICENSE says VIT while README says MIT. | Align names and casing, label the plan historical, confirm the intended license and preserve applicable attribution. Verify the icon on a case-sensitive host. |

## 5. Test plan and evidence to collect

Run these against a dedicated test database with synthetic accounts. These are proposed tests, not recorded passes. Use Node's test runner with HTTP integration tests and one browser test for the complete journey. Add CI for clean installs, lint, tests and build.

| Scenario | Expected observable result |
| --- | --- |
| Register, duplicate email, login, refresh and logout | Password stored as a hash and omitted from responses. Duplicate returns 409. Refresh restores the user and logout clears access. |
| Submit valid Pune report, invalid coordinates and missing location | One valid document persists after restart with longitude first, correct creator, department and due date. Invalid attempts create nothing. |
| Citizen A and B, official A and B, admin | Own lists remain private. Citizen cannot use official endpoints. Two simultaneous claims have one winner. Admin reassignment records an event. |
| Start, resolve, rate, refresh | Timeline follows allowed transitions. Notification reaches the owner. Exactly one rating closes the report and ledger totals agree with the profile. |
| Overdue, resolved and rejected reports | Only active overdue reports escalate. Repeated sweeps produce no duplicate events. |
| AI timeout, upload failure, expired token and database outage | User sees an actionable message. Draft survives recoverable failures. No false success or duplicate report after retry. |

Record the commit, environment, expected result, actual response, database assertions and any retest after a fix. Include known limitations in README, especially Pune-only capture, external service requirements and any untested flows.

## 6. Code0 evidence and interview preparation

Use the [required Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) during real work. This audit did not use Code0. The following are candidate activities only. After completing 3–5 activities, replace each proposal with what the extension actually suggested, what you accepted or rejected, how you checked it independently and the observed outcome. Link a commit or test when possible.

| Candidate activity | Independent verification |
| --- | --- |
| Trace rating visibility and repair the missing-proof case | Resolve with and without an image, then check the citizen view and stored status. |
| Review assignment and status permissions | Compare the role matrix with HTTP responses and unchanged database records after denied actions. |
| Consolidate escalation logic | Run two sweeps and inspect event and notification counts. |
| Draft integration tests for invalid input | Run a failing test before the fix, then repeat after the change and record both results. |

For the interview, trace ReportComplaint.jsx → complaintApi.js → apiClient.js → complaintRoutes.js → middleware/auth.js → complaintController.js → models/Complaint.js. Explain why the server validates Pune coordinates again, how the logged-in user becomes the creator, and how an official's update reaches the citizen screen.

## 7. Suggested 72-hour schedule

- **Hours 0–24** — Get an isolated database and both roles running. Start the Code0 log. Write failing workflow tests, then fix rating, assignment, privacy and configuration.
- **Hours 24–48** — Verify the full browser journey, repair location and feedback handling, unify escalation and test persistence and retries.
- **Hours 48–64** — Rehearse a fresh clone, capture screenshots, document test outcomes and limitations, and finish the Code0 record.
- **Hours 64–72** — Check the public repository while signed out, rehearse the explanation and submit the link. Count from the email receipt time. Defer cosmetic changes if the core journey is still failing.
