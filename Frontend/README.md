# Smart Roster Management

Browser client for the Smart Roster Management System. It supports three roles:

- **Admin** maintains master data, assignments, operating rules and holidays; creates, generates and publishes monthly rosters.
- **Pod lead** reviews the pod's schedule and processes replacement plans within their scope.
- **Employee** views their own schedule and manages availability requests.

## Run locally

1. Start MongoDB and configure the backend as described in [`../Backend/README.md`](../Backend/README.md).
2. In `Backend`, run `npm run seed:demo` for a realistic demo dataset, then `npm run dev`.
3. Copy `.env.example` to `.env` and keep `VITE_API_BASE_URL=http://localhost:5000/api` for local development.
4. In this directory, run `npm install` and `npm run dev`.

The frontend runs on the URL printed by Vite (normally `http://localhost:5173`).

## Production configuration

Set `VITE_API_BASE_URL` to the public API URL, for example `https://api.example.com/api`, then run:

```bash
npm ci
npm run build
```

Deploy the generated `dist/` directory to a static host and configure it to rewrite unknown application routes to `index.html`. Set the backend's `CORS_ORIGINS` to the deployed frontend origin.

## Quality checks

```bash
npm run lint
npm run build
```
