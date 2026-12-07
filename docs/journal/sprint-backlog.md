# Sprint Backlog

One section per sprint. Stories come from the project requirements. A story counts as done when it is merged to `main`. The "stories remaining" numbers count the requirement stories only and match the [burndown](burndown.md). Each member's own stories are listed under their name in each sprint.

## Sprint 1 — 12 Oct – 25 Oct

**Goal:** Frontend and backend integration

| Story | Status |
|-------|--------|
| Register / log in | Done |
| Search by date, guests, city, state, ZIP | Done |
| Book a stay (max 14 days), cancel | Done |
| Add, remove, update listings (Host) | Done |
| Approve or reject listings (Admin) | Done |

Stories remaining at the end of the sprint: **11**.

**Alice Dao**

| Story | Status | Notes |
|-------|--------|-------|
| Write stories for wishlist and the "booked today" count | Planned | Both need login, listings and bookings, which the team is building this sprint |

## Sprint 2 — 26 Oct – 1 Nov

**Goal:** Google Maps

| Story | Status |
|-------|--------|
| Address search with Google Maps | Done |
| View listing locations on a map | Done |

Stories remaining at the end of the sprint: **9**.

**Alice Dao**

| Story | Status | Notes |
|-------|--------|-------|
| Show how many times a listing was booked today | Not started, carried over | Booking API now merged (24 Oct) |
| Wishlist: save listings, Wishlist page | Not started, carried over | Needs a logged-in customer and listing pages, both available |

## Sprint 3 — 2 Nov – 15 Nov

**Goal:** Listings, reviews, messaging, AWS configuration

| Story | Status |
|-------|--------|
| Photos, amenities, reviews and ratings, booked today | In progress |
| Message a host / customer, support inbox | In progress |
| AWS deployment (S3, CloudFront, ASG, ALB, RDS) | In progress |

Stories remaining at the end of the sprint: **9**.

**Alice Dao**

| Story | Status | Notes |
|-------|--------|-------|
| Booked today count | Carried over | |
| Wishlist | Carried over | |
| Search past messages, Messages page redesign | Planned | Blocked on Ishita's messaging inbox (merged 4 Nov) |

## Sprint 4 — 16 Nov – 29 Nov

**Goal:** AWS autoscaling and CI

| Story | Status |
|-------|--------|
| AWS deployment (S3, CloudFront, ASG, ALB, RDS) | In progress |

Stories remaining at the end of the sprint: **9**.

**Alice Dao**

| Story | Status | Notes |
|-------|--------|-------|
| Booked today, Wishlist, message search | Carried over | |
| Redesign the listing page with a photo gallery and nearby places | Planned | Waiting on Suhail's photos and nearby places |
| Redesign host pages (dashboard, bookings, edit listing) | Planned | |
| Redesign the admin dashboard | Planned | Waiting on admin analytics (Navaneeth) |

## Sprint 5 — 30 Nov – 6 Dec

**Goal:** Final features, deployment, tests

| Story | Owner | Status |
|-------|-------|--------|
| Nearby hospitals, pharmacies, schools, grocery | Suhail Tailor | Done |
| Price sorting and cost rating | Suhail Tailor | Done |
| Photos, amenities, reviews and ratings, booked today | | Done |
| Message a host / customer, support inbox | Ishita Prakash | Done |
| Wishlist | Alice Dao | Done |
| AWS deployment (S3, CloudFront, ASG, ALB, RDS) | Navaneeth Puklath | In progress |

Stories remaining at the end of the sprint: **4**.

**Alice Dao**

| Story | Status | Merged |
|-------|--------|--------|
| Booked today count | Done | 1 Dec |
| Wishlist | Done | 1 Dec |
| Search past messages, Messages page redesign | Done | 1 Dec |
| Listing page redesign with photo gallery and nearby places | Done | 4 Dec |
| Host pages redesign | Done | 4 Dec |
| Admin dashboard redesign | Done | 4 Dec |
| Host analytics dashboard (30/60/90 days by ZIP) | Planned for Sprint 6 | |

## Sprint 6 — 7 Dec – demo day

**Goal:** Analytics dashboards, finish deployment

| Story | Owner | Status |
|-------|-------|--------|
| Analytics dashboard, host (30 / 60 / 90 days by ZIP), with charts shared with the admin dashboard | Alice Dao | In progress |
| AWS deployment (S3, CloudFront, ASG, ALB, RDS) | Navaneeth Puklath | In progress |

## Not started

- Video on listings
- Analytics dashboard, admin (all listings)

> Owners are filled in by the team. Sprint boundaries are estimates from git history.
