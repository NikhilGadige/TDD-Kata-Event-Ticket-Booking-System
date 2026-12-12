# Implementation plan

| Order | Scope | Expected evidence |
| --- | --- | --- |
| 1 | Fresh repository, project structure, and dependency setup | Setup commit and plan |
| 2 | Registration, login, expiring JWTs, and role checks | Red and green commits with API tests |
| 3 | Upcoming event listing, search filters, administrator CRUD, and seat additions | Red and green commits with API tests |
| 4 | Ticket booking, personal history, cancellation, and concurrent inventory updates | Red, green, and refactor commits with API tests |
| 5 | React and Tailwind attendee and administrator workflows | Frontend tests, build, and browser walkthrough |
| 6 | README, screenshots, test report, and original AI session history | Submission documentation and final verification |

FastAPI serves the REST contract. React consumes it using Vite's development proxy. MongoDB provides persistent storage and unique indexes. Booking and cancellation update the event's inventory and embedded booking record in a single atomic document update so a standalone MongoDB instance can enforce inventory consistency.

The Git history will preserve genuine failing tests before their implementation. Refactoring follows a passing suite. Each AI-assisted commit includes a co-author trailer. The GitHub repository is created by the candidate, and the local history is retained when the remote is attached.

## Assignment verification

| Assignment area | Verification |
| --- | --- |
| REST backend and persistent database | FastAPI serves the assignment routes, and the integration tests run against MongoDB. |
| Account authentication and administrator access | API and browser tests verify registration and login. Protected routes check JWTs and distinguish administrator access from attendee access. |
| Event data and administrator operations | The API schema defines every required event field. Tests cover creation, replacement of event details, deletion, seat additions, validation, and duplicate codes on creation and update. |
| Upcoming events and search | API tests cover start-time ordering, name, venue, category, date and price ranges. Browser tests verify listing, category shortcuts, and name search. |
| Booking and inventory | Tests cover integer validation, available capacity, past events, and concurrent booking. Successful bookings retain the owner, event, count, price at purchase, booking time, and status. |
| Personal bookings and cancellation | Tests cover owner-only access to cancellation, the start-time cutoff, status, stock restoration, repeated cancellation, and concurrent cancellation. The browser workflow verifies the reservation and restored availability. |
| Responsive attendee and administrator UI | The HTML5, React, CSS and Tailwind SPA has sign-in and registration, event discovery, quantity selection, a disabled booking action when unavailable, personal booking history, and organizer forms. Browser tests and screenshots cover desktop and mobile. |
| TDD, Git, and fresh repository | Git history starts with this kata’s setup on December 12, 2026. The [test report](test-report.md#red-green-and-refactor-evidence) links test-first, passing implementation, and refactor milestones. |
| AI co-authorship and disclosure | AI-assisted commits carry a co-author trailer. The [README](../README.md#my-ai-usage) explains the tools, how they were used, and their effect on the workflow. |
| Setup, screenshots, and test report | The repository contains the project, [README](../README.md), [screenshots](../README.md#screenshots), [technical guide](technical-guide.md), and [test report](test-report.md). |
| Public repository or verified bundle | **Pending.** Authenticated Git operations work. Anonymous GitHub requests returned 404. Make the repository public and verify anonymous access, or submit a verified Git bundle. |
| Original AI sessions | **Pending.** Add the original exports or public share links for every assessment AI session to [`prompts/`](../prompts/). |
| Live deployment | Optional under the assignment. The README documents the local run. |
