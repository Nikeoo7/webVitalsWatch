# WebVitals Watch

Monitor the Core Web Vitals (LCP, TBT, CLS) and performance score of your websites over time, with trend charts and regression alerts.

> Status: in development. Built step by step as a full-stack portfolio project.

## Tech stack

| Layer    | Technology                                   |
| -------- | -------------------------------------------- |
| Frontend | Next.js (App Router), TypeScript, Tailwind CSS |
| Backend  | Node.js, Express, TypeScript                 |
| Database | MongoDB (Atlas), Mongoose                    |
| Tooling  | npm workspaces, ESLint, Prettier             |

## Project structure

```
webVitalsWatch/
├── web/   # Next.js frontend (http://localhost:3000)
├── api/   # Express API (http://localhost:4000)
└── package.json   # npm workspaces root
```

## Getting started

Requirements: Node.js 22 or newer (`.nvmrc` pins 24).

```bash
npm install
cp api/.env.example api/.env   # then fill in the values
npm run dev                    # starts web and api together
```

## Scripts

| Command                | What it does                      |
| ---------------------- | --------------------------------- |
| `npm run dev`          | Run frontend and API together     |
| `npm run build`        | Build both apps                   |
| `npm run lint`         | Lint both apps                    |
| `npm test`             | Run the API and web tests         |
| `npm run format`       | Format the whole repo with Prettier |

## API (so far)

| Method | Path | Auth | Description |
| ------ | ---- | ---- | ----------- |
| GET | `/api/health` | no | Server and database status |
| POST | `/api/auth/register` | no | Create an account |
| POST | `/api/auth/login` | no | Log in, get an access token and a refresh cookie |
| POST | `/api/auth/refresh` | cookie | Rotate the refresh token, get a new access token |
| POST | `/api/auth/logout` | cookie | End the session |
| GET | `/api/auth/me` | yes | Current user |
| GET / POST | `/api/sites` | yes | List / add a monitored site |
| GET / PATCH / DELETE | `/api/sites/:id` | yes | Read / update / delete one of your sites |
| POST | `/api/sites/:id/checks` | yes | Measure the site now (Lighthouse) and save the result |
| GET | `/api/sites/:id/measurements` | yes | History of measurements (`?days=30&limit=500`) |
| GET | `/api/alerts` | yes | Your alerts (`?unread=true&limit=50`) and the unread count |
| GET | `/api/alerts/unread-count` | yes | Just the unread count (used by the bell) |
| PATCH | `/api/alerts/:id/read` | yes | Mark one alert as read |
| POST | `/api/alerts/read-all` | yes | Mark all your alerts as read |

## Automatic checks (scheduler)

Set `SCHEDULER_ENABLED=true` in `api/.env`. Every few minutes the API looks for active sites that are
due and measures them with Lighthouse. A site is due when it has never been measured, or when its last
run is older than `CHECK_INTERVAL_HOURS` (default 24). Failed runs are retried after
`RETRY_DELAY_MINUTES`, up to `MAX_RETRIES` times. Because "due" is computed from the saved history,
checks missed while the server was off are made up on the next start.

## Alerts

After every check the API compares the result with the site's recent history and creates an in-app alert when:

- a metric (LCP, TBT, CLS or score) is at least 20% worse than the average of the previous 5 successful checks, and the change is large enough to matter (a regression),
- a metric moves into Google's "poor" range, or
- the site cannot be measured 2 times in a row.

A site needs 3 earlier successful checks before it can raise a regression alert. The same alert is not repeated while an unread one exists, or within 24 hours. The rules live in `api/src/services/alertService.ts`.

To try it without waiting for a real regression: `npm run demo:seed -w api -- you@example.com`.

## Testing

Both apps use [Vitest](https://vitest.dev). The API also uses
[Supertest](https://github.com/ladjs/supertest), the web app uses
[React Testing Library](https://testing-library.com/docs/react-testing-library/intro/).

```bash
npm test                     # run all tests once (API and web)
npm test -w api              # only the API
npm test -w web              # only the web app
npm run test:watch -w api    # re-run on every change
npm run test:coverage -w web # with a coverage report
```

- **Unit tests** (`api/tests/unit`) cover the alert rules (`buildDrafts`) and the vitals ratings. They need no database.
- **Integration tests** (`api/tests/integration`) call the real Express app against a throwaway in-memory MongoDB
  (`mongodb-memory-server`), so they never touch your Atlas database. The first run downloads a MongoDB binary.
- **Isolation tests** prove that one user cannot read, change or delete another user's sites, measurements or alerts.
- **Web tests** (`web/src/**/*.test.ts(x)`) render the login, register and add-site forms in a simulated browser (jsdom)
  and click through them like a user would. They also cover the route guards and the API client's token-refresh logic.

## Roadmap

- [x] Project setup
- [x] API foundation and MongoDB
- [x] Authentication (JWT access + rotating refresh tokens)
- [x] Sites CRUD
- [x] Performance checks (Lighthouse + time-series data)
- [x] Scheduler
- [x] Frontend: auth pages, protected routes, layout
- [x] Dashboard and charts
- [x] Alerts (in-app)
- [ ] Tests and CI
