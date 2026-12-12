# Gather · Event Ticket Booking System

Gather is a full-stack TDD kata for discovering upcoming events, reserving tickets, and managing event inventory. Attendees can search by event name, venue, category, date range, and price range. Organizers can create, edit, delete, and add seats to events. Each attendee can see and cancel their own eligible bookings.

The REST API uses Python, FastAPI, and MongoDB. The single-page application uses HTML5, CSS, Tailwind, and React. Node.js runs Vite, the frontend build, and the Playwright suite.

## Local setup

Install Python 3.11+, Node.js 20+, and MongoDB Community Server 8. Start MongoDB before the API. The default URI is `mongodb://127.0.0.1:27017`. A local MongoDB service, a container, or an external MongoDB URI can provide persistence.

### Start the API on Windows

Run these PowerShell commands from the repository root. Choose your own administrator password.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements-test.txt
$env:JWT_SECRET = python -c "import secrets; print(secrets.token_hex(32))"
$env:ADMIN_EMAIL = 'organizer@example.com'
$env:ADMIN_PASSWORD = 'replace-with-your-password'
Set-Location backend
..\.venv\Scripts\python.exe -m uvicorn booking.main:create_app --factory --reload
```

### Start the API on macOS or Linux

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements-test.txt
export JWT_SECRET="$(.venv/bin/python -c 'import secrets; print(secrets.token_hex(32))')"
export ADMIN_EMAIL='organizer@example.com'
export ADMIN_PASSWORD='replace-with-your-password'
cd backend
../.venv/bin/python -m uvicorn booking.main:create_app --factory --reload
```

The API runs at `http://127.0.0.1:8000`. Open `/docs` on that server for the interactive OpenAPI reference. To change MongoDB settings, set `MONGODB_URI` and `MONGODB_DATABASE` before starting the API. The default database is `ticket_booking`. Use a stable `JWT_SECRET` of at least 32 bytes to keep existing sessions valid across restarts.

### Start the frontend

In a second terminal, run these commands from the repository root.

```bash
cd frontend
npm ci
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` to FastAPI. Sign in with the configured administrator credentials, open **Manage events**, and create an event with a future start time and available seats. Sign out and create a separate attendee account to try browsing, booking, and cancellation. The app displays times in the browser’s timezone and prices in USD.

To build the frontend, run `npm run build` from `frontend`. Serve the generated `frontend/dist` files with `/api` routed to FastAPI on the same origin.

## Screenshots

**Event discovery and availability**

![Upcoming events with search and a sold-out event](docs/screenshots/events.png)

**Attendee booking history**

![A confirmed booking with a cancellation action](docs/screenshots/my-bookings.png)

**Organizer event management**

![Organizer list with edit, add seats, and delete controls](docs/screenshots/admin.png)

## Tests and technical documentation

- [Test report and reproduction commands](docs/test-report.md)
- [API contract and data model](docs/technical-guide.md)
- [Implementation plan and assignment coverage](docs/implementation-plan.md)

Git records the failing tests, passing implementations, and a backend refactor as separate commits. View the development sequence with `git log --reverse --oneline`.

## My AI Usage

I used **OpenAI Codex** to read the assessment, map its requirements to test cases, and build the FastAPI and React application. Codex wrote and ran failing tests before implementing the backend features and browser workflows. It also helped verify MongoDB persistence, concurrent inventory updates, and the final UI in Playwright. **OpenAI ImageGen** generated the stage photograph used on the dashboard and sign-in screen. Its prompt and output are recorded in the [technical guide](docs/technical-guide.md#artwork).

AI shortened the path from the assignment to executable tests and made it practical to check edge cases such as two people competing for the last seat. The red and green commits give reviewers a way to trace the implementation back to observable behavior, while the integration tests exercise the actual database and browser. The main design trade-off is the use of a single event document for inventory and booking history. It permits atomic updates on a standalone MongoDB instance and sets a per-event storage limit.

AI-assisted commits include a `Co-authored-by` trailer. The [prompts directory](prompts/) is the submission location for the original assessment conversations.
