# Nagar Nigraani AI triage review

> Historical design review. See [AI Flow](../README.md#ai-flow) for the implemented workflow, configuration and limitations.

## Decision

Severity estimates harm. Evidence support estimates whether the submitted material fits the claim. Neither establishes when or where a photograph was taken. An old photo of a collapsed bridge could merit 95 for visible severity and still require immediate human verification. A minor pothole may be entirely genuine.

Keep the model advisory. Express owns policy, the department mapping, permissions and workflow transitions. Never let the model reject reports, change trust scores or select employees.

## Audit of the original flow

| Stage | Finding | Consequence |
|---|---|---|
| ReportComplaint.jsx and complaintApi.js | Optional preview uses compressed image bytes before upload. The client can retry with text, edit selections or clear the preview. | Some submissions have no assessment. |
| aiController.js | Gemini vision combined 85% image estimate, 10% keyword severity and 5% constant 50. Reliability used 45% consistency, 35% quality and 20% inverse manipulation risk, with exceptions for streetlights. | A weighted score can conceal a weak signal. Confidence is not a calibrated probability. |
| assessment.js | A 30-minute signed token binds reporter and trimmed text, excluding photo and location. | Swapping images after analysis can associate the wrong assessment with a report. |
| complaintController.js | Citizen-selected severity controls SLA. The category immediately determines department. Pending assessment is separate from complaint state. | Pending reports can still be claimed and worked. |
| aiRoutes.js, aiReviewController.js and OfficialDashboard.jsx | Officials and admins can support, mark mismatch or choose inconclusive. Mismatch rejects. Inconclusive finishes review. | No admin-only gate or durable clarification loop. Multiple document writes can partially succeed. |

## Implemented in this pass

- Reject external URLs at classification. Limit inline data to 3 MiB with JPEG, PNG or WebP header checks. These checks do not decode the image.
- Send an explicit severity rubric and untrusted evidence instructions. Bound Gemini calls to 15 seconds, use API key headers and validate structured responses locally. Reject unknown keys, coercion and invalid ranges. Failures return advisory fallbacks.
- Remove the constant context term, verification shortcuts and mismatch severity cap. The interim score uses 90% visual estimate and 10% keyword estimate. Existing streetlight rules still need evaluation.
- Require pending status in the database update to prevent concurrent reviewers winning twice. Inconclusive no longer deducts trust.
- Add a candidate routing rule in server/src/services/triage.js. Existing preview assessments enter review because the server cannot verify the submitted photo. This does **not** block current complaint assignment. Manual submissions without an assessment can still skip the AI queue.

## Proposed decision table

The thresholds below are starting hypotheses for offline evaluation. No local validation dataset was supplied.

| Evidence and severity | Target action |
|---|---|
| Bound vision result, supported issue, known category, unchanged selections, consistency ≥85, quality ≥75, manipulation risk ≤15, verified_likely and severity >70 | Map category to department and release to its queue. Leave individual assignment empty. |
| Exactly 70 or below | Normal admin review. No automatic rejection. |
| High harm claim with uncertain, conflicting or absent evidence | Urgent admin review even during model outage. Show the original claim alongside the estimate. |
| Missing media, replay, duplicate candidate, override, unknown category, invalid output or timeout | Hold for review with specific reasons. Allow reporting without a photo. |

## Integration sequence

### P0 — Enforce the workflow before enabling automation

1. Create a durable complaint on every submission with triageState awaiting_analysis and an idempotency key. Return a tracking ID immediately. Keep legacy reports explicitly classified as legacy. Include manual and failed classifications in the review list using Complaint as the source of truth.
2. Accept a private asset ID from a signed upload. Verify reporter ownership, immutable version, size, decoded dimensions and file type. Normalize orientation, strip metadata and redact identifying details before model submission. Store the digest of those exact normalized bytes. Bind it to complaint ID, revision, reporter, text and context version. Any change invalidates the decision. Never accept evidenceBound from the client.
3. Add a worker with a leased job, bounded retries for transient failures, per-user quotas, budget caps and idempotent results. Pass coarse server-derived zone, report time, verified nearby infrastructure if available, taxonomy and rubric version. Mark unknown context explicitly. Avoid precise coordinates and personal identifiers in prompts. Confirm provider data handling before sending real reports.
4. Keep proposedDepartment separate from operational department. Centralize the category mapping used at creation and review. Enforce released status in claim, reassign, start, update, resolve and escalation queries. Start review timing at submission and retain original timestamps for SLA reporting.
5. Restrict final release and rejection to admin on the server. Validate overrides and require a rejection reason. Use a conditional update on complaint ID, revision and expected state. Store decision and pending event together, then deliver notifications and rewards idempotently. Alternatively use a transaction on a replica set. The current conditional assessment write alone does not guarantee this.
6. In OfficialDashboard show urgent cases first with evidence, claimed issue, proposed department, score breakdown, reasons and history. Offer Approve and route, Correct and route, Request clarification, Reject with reason. Clarification stays open. Show citizens a reason and resubmission path. Do not penalize blurry images or missing evidence. Review the existing mismatch trust penalties before rollout.

### P1 — Validate in shadow mode

Run the candidate policy without releasing reports. Compare with independent reviewers on a held-out set stratified by category, severity, night scenes, language and photo quality. Include Marathi, Hindi, English, reused images, unrelated photos and instructions embedded in signs. Group duplicate incidents before splitting. Record model, prompt, rubric and policy versions, reason codes, latencies and costs without logging photos, credentials or private text.

Measure department precision among auto-route candidates, urgent-case recall, review volume, oldest pending age and overrides per category. Choose cutoffs with municipal reviewers using the cost of misrouting and available staffing. Require sign-off before enabling a limited pilot. Keep a server switch to send all new cases to review and sample released cases for audits.

### P2 — Regression and operational acceptance

- Tests added for strict model parsing, URL and invalid file rejection, threshold equality, missing binding and weak evidence.
- Still required before release: real Gemini contract smoke test on synthetic imagery, photo substitution, duplicate jobs, parallel admin decisions, stale revision, worker restart, no-photo submission, unauthorized release, notification retry and dashboard-to-citizen end-to-end tests.
- Verify a pending report cannot be worked through any API, and a decision updates exactly one complaint, event and notification. Alert on stuck reviews and worker failures.

## Research applied

- [Gemini structured outputs](https://ai.google.dev/gemini-api/docs/structured-output) supports constraining model output. Validate business rules separately.
- [OWASP prompt injection guidance](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html) informs separation of instructions, untrusted evidence and privileged actions.
- [OWASP SSRF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html) informs removal of arbitrary URL downloads.
- [MongoDB write atomicity](https://www.mongodb.com/docs/manual/core/write-operations-atomicity/) explains conditional single-document updates and the limits of multi-document writes.
