# Week 8 — 30 Nov – 6 Dec (Sprint 5)

## Weekly Scrum Report

### Suhail Tailor

- **Worked on / completed:** Maps fallback, tests, diagrams, sorting, cost rating and seed script merged to `main`.
- **Planning next:** Journal, wireframes, ER diagram, remaining design decisions.
- **Blocked waiting on a teammate:** The live site: the listings API returns a 500 and the frontend deploy failed, both waiting on the AWS setup (database migrations and repository variables) owned by Navaneeth.

_Commits on `main` this week (from git):_

- Added a free OpenStreetMap geocoding fallback and a daily cap on Google calls
- Passed the Google Maps browser key to the frontend build
- Added 89 backend tests and 23 frontend tests, and ran both in CI
- Updated the README and added component and deployment diagrams
- Added price sorting and a $ / $$ / $$$ cost rating on listing cards
- Added a US demo listings seed script (`npm run seed:listings`)
- Opened and merged PR #22 (`develop` into `main`)

### Ishita Prakash

- **Worked on / completed:** * Improved the Insane Stays branding and frontend appearance
* Worked on property image galleries and listing photos
* Enhanced customer-host messaging with chat notifications
* Improved property ratings and review display
* Continued testing frontend functionality and backend integration
- **Planning next:** * Add a customer-facing Write a Review button and submission form
* Test completed-booking eligibility for customer reviews
* Perform final UI improvements and integration testing
- **Blockers:** * Review submission required connecting the frontend form to the existing booking-based review API
* Continued checking for consistency between backend data and frontend displays

### Navaneeth Puklath

- **Worked on / completed:** Prepared the AWS deployment configuration, updated the backend deployment credentials, fixed SSM command encoding, and added frontend deployment to S3 and CloudFront.
- **Planning next:** Complete AWS production verification, including database migrations, health checks, API connectivity, and end-to-end testing through CloudFront.
- **Blocked waiting on a teammate:** Nothing.

### Alice Dao

- **Worked on / completed:** Merged the "booked today" count, the wishlist, and message search with a redesigned Messages page; merged the redesigns of the listing page (photo gallery and nearby places), the host pages and the admin dashboard.
- **Planning next:** Build the host analytics dashboard (rentals and bookings by ZIP for 30 / 60 / 90 days), sharing its charts with the admin dashboard.
- **Blocked waiting on a teammate:** Nothing.

_Commits on `main` this week (from git):_

- Added search of past messages and redesigned the Messages page (1 Dec)
- Added the "booked today" count on listings and the wishlist (1 Dec)
- Redesigned the listing page with a photo gallery and nearby places (4 Dec)
- Redesigned the host dashboard, bookings and edit listing pages (4 Dec)
- Redesigned the admin dashboard (4 Dec)

