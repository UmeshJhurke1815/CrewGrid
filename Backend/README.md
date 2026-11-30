# Smart Roster Management API

Express/MongoDB API for configurable workforce scheduling, roster generation and availability-driven replacement planning.

## Setup

```bash
copy .env.example .env
npm ci
npm run seed:demo
npm run dev
```

Configure `MONGODB_URI` and replace `JWT_SECRET` before starting the server. The demo seed is idempotent and creates 30 employees, three pods, ten brands, assignments, operating rules and Indian public holidays.

Demo admin credentials are printed after the seed completes. For non-production demo environments the password defaults to `DemoPass!2026`; set `DEMO_PASSWORD` to override it. The seed refuses to run in production unless `ALLOW_DEMO_SEED=true` is explicitly set.

## Production environment

Required values:

```dotenv
NODE_ENV=production
PORT=5000
MONGODB_URI=mongodb+srv://...
JWT_SECRET=a-long-random-secret
JWT_EXPIRES_IN=1d
CORS_ORIGINS=https://app.example.com
```

`CORS_ORIGINS` accepts a comma-separated allow-list of browser origins. Do not commit `.env` files or use the demo seed against real production data.

## Scripts

```bash
npm start
npm run dev
npm run seed:demo
npm run test:stage5.2
npm run test:stage5.3
npm run test:stage5.4
npm run test:engine1:repeat
```

Tests require `MONGODB_TEST_URI` and never use `MONGODB_URI`.

## Design notes

Employees, brands, processes and pods are independent entities. An **assignment** links an employee to one brand/process and defines allocation and effective dates. An **operating rule** independently defines the brand-process operating days, shifts, holiday policy and minimum coverage. This separation allows one person to own several processes without treating responsibility as overlapping work shifts.

Engine 1 creates monthly roster entries from active assignments and operating rules, then validates hard constraints such as coverage, availability, overlap and capacity. It surfaces persisted roster conflicts rather than publishing an invalid schedule. Engine 2 turns approved availability changes into scoped change requests and replacement plans; those plans retain the roster revision and are rejected if stale.

The demo intentionally includes eight single-resource brands and two multi-resource brands. If the only resource for a required brand-process becomes unavailable, validation creates a coverage issue and the workflow can evaluate eligible replacement candidates; an unresolved hard constraint remains visible for an operations decision. Preferences are represented separately from hard constraints, so mandatory coverage is never silently traded away.

At larger scale, move roster generation to a background job queue, add database indexes/observability around workload queries, and use an optimisation solver for cross-brand allocation while retaining the current validation layer as a final safety gate.
