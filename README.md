# WebVitals Watch

[![CI](https://github.com/Nikeoo7/webVitalsWatch/actions/workflows/ci.yml/badge.svg)](https://github.com/Nikeoo7/webVitalsWatch/actions/workflows/ci.yml)

Monitor the Core Web Vitals (LCP, TBT, CLS) and the performance score of your websites over time, with trend charts and alerts when a site gets slower.

Add a page, and WebVitals Watch measures it with Lighthouse on a schedule, stores every result, draws the history, and tells you when something regressed, for example after a bad release.

## Screenshots

| Dashboard | Site history | Alerts |
| --- | --- | --- |
| ![Dashboard with two monitored sites and an alert badge](docs/screenshots/dashboard.png) | ![Trend charts for score, LCP, TBT and CLS](docs/screenshots/site-detail.png) | ![Alerts list with regression and poor-range alerts](docs/screenshots/alerts.png) |

The demo site uses synthetic data from `npm run demo:seed`, so you can see the alerts without waiting for a real regression.

## Features

- **Accounts**: register, log in, stay logged in across tabs and reloads.
- **Monitor up to 10 pages** per user, as mobile or desktop, with pause and mute controls.
- **Real measurements**: Lighthouse runs on the server and records LCP, TBT, CLS and the performance score.
- **Automatic checks**: a scheduler measures due sites and retries failures.
- **History and trends**: 7, 30 and 90 day charts with Google's "good" thresholds, and a compare panel.
- **In-app alerts**: regression (20% or more worse than usual), moved into the "poor" range, or site down. A bell in the navbar shows unread alerts.
- **Private by design**: every query is scoped to the logged-in user, and tests prove it.

## How it works

```mermaid
flowchart LR
  subgraph Browser
    UI["Next.js app<br/>(React, Tailwind)"]
  end

  subgraph API["Express API"]
    Auth["Auth<br/>JWT + rotating refresh token"]
    Routes["Sites / measurements / alerts routes"]
    Scheduler["Scheduler<br/>(polling timer)"]
    Check["checkService<br/>(one check at a time)"]
    Alerts["alertService<br/>(decide, dedupe, save)"]
  end

  LH["Lighthouse + Chrome"]
  DB[("MongoDB Atlas<br/>users, sites, measurements<br/>(time-series), alerts")]

  UI -- "REST + access token<br/>refresh cookie (httpOnly)" --> Auth
  UI --> Routes
  Routes --> DB
  Scheduler -- "which sites are due?" --> DB
  Scheduler --> Check
  Routes -- "Run check" --> Check
  Check --> LH
  Check -- "save measurement" --> DB
  Check --> Alerts
  Alerts -- "save alert" --> DB
  UI -. "bell polls unread count<br/>every 60 s" .-> Routes
```

1. A check (from the scheduler or the "Run check" button) loads the page in Chrome with Lighthouse and saves the result as a measurement. A failed check is saved too, so downtime shows up in the history.
2. Right after saving, `evaluateAlerts` compares the new result with the site's recent history and creates alerts. The decision logic is a pure function (`buildDrafts`), which makes it easy to test.
3. The browser never gets pushed anything. It asks the API: the navbar bell polls the unread count every 60 seconds, and pages load their data when opened.

## Security and privacy

- **Passwords**: hashed with bcrypt (cost 12). Never stored or logged in plain text.
- **Sessions**: a short-lived access token (15 minutes) kept only in memory, plus a refresh token in an `httpOnly` cookie limited to `/api/auth`. Refresh tokens rotate on every use and are stored only as SHA-256 hashes. Reusing an old one is treated as theft and ends all of that user's sessions.
- **Data isolation**: every site, measurement and alert query includes the logged-in user. Another user's data answers `404`, the same as data that does not exist, so ids cannot be probed.
- **SSRF protection**: users give us URLs that our server then visits. Private, loopback and `.local` addresses are rejected when the URL is saved, and the hostname is resolved and checked again right before each check.
- **Abuse limits**: rate limiting on login and register, a 10-site limit per user, a cooldown between manual checks, and one Lighthouse run at a time.
- **Hardening**: `helmet`, strict CORS (credentials only for the web origin), Zod validation on all input, secrets only in `.env` (git-ignored).

## Design decisions

- **Local Lighthouse, not the PageSpeed Insights API.** No API key or billing account is needed. A small provider interface (`api/src/providers`) keeps the PageSpeed API easy to add later.
- **MongoDB time-series collection** for measurements (180 day expiry), with a `MEASUREMENTS_TIME_SERIES=false` switch for clusters that do not support it.
- **Polling scheduler, not cron.** "Due" is computed from the saved history, so checks missed while the server was off are made up on the next start.
- **Hand-built SVG charts** instead of a chart library: no extra dependency, small bundle, full control of the tooltip and threshold lines.
- **Client-side auth guard** with Next.js Cache Components: the shell prerenders, and the protected pages render once the session is known.

## Tech stack

| Layer    | Technology                                       |
| -------- | ------------------------------------------------ |
| Frontend | Next.js (App Router), React, TypeScript, Tailwind CSS |
| Backend  | Node.js, Express 5, TypeScript, Zod              |
| Database | MongoDB Atlas, Mongoose                          |
| Checks   | Lighthouse, Chrome                               |
| Testing  | Vitest, Supertest, React Testing Library, mongodb-memory-server |
| Tooling  | npm workspaces, ESLint, Prettier, GitHub Actions |

## Project structure

```
webVitalsWatch/
├── web/                # Next.js frontend (http://localhost:3000)
│   └── src/{app,components,lib}
├── api/                # Express API (http://localhost:4000)
│   ├── src/{config,controllers,middleware,models,providers,routes,services,utils,validators}
│   └── tests/{unit,integration}
├── docs/screenshots/
├── .github/workflows/ci.yml
└── package.json        # npm workspaces root
```

## Getting started

Requirements: Node.js 22 or newer (`.nvmrc` pins 24), a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster, and Google Chrome (Lighthouse uses it; set `CHROME_PATH` if it is not found).

```bash
npm install
cp api/.env.example api/.env   # then fill in the values (see below)
npm run dev                    # starts web and api together
```

Open http://localhost:3000, create an account and add a page.

### Environment variables (`api/.env`)

| Variable | Required | Default | Purpose |
| -------- | -------- | ------- | ------- |
| `MONGODB_URI` | yes | | Atlas connection string |
| `JWT_ACCESS_SECRET` | yes | | Signs access tokens (32+ random characters) |
| `JWT_REFRESH_SECRET` | yes | | Signs refresh tokens (32+ characters, different from the one above) |
| `CLIENT_URL` | no | `http://localhost:3000` | Web origin allowed by CORS |
| `PORT` | no | `4000` | API port |
| `ACCESS_TOKEN_TTL_MINUTES` / `REFRESH_TOKEN_TTL_DAYS` | no | `15` / `7` | Session lengths |
| `LIGHTHOUSE_TIMEOUT_MS` | no | `120000` | Give up on a check after this long |
| `CHECK_COOLDOWN_SECONDS` | no | `60` | Minimum time between manual checks of one site |
| `MEASUREMENTS_TIME_SERIES` | no | `true` | Set `false` if your cluster has no time-series support |
| `CHROME_PATH` | no | auto | Path to Chrome if it is not found |
| `SCHEDULER_ENABLED` | no | `false` | Turn automatic checks on |
| `SCHEDULER_TICK_MINUTES` | no | `5` | How often the scheduler looks for due sites |
| `CHECK_INTERVAL_HOURS` | no | `24` | How often each site is measured |
| `RETRY_DELAY_MINUTES` / `MAX_RETRIES` | no | `30` / `2` | Retry policy for failed checks |

Generate secrets with: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

The web app needs `NEXT_PUBLIC_API_URL` only if the API is not at `http://localhost:4000` (see `web/.env.example`).

## Scripts

| Command                | What it does                      |
| ---------------------- | --------------------------------- |
| `npm run dev`          | Run frontend and API together     |
| `npm run build`        | Build both apps                   |
| `npm run lint`         | Lint both apps                    |
| `npm run typecheck`    | Type-check both apps              |
| `npm test`             | Run the API and web tests         |
| `npm run format`       | Format the whole repo with Prettier |

## API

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

## Continuous integration

Every push to `main` and every pull request runs [`.github/workflows/ci.yml`](.github/workflows/ci.yml):

- **API**: lint, type-check (including tests), tests against an in-memory MongoDB, build.
- **Web**: lint, tests, production build, type-check.

Dependabot opens weekly pull requests for dependency updates.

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
- [x] Tests and CI
- [ ] Deployment (web on Vercel, API on a host that can run Chrome)
- [ ] Email alerts
- [ ] PageSpeed Insights API as a second measurement provider
