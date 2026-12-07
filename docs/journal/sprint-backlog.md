# Sprint Backlog

One section per sprint. Stories come from the project requirements and from features the team added. A story counts as done when it is merged to `main`. The "stories remaining" numbers count the 16 stories from the project requirements only and match the [burndown](burndown.md).

## Sprint 1 — 12 Oct – 25 Oct

**Goal:** Frontend and backend integration

| Story | Owner | Status | Notes |
|-------|-------|--------|-------|
| Register / log in | | Done | |
| Search by date, guests, city, state, ZIP | | Done | |
| Book a stay (max 14 days), cancel | | Done | |
| Add, remove, update listings (Host) | | Done | |
| Approve or reject listings (Admin) | | Done | |
| Write stories for wishlist and the "booked today" count | Alice Dao | Planned | Both need login, listings and bookings, which are being built this sprint |

Stories remaining at the end of the sprint: **11**.

## Sprint 2 — 26 Oct – 1 Nov

**Goal:** Google Maps

| Story | Owner | Status | Notes |
|-------|-------|--------|-------|
| Address search with Google Maps | Suhail Tailor | Done | |
| View listing locations on a map | Suhail Tailor | Done | |
| Show how many times a listing was booked today | Alice Dao | Not started, carried over | Booking API now merged (24 Oct) |
| Wishlist: save listings, Wishlist page | Alice Dao | Not started, carried over | Needs a logged-in customer and listing pages, both available |

Stories remaining at the end of the sprint: **9**.

## Sprint 3 — 2 Nov – 15 Nov

**Goal:** Listings, reviews, messaging, AWS configuration

| Story | Owner | Status | Notes |
|-------|-------|--------|-------|
| Photos, amenities, reviews and ratings, booked today | | In progress | |
| Message a host / customer, support inbox | Ishita Prakash | In progress | |
| AWS deployment (S3, CloudFront, ASG, ALB, RDS) | Navaneeth Puklath | In progress | |
| Booked today count | Alice Dao | Carried over | |
| Wishlist | Alice Dao | Carried over | |
| Search past messages, Messages page redesign | Alice Dao | Planned | Blocked on the messaging inbox (merged 4 Nov) |

Stories remaining at the end of the sprint: **9**.

## Sprint 4 — 16 Nov – 29 Nov

**Goal:** AWS autoscaling and CI

| Story | Owner | Status | Notes |
|-------|-------|--------|-------|
| AWS deployment (S3, CloudFront, ASG, ALB, RDS) | Navaneeth Puklath | In progress | |
| Booked today, Wishlist, message search | Alice Dao | Carried over | |
| Redesign the listing page with a photo gallery and nearby places | Alice Dao | Planned | Waiting on photos and nearby places |
| Redesign host pages (dashboard, bookings, edit listing) | Alice Dao | Planned | |
| Redesign the admin dashboard | Alice Dao | Planned | Waiting on admin analytics |

Stories remaining at the end of the sprint: **9**.

## Sprint 5 — 30 Nov – 6 Dec

**Goal:** Final features, deployment, tests

| Story | Owner | Status | Notes |
|-------|-------|--------|-------|
| Nearby hospitals, pharmacies, schools, grocery | Suhail Tailor | Done | |
| Price sorting and cost rating | Suhail Tailor | Done | |
| Photos, amenities, reviews and ratings, booked today | | Done | |
| Message a host / customer, support inbox | Ishita Prakash | Done | |
| Booked today count | Alice Dao | Done | Merged 1 Dec |
| Wishlist | Alice Dao | Done | Merged 1 Dec |
| Search past messages, Messages page redesign | Alice Dao | Done | Merged 1 Dec |
| Listing page redesign with photo gallery and nearby places | Alice Dao | Done | Merged 4 Dec |
| Host pages redesign | Alice Dao | Done | Merged 4 Dec |
| Admin dashboard redesign | Alice Dao | Done | Merged 4 Dec |
| AWS deployment (S3, CloudFront, ASG, ALB, RDS) | Navaneeth Puklath | In progress | |
| Host analytics dashboard (30/60/90 days by ZIP) | Alice Dao | Planned for Sprint 6 | |

Stories remaining at the end of the sprint: **4**.

## Sprint 6 — 7 Dec – demo day

**Goal:** Analytics dashboards, finish deployment

| Story | Owner | Status | Notes |
|-------|-------|--------|-------|
| Analytics dashboard, host (30 / 60 / 90 days by ZIP), with charts shared with the admin dashboard | Alice Dao | In progress | |
| AWS deployment (S3, CloudFront, ASG, ALB, RDS) | Navaneeth Puklath | In progress | |

## Not started

- Video on listings
- Analytics dashboard, admin (all listings)

> Owners are filled in by the team. Sprint boundaries are estimates from git history.
