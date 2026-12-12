# Gather · Event Ticket Booking System

Gather is a full-stack TDD kata for discovering upcoming events, reserving tickets, and managing event inventory. Attendees can search by event name, venue, category, date range, and price range. Organizers can create, edit, delete, and add seats to events. Each attendee can see and cancel their own eligible bookings.

The REST API uses Python, FastAPI, and MongoDB. The single-page application uses HTML5, CSS, Tailwind, and React. Node.js runs Vite, the frontend build, and the Playwright suite.

## Local setup

Install Python 3.11+, Node.js 20+, and MongoDB Community Server 8. Start MongoDB before the API. The default URI is `mongodb://127.0.0.1:27017`. A local MongoDB service, a container, or an external MongoDB URI can provide persistence.

### Configure the backend environment

Create **`backend/.env`** by copying [`backend/.env.example`](backend/.env.example). This file is ignored by Git. Generate a secret with `python -c "import secrets; print(secrets.token_hex(32))"` and paste the output into `JWT_SECRET`. Choose your own administrator password.

| Variable | Local value |
| --- | --- |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017` for the local MongoDB service |
| `MONGODB_DATABASE` | `ticket_booking` |
| `JWT_SECRET` | Generated secret of at least 32 bytes |
| `ADMIN_EMAIL` | Email for the initial administrator |
| `ADMIN_PASSWORD` | Password of at least 8 characters for the initial administrator |

Set both administrator fields to bootstrap an account, or leave both empty. If the account already exists, use its original password. Keep the same JWT secret across restarts to preserve existing sessions.

### Start the API on Windows

Run these PowerShell commands from the repository root. If you already created and configured `backend/.env`, skip the copy step.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements-test.txt
if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
# Fill in backend/.env before starting the API.
Set-Location backend
..\.venv\Scripts\python.exe -m uvicorn booking.main:create_app --factory --env-file .env --reload
```

### Start the API on macOS or Linux

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements-test.txt
cp -n backend/.env.example backend/.env
# Fill in backend/.env before starting the API.
cd backend
../.venv/bin/python -m uvicorn booking.main:create_app --factory --env-file .env --reload
```

The API runs at `http://127.0.0.1:8000`. Open `/docs` on that server for the interactive OpenAPI reference. The API also accepts process environment variables, which take precedence over values in the file.

### Start the frontend

In a second terminal, run these commands from the repository root.

```bash
cd frontend
npm ci
npm run dev
```

Open `http://localhost:5173`. The frontend needs no environment file for the default setup. Vite proxies `/api` to FastAPI at `http://127.0.0.1:8000`. If you change the API port, set `API_PROXY_TARGET` in the frontend terminal before starting Vite.

Sign in with the configured administrator credentials, open **Manage events**, and create an event with a future start time and available seats. Sign out and create a separate attendee account to try browsing, booking, and cancellation. The app displays times in the browser’s timezone and prices in USD.

To build the frontend, run `npm run build` from `frontend`. Serve the generated `frontend/dist` files with `/api` routed to FastAPI on the same origin.

## Screenshots

**Public landing page**

![Gather landing page with a sample ticket, event photography, and category gallery](docs/screenshots/landing.png)

[View the mobile landing page](docs/screenshots/landing-mobile.png)

**Event discovery and availability**

![Upcoming events with search and a sold-out event](docs/screenshots/events.png)

[View the empty event catalogue](docs/screenshots/events-empty.png)

**Attendee booking history**

![A confirmed booking with a cancellation action](docs/screenshots/my-bookings.png)

[View the glass booking form](docs/screenshots/booking-form.png)

**Organizer event management**

![Organizer list with edit, add seats, and delete controls](docs/screenshots/admin.png)

## Tests and technical documentation

- [Test report and reproduction commands](docs/test-report.md)
- [API contract and data model](docs/technical-guide.md)
- [Implementation plan and assignment verification](docs/implementation-plan.md)

Git records the failing tests, passing implementations, and a backend refactor as separate commits. View the development sequence with `git log --reverse --oneline`.

## My AI Usage

I used **OpenAI Codex** to read the assessment, map its requirements to test cases, and build the FastAPI and React application. Codex wrote and ran failing tests before implementing the backend features and browser workflows. It also helped verify MongoDB persistence, concurrent inventory updates, and the final UI in Playwright. **OpenAI ImageGen** generated the stage photograph used on the dashboard and sign-in screen. Its prompt and output are recorded in the [technical guide](docs/technical-guide.md#artwork).

AI shortened the path from the assignment to executable tests and made it practical to check edge cases such as two people competing for the last seat. The red and green commits give reviewers a way to trace the implementation back to observable behavior, while the integration tests exercise the actual database and browser. The main design trade-off is the use of a single event document for inventory and booking history. It permits atomic updates on a standalone MongoDB instance and sets a per-event storage limit.

AI-assisted commits include a `Co-authored-by` trailer. The [prompts directory](prompts/) is the submission location for the original assessment conversations.
