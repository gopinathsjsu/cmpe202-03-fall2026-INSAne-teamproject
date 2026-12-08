# Project Journal

Weekly records for INSAne, starting 12 October 2026, the week of the first frontend commits for the customer and host features.

| Sprint | Week | Dates | Report |
|--------|------|-------|--------|
| 1 | 1 | 12 Oct – 18 Oct | [week-01.md](week-01.md) |
| 1 | 2 | 19 Oct – 25 Oct | [week-02.md](week-02.md) |
| 2 | 3 | 26 Oct – 1 Nov | [week-03.md](week-03.md) |
| 3 | 4 | 2 Nov – 8 Nov | [week-04.md](week-04.md) |
| 3 | 5 | 9 Nov – 15 Nov | [week-05.md](week-05.md) |
| 4 | 6 | 16 Nov – 22 Nov | [week-06.md](week-06.md) |
| 4 | 7 | 23 Nov – 29 Nov | [week-07.md](week-07.md) |
| 5 | 8 | 30 Nov – 6 Dec | [week-08.md](week-08.md) |

Also in this folder: [sprint-backlog.md](sprint-backlog.md) and [burndown.md](burndown.md).

## Navaneeth Puklath contribution summary

The following summary connects the completed work to the weekly journal timeline and the sprint backlog.

| Journal period | Contributions |
|----------------|---------------|
| Week 5 — 9 Nov – 15 Nov | Started AWS deployment configuration for the backend hosting environment, including EC2, load balancing, and CI/CD planning. |
| Week 6 — 16 Nov – 22 Nov | Implemented the Docker-based backend deployment with ECR, EC2 Auto Scaling, ALB, SSM, GitHub Actions, and health checks; added frontend and backend CI workflows. |
| Week 8 — 30 Nov – 6 Dec | Deployed the frontend to S3 and CloudFront with `/api/*` routing to the backend ALB; added booking availability and date validation, booking conflict prevention, automated tests, authentication and account improvements, dark/light mode, shared header and footer, logo, theme toggle, hero slideshow, database migration automation, US demo seed data, and admin analytics/property-management functionality. |
| Demo day — 7 Dec | Final AWS production verification remains deferred, including RDS migration verification, health endpoint checks, end-to-end booking tests, and confirmation of the GitHub Actions deployment from `main`. |

Detailed feature ownership and sprint status are tracked in the [sprint backlog](sprint-backlog.md).

## Sprint Artifacts

| Artifact | Link |
|----------|------|
| Scrum backlog | [sprint-backlog.md](sprint-backlog.md)  |
| Task board | [INSAne Task Board](https://github.com/orgs/gopinathsjsu/projects/182) |
| Scrum backlog and burndown (Google Sheet) | [INSAne Scrum Backlog and Burndown](https://docs.google.com/spreadsheets/d/1WUPXNpYM7RfTzPQjqO0MUX6zpi2Jj3InOt_AWeg7hrE/edit?usp=sharing) — a copy of the numbers is in [burndown.md](burndown.md) |

## XP Core Values

The team chose **Communication** and **Feedback**. How we practiced each is in the [main README](../../README.md#xp-core-values).

- **Communication:** component owners in the team table, weekly meetings, a scrum report each week with what is blocked, and written setup guides.
- **Feedback:** CI on every pull request (lint, tests, build), 195 backend and 72 frontend tests, trying features on `develop` first, and reverting a problem change the same day (PR #26).

## Notes

- Each week's scrum report has one section per member, answering the three stand-up questions: what I worked on or completed, what I plan to do next, and what is blocked waiting on a teammate. The "commits on `main`" lists come from git and show merged work only; they do not show plans or blockers.
- The team met about once a week and missed some weeks.
- Sprints were 1 or 2 weeks long, depending on the work.
