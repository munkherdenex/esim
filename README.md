# Holbo

Travel eSIM store for Mongolian travelers. Customers pick a country and a data package, pay in MNT with QPay, and get an eSIM QR code. Under "Миний eSIM" they can check their remaining data and buy top-ups.

**Live demo:** https://esim-five-rosy.vercel.app

> The demo uses mock payments and mock eSIMs, so no real money or data plans are involved.

## Stack

Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · PostgreSQL + Drizzle · pg-boss · Zod · Vitest

The app runs as two processes that share one Postgres database:

- **web**: the Next.js storefront, admin panel and API
- **worker**: background jobs for payment checks, eSIM delivery and the daily package sync

## Run locally

You need Node.js 22.9+ and Docker.

```bash
cp .env.example .env
docker compose up -d postgres
npm install
npm run db:migrate
npm run packages:sync
```

Then start each process in its own terminal:

```bash
npm run dev      # http://localhost:3000
npm run worker
```

To place a test order:

1. Run `npm run admin:hash-password`, then set `ADMIN_USERNAME` and `ADMIN_PASSWORD_HASH` in `.env`.
2. Restart both processes, log in at `/admin` and activate some packages.
3. Buy one and press "Mock төлбөр хийх" on the payment page.

Checks: `npm run typecheck`, `npm test`, `npm run build`

## Deployment

**Demo (Vercel + Neon).** Every push to `main` deploys automatically. The build also runs the migrations and the package sync. Vercel does not run the worker, so orders are only delivered while `npm run worker` is running somewhere against the same database.

**Production (VPS with Docker + Traefik).** Runs web, worker and Postgres together. It expects Traefik to be running already, with an external Docker network and a certificate resolver (defaults are in `docker-compose.prod.yml`). Create `.env.production` from `.env.example`, set `APP_URL` and `APP_SECRET`, add `POSTGRES_PASSWORD` and `APP_DOMAIN`, then run:

```bash
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
docker compose -f docker-compose.prod.yml --env-file .env.production exec worker npm run packages:sync   # first time only
```

Migrations run before the app starts. To update, `git pull` and run the first command again.

## Before selling for real

- Set real QPay and eSIM Access credentials, and remove `ALLOW_MOCK_PROVIDERS`. Every setting is explained in [`.env.example`](.env.example).
- eSIM Access has no sandbox: every order spends real balance.
- Make one small real QPay payment and confirm the order reaches `DELIVERED`. QPay's docs don't show the paid response, and an unexpected one leaves the order unpaid.
- Set `ESIM_WEBHOOK_SECRET`, then run `npm run esim:webhook:configure` once the site is on HTTPS.
- If a top-up fails with an unknown result, check the eSIM Access console before retrying, or the customer may be topped up twice.
- Back up the Postgres database regularly.

## Project layout

```
src/app/      storefront, admin panel and API routes
src/server/   orders, payments, eSIM provider, pricing and jobs
src/db/       database schema (SQL in migrations/)
worker/       background worker entry point
scripts/      migration and admin password helpers
```
