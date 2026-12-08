# Sprint Backlog

One section per sprint. Stories come from the project requirements and from features the team added. A story counts as done when it is merged to `main`. The "stories remaining" numbers count the 16 stories from the project requirements only and match the [burndown](burndown.md).

## Sprint 1 — 12 Oct – 25 Oct

**Goal:** Frontend and backend integration

| Story | Owner | Status | Notes |
|-------|-------|--------|-------|
 | Frontend development and integration| Ishita |Done |Built and tested core React pages, including Home, Login, Register, Dashboard, property details, and booking functionality |
|Backend authentication and authorization| Ishita|Done | Set up Express authentication routes, JWT verification, and role-based access testing|
| Write stories for wishlist and the "booked today" count | Alice Dao | Done | Both need login, listings and bookings, which are being built this sprint |

Stories remaining at the end of the sprint: **11**.

## Sprint 2 — 26 Oct – 1 Nov

**Goal:** Google Maps

| Story | Owner | Status | Notes |
|-------|-------|--------|-------|
| Address search with Google Maps | Suhail Tailor | Done | |
| View listing locations on a map | Suhail Tailor | Done | |
| Show how many times a listing was booked today | Alice Dao | In progress ||
| Wishlist: save listings, Wishlist page | Alice Dao | In progress | Needs logged in customer and listing pages|
|Property management and booking integration| Ishita| In progress | Working on connecting frontend property listings, host management, and customer booking features with backend APIs |

Stories remaining at the end of the sprint: **9**.

## Sprint 3 — 2 Nov – 15 Nov

**Goal:** Listings, reviews, messaging, AWS configuration

| Story | Owner | Status | Notes |
|-------|-------|--------|-------|
| Photos, amenities, reviews and ratings, booked today | Ishita | In progress | |
| Customer–Host messaging and support inbox | Ishita | In progress | Worked on messaging functionality, conversation management, and integration with the existing authentication system|
| AWS deployment configuration | Navaneeth Puklath | In progress | Started the AWS deployment configuration for the backend hosting environment, including EC2, load balancing, and CI/CD planning. |
| Booked today count | Alice Dao | In progress | |
| Wishlist | Alice Dao | In progress | |
| Search past messages, Messages page redesign | Alice Dao | In Progress | Blocked on the messaging inbox  |

Stories remaining at the end of the sprint: **9**.

## Sprint 4 — 16 Nov – 29 Nov

**Goal:** AWS autoscaling and CI

| Story | Owner | Status | Notes |
|-------|-------|--------|-------|
| AWS backend deployment and CI/CD | Navaneeth Puklath | In progress | Configured Docker-based backend deployment with ECR, EC2 Auto Scaling, ALB, SSM, GitHub Actions, and health checks. |
| Booked today, Wishlist, message search | Alice Dao | In Progress | |
| Redesign the listing page with a photo gallery and nearby places | Alice Dao | In progress | Waiting on photos and nearby places |
| Redesign host pages (dashboard, bookings, edit listing) | Alice Dao | In progress | |
| Redesign the admin dashboard | Alice Dao | In progress | Waiting on admin analytics |
| Messaging improvements and integration | Ishita | In progress | Working on customer–host messaging integration, message handling, and coordination with the redesigned messaging interface |

Stories remaining at the end of the sprint: **9**.

## Sprint 5 — 30 Nov – 6 Dec

**Goal:** Final features, deployment, tests

| Story | Owner | Status | Notes |
|-------|-------|--------|-------|
| Nearby hospitals, pharmacies, schools, grocery | Suhail Tailor | Done | |
| Price sorting and cost rating | Suhail Tailor | Done | |
| Photos, amenities, reviews and ratings, booked today | | Done | |
| Message a host / customer, support inbox | Ishita Prakash | Done | |
| Booked today count | Alice Dao | Done |  |
| Wishlist | Alice Dao | Done | |
| Search past messages, messages page redesign | Alice Dao | Done | |
| Listing page redesign with photo gallery and nearby places | Alice Dao | Done |  |
| Host pages redesign | Alice Dao | Done | |
| Admin dashboard redesign | Alice Dao | Done | |
| Analytics dashboard, admin (all listings, 30 / 60 / 90 days by ZIP) | Navaneeth Puklath | Done |  |
| Booking availability and validation | Navaneeth Puklath | Done | Added date-range validation, availability checking, booking conflict prevention, property-detail booking flow, and automated tests. |
| Authentication and account experience | Navaneeth Puklath | Done | Added the account menu, customer account page, improved login behavior, and fixed browser autofill issues. |
| Frontend theming and shared UI improvements | Navaneeth Puklath | Done | Added dark/light mode, shared header and footer, logo, theme toggle, and homepage hero slideshow. |
| Database migrations and US demo seed data | Navaneeth Puklath | Done | Added automated migration support and US property seed data for testing and demonstrations. |
| AWS frontend deployment and CloudFront API routing | Navaneeth Puklath | In progress | Deployed the frontend to S3 and CloudFront and routed `/api/*` to the backend ALB; final production verification is deferred. |
| Host analytics dashboard (30/60/90 days by ZIP) | Alice Dao | In progress | |
Customer–Host messaging and support inbox	|Ishita	|Done|	Completed messaging integration, conversation access, and automatic message refresh|
|Property search improvements	|Ishita |	Done	|Integrated property-name search, highest-rated sorting, and Search This Area functionality|
|Frontend CI and testing fixes	|Ishita |	Done	|Fixed frontend lint and build errors, verified backend migration tests, and helped resolve CI failures|
|Booking confirmation animation	| Ishita|	In progress	| Added confetti animation and a success message after successful bookings.
Floating chat popup and unread notifications	Ishita Prakash	In progress	Developed a reusable chat widget with unread badges, conversation previews, and automatic refresh every five seconds | 


Stories remaining at the end of the sprint: **3**.

## Sprint 6 — 7 Dec – demo day

**Goal:** Analytics dashboards, finish deployment

| Story | Owner | Status | Notes |
|-------|-------|--------|-------|
| Analytics dashboard, host (30 / 60 / 90 days by ZIP), with charts shared with the admin dashboard | Alice Dao | Done| |
| AWS production verification | Navaneeth Puklath | In progress | Final RDS migration, health endpoint, end-to-end booking, and deployment verification are deferred. |
|Floating chat popup integration and testing	|Ishita |	Done|	Integrated the chat popup into App.jsx and locally tested unread notifications, conversation navigation, and automatic refresh|


> Owners are filled in by the team. Sprint boundaries are estimates from git history.
