# Nagar Nigraani

[![CI and GHCR](https://github.com/Harshit-7889/nagar-nigraani/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/Harshit-7889/nagar-nigraani/actions/workflows/checks.yml)

<p align="center">
	<img src="./apps/web/public/logo.png" alt="Nagar Nigraani logo" width="180" height="180" />
</p>

Nagar Nigraani is a web-based civic complaint management system. Citizens can report traffic and civic issues with location and evidence, officials can process and resolve them through a structured workflow, and the platform keeps users informed with notifications, ratings, SLA tracking, and gamification.

## Appearance

Use the moon or sun in the header to switch themes. The adjacent arrow opens Daylight, Pune after dusk, and Use device setting. The app follows your device by default and remembers your choice in this browser across tabs. Enable reduced motion on your device to skip the rickshaw entrance, star effects and interface animations.

[Landing page at dusk](./doc/dusk.png) · [Official dashboard at dusk](./doc/dusk-operations.png)

## Project Overview

This project was built as a final-year Web Technology application to demonstrate a real-world civic workflow. It combines a modern React frontend, a Node.js and Express backend, MongoDB persistence, AI-assisted complaint triage, location tracking, and role-based dashboards for citizens and officials.

The main goal is simple: make complaint reporting easy for citizens and make complaint handling organized, transparent, and measurable for officials.

## Problem Statement

Urban complaint systems are often slow, fragmented, and difficult for citizens to use. People may not know where to report issues, how to attach proof, or whether their complaint is actually being handled. On the other side, officials need a clean queue, proper prioritization, SLA awareness, and reliable complaint history.

Nagar Nigraani solves this by providing one platform where:

- citizens can report issues from the web/mobile browser,
- location and media evidence are attached automatically,
- AI helps suggest complaint category and severity,
- officials manage complaints through workflow lanes,
- citizens can track status updates and submit ratings after resolution.

## Key Features

- Citizen and official role-based access
- Complaint reporting with title, details, location, and media upload
- AI-based complaint classification and evidence review support
- Complaint tracking with status timeline and official outcome details
- Official dashboard with Active, SLA Breached, Resolved, and Rejected lanes
- Notifications for assignment, status changes, and rating requests
- SLA tracking and escalation support
- Gamification with points, ranks, and a points ledger
- Complaint heatmap for hotspot visualization
- Progressive Web App support for an app-like experience
- Mobile responsive UI

## Technology Stack

### Frontend

- React
- Vite
- Tailwind CSS
- Material UI
- React Router
- Axios
- React Toastify
- Leaflet and Leaflet Heat
- Font Awesome
- Vite PWA plugin

### Backend

- Node.js
- Express.js
- MongoDB
- Mongoose
- JSON Web Token authentication
- bcryptjs for password hashing
- CORS
- Morgan for request logging

### External Services

- Cloudinary for media uploads
- Gemini API for AI classification and image analysis
- Browser Geolocation API for user location
- Nominatim reverse geocoding for address lookup
- BigDataCloud as geocoding fallback

## Docker Desktop

Start Docker Desktop with Linux containers and keep the existing MongoDB instance running. Configure `server/.env` with the existing MongoDB URI and JWT secret. Stop any local application launcher first so only one scheduler uses the database.

```bash
docker compose up --build --wait
```

Each image has its own Dockerfile under `apps/web`, `server` (gateway), or `services/<name>`. Build from the repository root so npm can read the shared lockfile and packages. For example, use `docker compose build auth` or `docker build -f services/auth/Dockerfile -t nagar-auth .`.

Open http://localhost:5173. Nginx serves React and proxies /api to the gateway. The gateway also listens at http://localhost:5000. The four services use the internal Compose network. Set WEB_PORT and GATEWAY_PORT in the root .env to change host ports. Cloudinary settings in that file are applied at build time.

Compose maps localhost and 127.0.0.1 in local MongoDB URIs to host.docker.internal on Docker Desktop. MongoDB stays outside the stack. Existing collections and credentials are reused. Starting the stack enables normal escalation and queued AI processing.

Use `docker compose ps` for health, `docker compose logs -f complaints` for logs and `docker compose down` to stop the application.

After `npm ci` and browser setup, run `node scripts/test-docker.js` to exercise the browser suite on ports 5192 and 5193 with disposable MongoDB and Gemini disabled. The script recreates all six containers, compares stored documents and tears down the test stack.

## Production Compose

GitHub Actions runs verification on pushes and pull requests. Successful main branch runs publish the six tested images to `ghcr.io/harshit-7889/nagar-<service>` using the full commit SHA. Use the SHA from the successful publish summary for deployments. The current main release also gets the `latest` tag. Set the Actions variables `VITE_CLOUDINARY_CLOUD_NAME` and `VITE_CLOUDINARY_UPLOAD_PRESET` before building if using unsigned resolution uploads. The workflow uses disposable MongoDB and a temporary JWT key.

Run `npm run test:production` from the root with Docker Desktop running, current Compose v2.24.4+ and the browser test dependencies installed. The test builds the six images locally, adds Caddy and uses a disposable database. It reserves localhost ports 5192 and 5194. Playwright accepts the temporary local certificate. The test compares all documents after container recreation and checks HTTP redirects and rate limits.

For the Linux host, publish the six images under the same commit SHA first. Build the frontend with the public Cloudinary cloud name and unsigned preset if resolution uploads are enabled. Point DNS at the host and allow inbound TCP ports 80 and 443. Caddy persists certificates in Docker volumes. Keep the database accessible from the host and run one complaints scheduler per database.

Copy `.env.production.example` to `.env.production` with permissions 600. Set DOMAIN to the bare hostname, GHCR_OWNER to the lowercase registry owner, IMAGE_TAG to the release SHA, MONGODB_URI to the database-specific Atlas URI and JWT_SECRET to an independent secret generated with `openssl rand -hex 32`. Keep credentials out of Git. Provide the AI key only when enabling Gemini. Use a private database with an authorized official account before opening access to the public.

From the repository root on the host, with Docker registry access configured, run the following commands using the actual release SHA.

```bash
sudo bash deployment/deploy.sh <commit-sha>
sudo bash deployment/healthcheck.sh
```

The deploy script serializes releases, checks image health and verifies the public HTTPS endpoint. A failed upgrade attempts to restore the last successful image tag. Use `sudo bash deployment/deploy.sh --rollback` to return to the previous successful release. Retain the last two image sets on disk. This restores application images only. Keep database changes backwards compatible and maintain independent backups.

## Service architecture

Run `npm ci` from the root, configure `server/.env` with the existing MongoDB URI and JWT secret, then run `npm run dev:all`. Open http://localhost:5173. Ctrl+C stops the launcher. The browser keeps its existing API URLs. The gateway streams requests to the following processes.

| Process | Default port | Responsibilities | Independent command |
| --- | --- | --- | --- |
| Gateway | 5000 | CORS and route forwarding | `npm run start:gateway` |
| Auth | 5101 | Login, registration, profiles and user APIs | `npm run start:auth` |
| Complaints | 5102 | Reports, history, analytics, escalation and official review under /api/ai/review-queue | `npm run start:complaints` |
| AI | 5103 | Classification preview and queued photo analysis | `npm run start:ai` |
| Notifications | 5104 | Citizen inbox and read state | `npm run start:notifications` |

For independent operation run each command in a separate terminal and start the frontend with `npm run dev`. Each service exposes `/api/health` with database readiness. Gateway health only checks the gateway. Internal listeners use loopback by default. See `server/.env.example` for host, port and upstream overrides.

The four services share the existing MongoDB collections and JWT secret. No reseed or migration is required. Complaint operations still write notifications and rewards directly. The AI worker claims jobs on complaint documents with a lease and checks for an official decision before saving. AI remains advisory. The review queue works during AI outages. Configure `GEMINI_ENABLED=true` for complaints and AI and supply `GEMINI_API_KEY` to AI for Gemini analysis.

The disposable demo and `npm --prefix server run dev` use the same routers in a combined process. The legacy `start:api` and `start:worker` server scripts remain available. Run only one topology against a database to avoid duplicate schedulers.

## User Roles

### Citizen

- Register and login
- Create and submit complaints
- Upload image evidence
- Detect current location
- Track complaint progress
- View timeline, resolution proof, and rejection notes
- Rate the final resolution
- View notifications and points activity

### Official

- Login to official dashboard
- View complaint queues by workflow lane
- Review reports, assign them to a department and record resolutions
- Add notes and outcome details
- Monitor analytics, SLA breaches, and heatmap patterns


## Complaint Workflow

The complaint lifecycle is designed as a workflow, not just a single form submission.

### Status Flow

- Pending Review
- Assigned
- Resolved
- Rejected

### Typical Citizen Flow

1. Citizen logs in.
2. Opens the complaint form.
3. Detects location automatically.
4. Adds complaint title and description.
5. Uploads image proof if available.
6. Optionally receives an AI suggestion for category and severity.
7. Submits the complaint.
8. Complaint appears in the citizen dashboard.
9. Citizen tracks updates until final outcome.
10. If resolved, the citizen can review available photos and rate the outcome.

### Typical Official Flow

1. Official logs in.
2. Reviews the report and any AI suggestions.
3. Assigns it to a department, asks for clarification, or rejects it with a reason.
4. Records the outcome when the department confirms completion.
5. The citizen receives updates and can rate a resolved report.

## AI Flow

Every submitted report enters **Pending Review**. The official can review and assign it immediately. If enabled and the citizen opts in, the worker analyzes the stored photo and suggests a category and severity. AI can help prioritize reviews. Every department assignment requires an official decision.

Department options are Roads & Infrastructure, Water & Drainage, and Sanitation & Waste. The official can assign to a department, reject with a reason, or ask for clarification. Reports awaiting a reply stay Pending Review. The official resolves assigned reports with a note and optional proof. Citizen ratings leave the status as Resolved.

Use the regular server with MongoDB or run `npm --prefix server run demo:gemini` for a disposable Gemini-enabled demo. The standard demo works offline. Set `GEMINI_ENABLED`, `GEMINI_API_KEY`, and a supported `GEMINI_MODEL` in `server/.env`. Use synthetic examples for the unpaid Gemini service.

For a database created before this workflow, preview the migration from the server directory with `node scripts/migrate-official-workflow.js <retained-staff-email>`. Add `--apply` to carry it out. The migration preserves original workflow values, complaint IDs, history and account references. It retires the other staff logins and enforces one active official with a database index.

## Database Models

### User

Stores identity, role, points, rank, trust score, and account status.

### Complaint

Stores complaint content, category, severity, department, zone, SLA, geolocation, media URLs, workflow status, assignee, AI suggestion, rating, comments, and resolution/rejection metadata.

### AIAssessment

Stores advisory preview data. Complaint holds the authoritative intake state, analysis and review history.

### Notification

Stores message-based notifications linked to users and optionally to complaints.

### PointsLedger

Stores every gamification reward action for auditing and display.

### ComplaintEvent

Stores complaint timeline history such as assignment, status change, comment, and rating actions.

## API Summary

### Auth APIs

- `POST /api/auth/register` - Register a citizen user
- `POST /api/auth/login` - Login and receive token
- `GET /api/auth/me` - Get the current logged-in user

### Complaint APIs

- `GET /api/complaints/taxonomy` - Get complaint categories and severity defaults
- `POST /api/complaints` - Create a complaint
- `GET /api/complaints` - Get complaint list for officials
- `GET /api/complaints/mine` - Get complaints created by the logged-in user
- `GET /api/complaints/:id/events` - Get complaint timeline events
- `GET /api/complaints/heatmap` - Get map points for complaint heatmap
- `GET /api/complaints/analytics/summary` - Get dashboard metrics
- `PATCH /api/complaints/:id/status` - Update complaint status
- `POST /api/complaints/:id/comments` - Add a comment
- `POST /api/complaints/:id/rating` - Submit citizen rating

### AI APIs

- `POST /api/ai/classify-complaint` - Classify complaint using AI
- `GET /api/ai/review-queue` - Get AI review queue
- `PATCH /api/ai/review-queue/:id/review` - Submit AI review decision

### Notification APIs

- `GET /api/notifications/mine` - Get my notifications
- `PATCH /api/notifications/:id/read` - Mark one notification as read
- `PATCH /api/notifications/read-all` - Mark all notifications as read
- `DELETE /api/notifications/:id` - Delete one notification
- `DELETE /api/notifications/mine/read` - Delete all read notifications

### User APIs

- `GET /api/users/:id` - Get user by id
- `GET /api/users/leaderboard` - Get citizen leaderboard
- `GET /api/users/me/gamification-summary` - Get points summary and badges
- `GET /api/users/me/points-ledger` - Get points history
- `GET /api/users` - List users for the official

## Environment Variables

### Frontend `.env`

```env
VITE_API_BASE_URL=http://localhost:5000/api
VITE_CLOUDINARY_CLOUD_NAME=
VITE_CLOUDINARY_UPLOAD_PRESET=
```

### Backend `server/.env`

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/nagar_nigraani
JWT_SECRET=
JWT_EXPIRES_IN=7d
CORS_ORIGIN=http://localhost:5173
GEMINI_API_KEY=replace_with_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash-lite
GEMINI_ENABLED=false
AI_DAILY_LIMIT=12
AI_USER_LIMIT=4
```

## Setup Instructions

### Install dependencies

Clone the repository and open a terminal in the folder containing both package.json and server/. Development checks used Node 24.19.0 and npm 11.17.0.

```bash
npm ci
```

### Try the disposable demo

Run these commands from the project root in separate terminals. Stop any existing API on port 5000 first.

```bash
npm --prefix server run demo
```

```bash
npm run dev
```

Open http://localhost:5173. Use citizen1@example.test or official1@example.test with the temporary password printed by the demo terminal. The demo creates two citizens, one official and two reports in a fresh local MongoDB instance. It ignores the configured database and Gemini key. It runs the API without the scheduled escalation worker. Stop it with Ctrl+C. Demo changes disappear on shutdown.

The first demo or test run downloads a MongoDB binary (about 600 MB on Windows) into server/node_modules/.cache. No separate database installation is needed for these commands.

### Run API tests

```bash
npm --prefix server test
```

The tests use a separate temporary database and loopback port. They exercise configuration, HTTP errors, registration, login, inactive accounts, role checks, repeated seeding and dashboard data after reconnecting.

### Use persistent storage

Copy .env.example to .env and server/.env.example to server/.env if those files do not already exist. Provide a running MongoDB URI and generate a private JWT_SECRET with the command below. Paste the result only into server/.env. Cloudinary is optional for resolution proof. See AI Flow to enable Gemini.

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
npm --prefix server run dev
```

Start the frontend in another terminal with `npm run dev`. The persistent server runs the scheduled escalation worker.

- Frontend: `http://localhost:5173`
- Backend health check: `http://localhost:5000/api/health`

## Project Structure

The repository uses npm workspaces with one root lockfile. Run `npm ci` from the repository root. The frontend reads the root `.env`. The API and worker use `server/.env`.

```text
apps/web/              React and Vite workspace
  src/                 Pages, components, API clients and UI utilities
  public/              Static assets
packages/contracts/    Shared department rules, SLA settings and category taxonomy
packages/runtime/      Shared models, authentication, configuration and HTTP utilities
services/auth/         Authentication and users
services/complaints/   Complaint lifecycle, analytics and review
services/ai/           Classification and triage worker
services/notifications/ Notification APIs
server/                Gateway and combined compatibility server
  scripts/             Demo environment and migration tools
  test/                Backend integration and unit tests
scripts/               Project launcher
e2e/                   Playwright browser tests
```

## Walkthrough

![Pune civic reporting landing page](doc/landing.png)

1. Select **Report an issue** on the home page. Create an account or sign in with a demo account. You can also choose an issue category first and carry it through sign-in. In the reporting form, enter a summary, choose a category and add details. Allow location access. For a local evaluation outside Pune, use Chrome DevTools → More tools → Sensors → Location → Other. Set latitude to 18.5204 and longitude to 73.8567. Restore the browser setting afterwards.
2. Submit the report. Sign in as official1@example.test via Official Login. Open **Manual review**, select one of the three departments and assign the report. Open it in the assigned queue to record a resolution.
3. Submit the resolution with or without a photo. Return to the citizen's tracking page, open **Resolved**, rate the outcome and refresh to verify it was saved.

![Official dashboard with the work queue and filters](doc/operations.png)

| Citizen dashboard | Report submission | Citizen feedback |
| --- | --- | --- |
| <img src="doc/resident.png" width="300" alt="Mobile citizen dashboard"> | <img src="doc/report.png" width="300" alt="Mobile report form with a Pune issue"> | <img src="doc/feedback.png" width="300" alt="Resolved report and five-star feedback"> |

![Official reviewing the assignment timeline](doc/assignment.png)

## Verification

Install both packages from the repository root as described above. Run the following commands from that same directory.

```bash
npm run lint
npm test
npm run build
npm run test:e2e
```

Local verification on Windows passed 18 Node tests, seven Chrome scenarios, lint and the production build. The browser checks include a landing page at five viewport widths, category selection through sign-in and the mobile official queue. A separate API restart check retrieved the same saved complaint.

The browser tests build an isolated preview on 127.0.0.1:5192 and a temporary API on port 5193. They use installed Chrome on Windows. On Linux or macOS first run `npx playwright install chromium`. External HTTPS services are blocked in the tests. The demo uses synthetic data and a random password. CI runs the same checks on pushes and pull requests.

## Implementation notes and limitations

- Reports are currently limited to the Pune bounding box. Coordinates are stored in longitude, latitude order. If reverse geocoding is unavailable the address defaults to Pune.
- The form attaches an Idempotency-Key to retried submissions. MongoDB enforces uniqueness per citizen. A retry repairs missing events and rewards. This is a multi-step operation and a failure without a retry can leave incomplete secondary records.
- Server-issued AI suggestions expire after 30 minutes and are bound to the submitting account and report text. Review decisions are logged on the complaint. A suggestion does not establish that a photo is authentic.
- Citizen history shows 20 reports per page. Tab counts apply to the current page. Heatmaps display up to 1,000 recent records within 90 days. The official queue still fetches all matching records.
- Resident evidence is stored privately in MongoDB. Resolution uploads require Cloudinary. External classification needs Gemini. Neither live provider is exercised in the automated tests.
- Pending before broader use are stricter assignment and comment permissions, citizen-only rating permissions and consolidation of the scheduled and on-read escalation logic. Use synthetic data for evaluation.

## AI-assisted development

I used the [Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) for five review and test-planning sessions. The table distinguishes findings checked against the repository from changes still under consideration.

| Activity | How Code0 helped | Independent check and outcome |
| --- | --- | --- |
| Trace a complaint | Mapped the frontend, gateway, services and shared MongoDB models. | Compared the [gateway routes](packages/runtime/config/services.js) with the [review router](services/complaints/src/reviews/reviewRoutes.js). The official assigns a department through the review endpoint. Removed an obsolete reassignment route from this README. |
| Review permissions | Flagged gaps in comment ownership and rating permissions. | Compared the [routes](services/complaints/src/complaints/complaintRoutes.js) and [controller](services/complaints/src/complaints/complaintController.js). Comments lack a citizen ownership check. Ratings check ownership but allow both roles. Both findings remain open. |
| Design retry and rating tests | Proposed duplicate submission and concurrent rating scenarios. | The [existing API tests](server/test/api.test.js) passed the interrupted-write retry scenario. The rating update requires a resolved, unrated report. The proposed concurrent test is pending and should accept either request as the winner. |
| Check AI fallback | Traced preview, background processing and manual review during outages. | The [gateway test](server/test/services.test.js) passed with AI stopped. Classification returned 503, the official assigned a report, and the citizen received a notification. Live Gemini and quota exhaustion were outside this check. |
| Review overdue complaints | Proposed one shared escalation processor and a test for overlapping requests. | Compared the [scheduled sweep](services/complaints/src/complaints/escalationService.js) with [request processing](services/complaints/src/complaints/complaintEscalation.js). The sweep can set the flag before the request writes history and notifications. Consolidation and concurrency tests remain proposed. |

Stitch supplied visual references. An AI coding assistant also helped with UI implementation, validation, test automation, the disposable demo and retry handling.

## Future Scope

- Multilingual support
- Push notifications
- Smarter assignment logic
- Stronger fraud and image manipulation detection
- Support for more cities beyond Pune
- More analytics and reporting options

## License

See [LICENSE](LICENSE) for the original terms and attribution.

