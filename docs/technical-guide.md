# Technical guide

## REST API

Send the token returned by login as `Authorization: Bearer <access_token>`. JWTs expire two hours after issuance. An administrator account is bootstrapped at application startup when both `ADMIN_EMAIL` and `ADMIN_PASSWORD` are set. Startup creates the account once. Subsequent startups leave its stored credentials in place. Registration creates attendee accounts and stores passwords as Argon2 hashes.

| Method and path | Access | Result |
| --- | --- | --- |
| `POST /api/auth/register` | Public | Create an attendee from `email` and `password` |
| `POST /api/auth/login` | Public | Return a JWT and user details |
| `GET /api/events` | Signed in | Upcoming events sorted by start time |
| `GET /api/events?include_past=true` | Admin | List active event records for organizer management, including past events |
| `GET /api/events/search` | Signed in | Filter upcoming events |
| `POST /api/events` | Admin | Create an event with its initial `seats_available` |
| `PUT /api/events/{id}` | Admin | Replace event details. Use the seat endpoint for inventory changes |
| `DELETE /api/events/{id}` | Admin | Remove an event from listings |
| `POST /api/events/{id}/add-seats` | Admin | Increase capacity and availability using `{"seats": 50}` |
| `POST /api/events/{id}/book` | Signed in | Book tickets using `{"tickets": 2}` |
| `GET /api/bookings/me` | Signed in | List the caller’s bookings, newest first |
| `POST /api/bookings/{id}/cancel` | Booking owner | Cancel a confirmed booking and restore its seats before the event starts |

Write an event with `code`, `name`, `venue`, `category`, `starts_at`, and `ticket_price`. Supply `seats_available` when creating it. Use an ISO 8601 timestamp with a timezone offset for `starts_at`. Codes are trimmed and normalized to uppercase before checking uniqueness.

Search accepts any combination of `name`, `venue`, `category`, `date_from`, `date_to`, `min_price`, and `max_price`. Name and venue use case-insensitive substring matching. Category uses case-insensitive exact matching. Date and price bounds are inclusive. Date-only values use UTC day boundaries. The browser sends timestamp bounds for the user’s local date.

Successful creates and bookings return `201`. Event deletion returns `204`. An invalid or expired session returns `401`, a role or ownership failure `403`, a missing record `404`, a business conflict such as exhausted inventory `409`, and input validation errors `422`. See the live OpenAPI reference for response schemas.

## Persistence and consistency

- **Users** have a MongoDB object ID, unique normalized email, Argon2 password hash, and role. The API resolves the account referenced by the JWT on each protected request.
- **Events** have a MongoDB object ID, unique code, descriptive details, start time, price in integer cents, capacity, current seat count, and a deletion marker. The API exposes unit prices and totals as decimal currency amounts.
- **Bookings** are embedded in the event document. Each entry contains an ID, owner, event name and venue at purchase, ticket count, immutable total in cents, booking time, and status. The event ID comes from the parent document. The current event start time determines cancellation eligibility.
- Booking checks the event start time and available seats in the same MongoDB operation that decrements inventory and appends the booking. The operation captures the current ticket price while applying the inventory update.
- Cancellation matches a confirmed booking and a future event in the same update that increments inventory and changes the booking status. Concurrent requests can restore the seats only once.
- Deletion retains the event document and its code to preserve booking history. A confirmed booking for a deleted event is still cancellable before its start time. The organizer view includes past events, while attendee discovery remains limited to upcoming events.

Embedding keeps each inventory mutation atomic on a standalone MongoDB instance. MongoDB’s document size limits the history that can be stored for a single event. Large events would benefit from a booking collection and transactions on a replica set.

## Artwork

The public landing page introduces the booking workflow, previews a sample ticket and lets visitors pick a category before registration. The selected category carries through to their first event search. The dark theme uses self-hosted Host Grotesk for headings and Instrument Sans for body copy. The event dashboard highlights the first bookable event in the current results and offers relevant actions for empty views. Entrance, feedback and hover motion respect the browser’s reduced-motion preference.

The bundled [stage photograph](../frontend/public/stage.png) was generated using the built-in OpenAI ImageGen tool with this prompt.

> Photorealistic editorial photograph for the right half of a sophisticated live event discovery dashboard hero. Very wide crop. A small anonymous audience seen from behind in silhouette in a dark indoor venue. Cyan spotlights and purple haze converge on a small distant stage, especially on the right. Black plum shadows on the left for a gradient into a dark interface. Cinematic low-light event photography, slight natural grain, crisp highlights, realistic atmospheric texture. No readable text, no logos, no lettering or watermarks.

The built-in OpenAI ImageGen tool also generated the [event category contact sheet](../frontend/public/event-categories.png) used in the gallery and category artwork on event cards.

> Create one 3:2 landscape photographic contact sheet intended for use as a four-category sprite on a dark event-ticketing site. Exactly four equally sized edge-to-edge quadrants in a precise 2×2 grid, no margins, no gutters, no borders. Top left: electrifying live concert with a warm coral-lit singer in silhouette amid violet stage light and audience. Top right: modern design conference, speaker on a deep cobalt stage, audience silhouettes and luminous abstract screen, no readable text. Bottom left: dramatic indoor basketball game, amber court lighting, two athletes near the hoop, authentic motion. Bottom right: theatre performance with rose-wine curtains and a performer in a warm spotlight on a moody stage. Each quadrant is an independent professionally composed wide editorial photograph, distinct palette and centered subject suitable to crop. Deep shadows, soft photographic grain, believable anatomy. No lettering, watermarks, fake UI or team logos.
