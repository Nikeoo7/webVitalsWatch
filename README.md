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
| `npm run format`       | Format the whole repo with Prettier |

## Roadmap

- [x] Project setup
- [ ] API foundation and MongoDB
- [ ] Authentication (JWT)
- [ ] Sites CRUD
- [ ] Performance checks (time-series data)
- [ ] Scheduler
- [ ] Dashboard and charts
- [ ] Alerts
- [ ] Tests and CI
