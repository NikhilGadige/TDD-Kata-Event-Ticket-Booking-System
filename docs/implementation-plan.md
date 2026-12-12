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
