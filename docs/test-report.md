# Test report

Verified December 12, 2026 on Windows with Python 3.11.9, Node.js 20.18.0, MongoDB 8.0.1, and Chrome 158.0.8127.108.

| Suite | Result | Coverage |
| --- | --- | --- |
| FastAPI integration tests against MongoDB | 27 passed | 96% line coverage across the backend package |
| Playwright browser workflows | 6 passed | Public landing, responsive navigation, smooth and reduced-motion scrolling, password visibility, category onboarding, empty-state actions, booking and cancellation, and organizer event management |
| Vite production build | Passed | React and Tailwind compiled into `frontend/dist` |

The API suite exercises registration and login, expired tokens, administrator authorization, unique event codes, combined search, invalid seat and ticket counts, booking price snapshots, cancellation ownership and deadlines, and deleted-event history. It also sends four concurrent requests for the last seat and four concurrent cancellation requests. Each operation succeeds once, and inventory returns to its original value after cancellation.

The browser tests exercise the React application over HTTP through Vite and FastAPI. They seed public-facing sample events through the authenticated API and verify the booking and cancellation side effects in the UI. Each test suite uses its own temporary MongoDB database and removes it after use.

The category onboarding scenario intercepts the event list only to verify both filtered and unfiltered empty states. It checks that the selected category reaches the API request, that clearing filters restores the default view, and that the empty booking view returns to discovery.

The authentication form scenario checks that the password starts hidden, can be shown by keyboard or pointer, retains its value when toggled, and can be hidden again in both sign-in and registration. The browser suite also verifies that smooth scrolling is disabled when reduced motion is enabled.

Desktop and 390-pixel mobile captures were reviewed for the redesigned landing page. A separate smoke check confirmed that Uvicorn loads the backend environment file and connects to the local MongoDB service.

Backend coverage measured 341 statements with 14 uncovered. The test client emitted a dependency deprecation warning about Starlette’s HTTP transport. The browser runner emitted a Node color configuration notice in this environment.

## Reproduce

Install the project dependencies and start MongoDB as described in the [README](../README.md). The commands below start from the repository root in PowerShell.

```powershell
Push-Location backend
..\.venv\Scripts\python.exe -m pytest -q --cov=booking --cov-report=term-missing
Pop-Location

Push-Location frontend
npx playwright install chromium
$env:PYTHON_COMMAND = '..\.venv\Scripts\python.exe'
npm test -- --workers=1
npm run build
Pop-Location
```

On macOS or Linux, use `../.venv/bin/python` in both locations and set `PYTHON_COMMAND` with `export`. Configure `TEST_MONGODB_URI` if the test database server uses a different connection string. The browser tests start their own API and Vite servers on ports 8011 and 5175. Set `BROWSER_CHANNEL=chrome` to run against an installed Chrome browser or use Playwright’s bundled Chromium.

Run the browser suite with `CAPTURE_SCREENSHOTS=1` to regenerate the README screenshots from the passing workflows.

## Red, green, and refactor evidence

| Slice | Red run | Passing implementation |
| --- | --- | --- |
| Authentication | `e85dbdd` · 4 failed with missing routes | `607151c` · 4 passed |
| Event management and discovery | `965b96a` · 9 failed with missing routes | `1d2b3e9` · 13 total passed |
| Booking and cancellation | `7a76059` · 13 failed before booking routes existed | `2b94c3c` · 26 total passed |
| MongoDB dependency refactor | Tests carried forward | `b5a4810` · 26 passed |
| Browser workflows | `7129c9c` · 3 failed awaiting absent UI | `320522f` · 3 passed |
| Administrator access to past events | `e01a7cf` · failed because the requested role restriction was missing | `f8d13f8` · 27 total backend tests passed |
| Public landing and category filters | `127db60` · 3 failed awaiting the new landing and filters | `3c33774` · 4 browser workflows passed |
| Category onboarding and empty-state navigation | `5572419` · failed awaiting the category entry point | `d41960e` · 5 browser workflows passed |
| Password visibility and smooth navigation | `ec98df0` · failed awaiting the visibility toggle | `0aae79a` · 6 browser workflows passed |
