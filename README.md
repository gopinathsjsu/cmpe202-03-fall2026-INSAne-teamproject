# INSAne

> Insane Stays lets customers search and book vacation rentals on a map, hosts list and manage their properties, and admins approve what goes live.

An end-to-end vacation rental booking and management platform (similar to Airbnb), built for CS 202 — Software Engineering.

---

## Table of Contents

- [Team](#team)
- [Project Journal](#project-journal)
- [Product & Sprint Backlog](#product--sprint-backlog)
- [Feature Set](#feature-set)
- [Tech Stack](#tech-stack)
- [Architecture & Diagrams](#architecture--diagrams)
- [UI Wireframes](#ui-wireframes)
- [Design Decisions](#design-decisions)

---

## Team

**Team Name:** INSAne

| Name | GitHub | Component Owned | Areas of Contribution |
|------|--------|-----------------|----------------------|
| Alice Dao | [@alicemdao](https://github.com/alicemdao) | Messaging and wishlists (bonus features), frontend UI | Guest to host messaging with message search, wishlists, "booked today" count, photo listings and gallery, UI design, admin dashboard, and host pages |
| Suhail Tailor | [@Sptailor](https://github.com/Sptailor) | External APIs and location features (Google Maps, OpenStreetMap, Open-Meteo); project documentation | **Location:** address autocomplete, geocoding, distance search and listing maps; OpenStreetMap fallback and a daily Google usage cap; nearby hospitals, pharmacies, schools and grocery stores; weather for your stay; Search this area on the map; listings outside the US with 12 world demo stays. **Search:** search by property name, price sorting and cost rating. **Quality:** backend tests. **Docs:** README feature checklist and design decisions; component, deployment and ER diagrams; 20 UI wireframes; project journal with the weekly scrum report structure, sprint backlog and burndown (with the Google Sheet); XP core values. |
| Ishita Prakash | [@prakashishita](https://github.com/prakashishita) | Customer, host and admin features | **Customer:** user registration, login, and account management; browse and search vacation properties; search by location, property name, or map area; sort properties by highest rating; view property details, images, amenities, and reviews; book properties and cancel reservations; booking confirmation confetti animation; rate and review properties; message hosts directly. **Host:** host dashboard; add and edit property listings; manage property photos, prices, and availability; view customer bookings; communicate with customers. **Admin:** admin dashboard; approve and reject property listings; host–admin support messaging |
| Navaneeth Puklath | [@NavaneethPuklath](https://github.com/NavaneethPuklath) |Booking and availability system, AWS deployment and CI/CD, authentication and account experience, frontend theming.| Implemented booking availability with date validation, backend APIs, property-details booking flow, and automated tests; improved authentication, account pages, and login behavior; added dark/light mode, shared header and footer, and hero slideshow; created database migrations and seed data; and deployed the frontend and backend to AWS using GitHub Actions, EC2, ALB, S3, and CloudFront.|

> Each member owns at least one software component. Contribution summaries are updated at the end of each sprint.

---

## Project Journal

📓 **[Project Journal](docs/journal/)** — 8 weekly scrum reports across 5 sprints, starting 12 October 2026

The journal contains:

- **Weekly Scrum Report** — for each member: what they worked on, what they plan next, and what is blocked waiting on a teammate ([week 1](docs/journal/week-01.md) to [week 8](docs/journal/week-08.md))
- **Sprint Backlog** — stories per sprint ([sprint-backlog.md](docs/journal/sprint-backlog.md))
- **Burndown Chart** — stories remaining at each week's end ([Google Sheet](https://docs.google.com/spreadsheets/d/1WUPXNpYM7RfTzPQjqO0MUX6zpi2Jj3InOt_AWeg7hrE/edit?usp=sharing), with a copy in [burndown.md](docs/journal/burndown.md))

### XP Core Values

We selected two XP core values to follow throughout the project: **Communication** and **Feedback**.

1. **Communication** — everyone knows who owns what, what is in progress, and what is blocked.
   - The [team table](#team) lists the component each member owns, so questions go straight to the right person.
   - The team met about once a week. Each [weekly scrum report](docs/journal/README.md) records, for each member, what they worked on, what they plan next, and what is blocked waiting on a teammate.
   - Work goes through pull requests from feature branches, so the PR history shows what changed and why.
   - Setup and deployment steps are written down ([AWS deployment](docs/aws-github-deployment.md), [Google Maps setup](docs/google-maps-setup.md)), so anyone on the team can run the app without asking.

2. **Feedback** — we find out quickly whether a change works.
   - Every pull request runs CI: frontend lint, tests and build, plus backend tests and a Docker image build. The results show on the PR before it is merged.
   - The project has automated tests: 195 backend tests and 72 frontend tests.
   - New features are tried on the `develop` branch and run locally before they are merged into `main`.
   - When a merged change caused problems, we undid it at once: PR #26 reverted PR #25 the same day, and the admin dashboard came back later in a reworked PR.

---

## Product & Sprint Backlog

| Artifact | Link |
|----------|------|
| Product Backlog | [INSAne Task Board](https://github.com/orgs/gopinathsjsu/projects/182) (every story, with its sprint, owner and status) |
| Sprint Backlog | [Scrum Backlog and Burndown sheet](https://docs.google.com/spreadsheets/d/1WUPXNpYM7RfTzPQjqO0MUX6zpi2Jj3InOt_AWeg7hrE/edit?usp=sharing) (one tab per sprint) · copy in [docs/journal/sprint-backlog.md](docs/journal/sprint-backlog.md) |
| Task Board | [INSAne Task Board](https://github.com/orgs/gopinathsjsu/projects/182) |
| Burndown Chart | [Scrum Backlog and Burndown sheet](https://docs.google.com/spreadsheets/d/1WUPXNpYM7RfTzPQjqO0MUX6zpi2Jj3InOt_AWeg7hrE/edit?usp=sharing) (Burndown tab) · copy in [docs/journal/burndown.md](docs/journal/burndown.md) |

---

## Feature Set

All APIs accept and return **JSON**, with input validation and error handling. Access is gated by role.

### 👤 Customer

- [x] Register / Login as Customer
- [x] Search rentals by date, time, # guests, duration, availability
- [x] Optional search filters: city / state / zip code
- [x] Address search via Google Maps integration
- [x] Browse results with photos, amenities, cost rating, reviews & ratings, and # of times booked today — includes a cost rating ($ / $$ / $$$) and price sorting
- [x] View listing locations on Google Maps
- [x] Search this area — move or zoom the results map, then show only the stays inside it
- [x] Listings around the world — hosts can list in any country (state and postal code optional outside the US), plus 12 world demo stays from Kyoto to Cusco (`npm run seed:listings`)
- [x] See nearby hospitals, pharmacies, schools, and grocery stores on each listing — found automatically from the listing's address ([details](docs/google-maps-setup.md#how-it-works))
- [x] See the weather for your stay on each listing — the forecast for stays in the next 16 days, or last year's weather for the same dates further out ([Open-Meteo](https://open-meteo.com/), free, no key)
- [x] Book a stay (max. 14 days)
- [x] Cancel a booking
- [x] Submit reviews and ratings on past bookings
- [x] Message a host about a listing (added post-MVP — in-app inbox)
- [x] Save listings to a wishlist (added post-MVP)

### 🏠 Host

- [x] Register / Login as Host
- [x] Add a new listing
- [x] Remove a listing
- [x] View my listings
- [x] Add / update name, address, contact info, hours, available booking times, max # guests
- [x] Add / update descriptions, photos
- [x] Analytics dashboard — rentals and bookings by zip code over 30 / 60 / 90 day periods, scoped to my listings, plus bookings per day and results for each listing (`/host/analytics`, API `GET /api/properties/mine/analytics?days=30|60|90`)
- [x] Cancel a customer's upcoming reservation on my listing — the guest sees it as cancelled and the dates open up again (`PATCH /api/bookings/:id/host-cancel`)
- [x] Message a customer about their booking (added post-MVP — in-app inbox)

### 🛡️ Admin

- [x] Login as Admin
- [x] Remove incomplete or inaccurate listings (via reject)
- [x] Approve new rentals for inclusion on the app
- [x] Analytics dashboard — rentals and bookings by zip code over 30 / 60 / 90 day periods, across all listings (Overview tab of `/admin`, API `GET /api/admin/analytics?days=30|60|90`)

> Legend: `[x]` done · `[~]` partially done · `[ ]` not started. Last verified against `main` @ `aecf07a` (7 Dec 2026).

---

## Tech Stack

| Layer | Tech | Owner |
|-------|------|-------|
| Frontend | React.js | |
| Backend | Node.js | |
| Database | PostgreSQL | |
| External APIs | Google Maps JavaScript, Geocoding & Places API, with OpenStreetMap (Nominatim, Overpass) as a free fallback ([setup](docs/google-maps-setup.md)); Open-Meteo for weather | Suhail Tailor |
| Frontend Hosting | AWS S3 + CloudFront — static build of `frontend/dist`, deployed by GitHub Actions ([workflow](.github/workflows/deploy-frontend.yml), [setup](docs/frontend-s3-cloudfront-deployment.md)) | |
| Backend Hosting | Docker container (`node:22-alpine`) on AWS — intended to run behind an Auto Scaling EC2 cluster + Load Balancer ([Dockerfile](backend/Dockerfile)) | |
| CI/CD | GitHub Actions | |
| Testing | GitHub Actions: frontend lint/build, backend unit tests (Node built-in test runner, `npm test` in `backend/`), and backend Docker image validation | |

---

## Architecture & Diagrams

### Component Diagram

![Component diagram](docs/diagrams/component-diagram.png)

Editable source: [component-diagram.drawio](docs/diagrams/component-diagram.drawio) (open in [diagrams.net](https://app.diagrams.net)).

### Deployment Diagram

![Deployment diagram](docs/diagrams/deployment-diagram.png)

Editable source: [deployment-diagram.drawio](docs/diagrams/deployment-diagram.drawio).

### Google Maps Integration Flow

```mermaid
flowchart LR
    Host[Host saves listing] --> API[Backend API]
    API --> Save[(PostgreSQL)]
    API -. background .-> Geo{Geocoding}
    Geo -->|key set, under daily limit| G[Google Geocoding API]
    Geo -->|no key, limit reached, or Google fails| N[OpenStreetMap Nominatim]
    Geo --> Coords[Store latitude / longitude]
    Coords --> Near{Nearby places}
    Near -->|Google available| P[Google Places API]
    Near -->|otherwise| O[OpenStreetMap Overpass]
    Near --> Save
    Customer[Customer] --> Web[React frontend]
    Web --> JS[Google Maps JavaScript API]
    Web --> API
```

Saving a listing never waits on Google: the address is geocoded in the background, and the nearby hospitals, pharmacies, schools, and grocery stores are looked up right after. Details are in [docs/google-maps-setup.md](docs/google-maps-setup.md).

### Database Schema

![ER diagram](docs/diagrams/er-diagram.png)

Editable source: [er-diagram.drawio](docs/diagrams/er-diagram.drawio) (open in [diagrams.net](https://app.diagrams.net)).

The database is PostgreSQL. [schema.sql](backend/database/schema.sql) creates the core tables, and the migrations listed in [backend/scripts/migrate.js](backend/scripts/migrate.js) add the rest. They run in order on every deploy (`npm run migrate`).

| Table | What it stores |
|-------|----------------|
| `users` | Every account. `role` is `customer`, `host` or `admin`. |
| `properties` | Listings, owned by a host. A new listing is `pending` until an admin approves it. |
| `bookings` | Reservations. The database stops two confirmed bookings of the same listing from overlapping. |
| `reviews` | One review per booking, rated 1 to 5. |
| `wishlist_items` | Listings a user has saved. |
| `conversations`, `messages` | Guest-to-host messages, one conversation per guest and listing. |
| `support_conversations`, `support_messages` | Host-to-admin support chat, one conversation per host. |
| `property_nearby_places` | Hospitals, pharmacies, schools and grocery stores near each listing, from Google Places or OpenStreetMap. |

#### Mock data

All listings, guests, bookings, reviews and messages are made up. Listing addresses are neighborhood-level or public downtown locations, never real homes, and the photos come from Unsplash.

| Seed | What it adds |
|------|--------------|
| `npm run seed:accounts` | The team's shared test logins: an admin, hosts and a customer (`@example.com`) |
| `npm run seed:listings` | A demo host with 24 approved listings: 12 in the US and 12 around the world, from Kyoto to Cusco. Each one gets map coordinates. |
| [seed_us_properties.sql](backend/database/seed_us_properties.sql) | 36 listings across 22 US states for the test host |
| [seed_properties.sql](backend/database/seed_properties.sql) | 11 more demo listings for the test host |
| `npm run seed:messages` | Demo guest accounts and their conversations with hosts |
| `npm run seed:bookings` | Past stays, a cancellation and today's bookings for the demo guest, some with reviews |
| [sample_property_reviews.sql](backend/database/seeds/sample_property_reviews.sql) | 10 demo customers, with past bookings and 1 to 5 star reviews on 12 listings |

The seeds are for local development and the demo. All of them are safe to run more than once.

---

## UI Wireframes

One low-fidelity wireframe per screen, drawn from the current app. Each has a PNG and an editable source in [`docs/wireframes/`](docs/wireframes/) (open the `.drawio` files in [diagrams.net](https://app.diagrams.net)).

| # | Screen | Role | Wireframe |
|---|--------|------|-----------|
| 01 | Home and search | Everyone | [PNG](docs/wireframes/01-home-search.png) · [source](docs/wireframes/01-home-search.drawio) |
| 02 | Log in | Everyone | [PNG](docs/wireframes/02-login.png) · [source](docs/wireframes/02-login.drawio) |
| 03 | Create an account | Customer, Host | [PNG](docs/wireframes/03-register.png) · [source](docs/wireframes/03-register.drawio) |
| 04 | Listing details and booking | Customer (guests can view) | [PNG](docs/wireframes/04-listing-details.png) · [source](docs/wireframes/04-listing-details.drawio) |
| 05 | My bookings | Customer | [PNG](docs/wireframes/05-my-bookings.png) · [source](docs/wireframes/05-my-bookings.drawio) |
| 06 | Write a review | Customer | [PNG](docs/wireframes/06-write-review.png) · [source](docs/wireframes/06-write-review.drawio) |
| 07 | Wishlist | Customer | [PNG](docs/wireframes/07-wishlist.png) · [source](docs/wireframes/07-wishlist.drawio) |
| 08 | Messages | Customer, Host | [PNG](docs/wireframes/08-messages.png) · [source](docs/wireframes/08-messages.drawio) |
| 09 | Chat popup | Customer, Host | [PNG](docs/wireframes/09-chat-popup.png) · [source](docs/wireframes/09-chat-popup.drawio) |
| 10 | Account | Every signed-in user | [PNG](docs/wireframes/10-account.png) · [source](docs/wireframes/10-account.drawio) |
| 11 | Host dashboard (my listings) | Host | [PNG](docs/wireframes/11-host-dashboard.png) · [source](docs/wireframes/11-host-dashboard.drawio) |
| 12 | Add a listing | Host | [PNG](docs/wireframes/12-add-listing.png) · [source](docs/wireframes/12-add-listing.drawio) |
| 13 | Edit a listing | Host | [PNG](docs/wireframes/13-edit-listing.png) · [source](docs/wireframes/13-edit-listing.drawio) |
| 14 | Host reservations | Host | [PNG](docs/wireframes/14-host-reservations.png) · [source](docs/wireframes/14-host-reservations.drawio) |
| 15 | Contact admin / Admin support inbox | Host, Admin | [PNG](docs/wireframes/15-support-inbox.png) · [source](docs/wireframes/15-support-inbox.drawio) |
| 16 | Admin dashboard: analytics | Admin | [PNG](docs/wireframes/16-admin-analytics.png) · [source](docs/wireframes/16-admin-analytics.drawio) |
| 17 | Admin dashboard: properties | Admin | [PNG](docs/wireframes/17-admin-properties.png) · [source](docs/wireframes/17-admin-properties.drawio) |
| 18 | Admin dashboard: approvals | Admin | [PNG](docs/wireframes/18-admin-approvals.png) · [source](docs/wireframes/18-admin-approvals.drawio) |
| 19 | Photo viewer | Everyone | [PNG](docs/wireframes/19-photo-viewer.png) · [source](docs/wireframes/19-photo-viewer.drawio) |
| 20 | Admin: add or edit a property | Admin | [PNG](docs/wireframes/20-admin-property-dialog.png) · [source](docs/wireframes/20-admin-property-dialog.drawio) |
| 21 | Host analytics | Host | [PNG](docs/wireframes/21-host-analytics.png) · [source](docs/wireframes/21-host-analytics.drawio) |

---

## Design Decisions

### Stack

| Decision | Rationale | Alternatives Considered |
|----------|-----------|------------------------|
| React single-page app built with Vite, with React Router for pages | The app has many interactive screens (search, maps, booking, inbox, dashboards) that share one header and one signed-in session, and a static build can be hosted cheaply on S3 and CloudFront | Server-rendered pages, Next.js |
| Node.js with Express for the backend | The whole team works in one language (JavaScript) on both sides, and Express keeps a small REST API simple | Spring Boot, Django |
| PostgreSQL | Bookings need transactions and rules the database enforces itself, such as no overlapping stays, and the data is relational (users, listings, bookings, reviews) | MySQL, MongoDB |
| Plain SQL through `pg`, with no ORM | The queries (availability, distance search, analytics) are written by hand and easy to read in review, with one less library to learn | Sequelize, Prisma |

### Authentication and roles

| Decision | Rationale | Alternatives Considered |
|----------|-----------|------------------------|
| Sign-in returns a JWT that lasts 2 hours, sent as `Authorization: Bearer` on each request | The API stays stateless, so any backend server behind the load balancer can handle any request | Server-side sessions stored in the database |
| Hash passwords with bcrypt | Passwords are never stored in plain text, and bcrypt is slow on purpose to resist guessing | SHA-256, a managed identity service such as Cognito |
| Three roles in one `users` table: `customer`, `host` and `admin` | Each user has exactly one role, so a single column is enough, and the same login works for everyone | Separate tables or a many-to-many roles table |
| Look up the user's role in the database on every request, not from the token | If an admin changes a role or deletes an account, it applies right away instead of when the token expires | Trust the role stored in the token |
| People can sign up only as a customer or host; admins are created by the team | Nobody can give themselves admin rights from the sign-up form | Admin invite links |
| `authenticate` and `authorize("host")`-style middleware on each route | Every protected endpoint declares who may call it in one line, next to the route | Checking roles inside each controller |

### API

| Decision | Rationale | Alternatives Considered |
|----------|-----------|------------------------|
| A REST API under `/api`, with one router per area: auth, properties, bookings, reviews, messages, support, wishlist and admin | Each area is owned and tested on its own, and the URLs match what the frontend pages need | GraphQL |
| Routes, controllers and services kept in separate folders | Routes say who can call what, controllers check input and shape the response, and services hold shared logic such as geocoding | All logic in the route files |
| The server works out the booking price from the listing's nightly price | A customer can't change the price by editing the request | Trust the price sent by the browser |
| Allow only the team's own websites to call the API (CORS list from `FRONTEND_URL`) | Other websites can't call the API from a visitor's browser | Allow every origin |

### Data model

| Decision | Rationale | Alternatives Considered |
|----------|-----------|------------------------|
| Block overlapping bookings with a PostgreSQL exclusion constraint on the listing and date range | Two people booking the same dates at the same moment can't both succeed, even across several servers | Check for overlaps only in application code |
| Cancelling a booking sets its status to `cancelled` instead of deleting it | The dates open up again, but the history stays for the guest, the host and the admin analytics | Delete the row |
| New listings start as `pending` and only `approved` ones are public | An admin reviews each listing before guests can see or book it | Publish right away |
| Store each booking's total price | Later changes to the nightly price don't change what past guests paid | Recalculate from the listing each time |
| Store amenities as JSONB and photos as a text array on the listing | They are short lists that are always read with the listing, so they don't need their own tables | Separate amenities and photos tables |
| Change the schema only through numbered migration files, recorded in a `schema_migrations` table, that run on every deploy | Every laptop and the live database end up with the same tables, and no one edits production by hand | Run SQL by hand, an ORM's migration tool |

### Deployment

| Decision | Rationale | Alternatives Considered |
|----------|-----------|------------------------|
| Host the frontend as static files on S3, served through CloudFront | No servers to run for the frontend, and CloudFront serves it quickly over HTTPS | Serving the frontend from the backend's servers, AWS Amplify |
| Run the backend as a Docker container on EC2 instances in an Auto Scaling group behind an Application Load Balancer | The course requires an auto-scaled cluster behind a load balancer, and the same image runs locally, in CI and in production | Elastic Beanstalk, ECS, a single EC2 server |
| Amazon RDS for PostgreSQL | AWS handles backups and patching, and the database lives apart from the servers, which can be replaced at any time | PostgreSQL installed on an EC2 server |
| Deploy from GitHub Actions on every push to `main` | Merging is the only step needed to release, and every deploy runs the same way | Deploying by hand from a laptop |
| Keep backend secrets in SSM Parameter Store, loaded when the container starts | Database passwords, the JWT secret and API keys are never stored in GitHub or in the Docker image | Environment files on each server, GitHub secrets baked into the image |
| New servers start from the latest image in ECR and set themselves up on boot | When the Auto Scaling group adds a server, it runs the current code with no manual setup | Installing each server by hand |

### Location (Google Maps)

| Decision | Rationale | Alternatives Considered |
|----------|-----------|------------------------|
| Use Google Maps, Geocoding, and Places APIs for location features | The requirements call for Google Maps integration and address search | Mapbox, Amazon Location Service |
| Fall back to OpenStreetMap (Nominatim for geocoding, Overpass for nearby places) when Google is unavailable | Listings still get coordinates, and search and nearby places keep working if the key is missing, the quota is used, or Google fails | Skip location features without a key |
| Cap the backend's own Google calls per day (`GOOGLE_DAILY_LIMIT`, default 100), counted in memory | Google does not allow a daily quota cap on every API for this account, and an in-memory counter needs no extra table; with several servers the effective cap is the limit times the number of servers | Count calls in the database, rely only on Google's quota |
| Use separate Google keys for the server (Geocoding, Places) and the browser (Maps JavaScript, Places) in deployment | The browser key ships in public JavaScript, so it can be limited to our site, while the server key stays private (local development may share one key) | One shared key |
| Geocode in the background when a listing is saved | A host can always save a listing, even if Google is slow, down, or the address is not found | Geocode before saving |
| Round public coordinates to 2 decimal places (about 1 km) and show a circle instead of a pin | The exact address is never sent to the public, so a listing's precise location stays private | Show exact pins |
