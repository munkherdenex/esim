# Holbo

Travel eSIM store for Mongolian travelers. Customers pick a country and package,
pay in MNT with QPay, and get an eSIM QR code on the order page (and by email).
They can later check remaining data and buy top-ups under "Миний eSIM".

- **Stack:** Next.js 16 (App Router) · TypeScript (strict) · Tailwind v4 · PostgreSQL + Drizzle · pg-boss · Zod 4 · Resend · Vitest
- **Processes:** `web` (Next.js) and `worker` (pg-boss jobs + cron). Both share the Postgres database; there is no Redis.
- **Providers:** eSIM Access (wholesale eSIMs) and QPay Merchant v2 (payments). Each has a mock, so the whole flow runs locally without credentials.

## Local development

Requirements: Node.js 22.9+, npm, and Docker (or any PostgreSQL 15+).

```sh
cp .env.example .env
docker compose up -d postgres
npm install
npm run db:migrate
npm run packages:sync          # imports mock packages (inactive by default)
```

Run the two processes in separate terminals:

```sh
npm run dev       # http://localhost:3000
npm run worker
```

Then:

1. Create an admin login. Run `npm run admin:hash-password`, and put `ADMIN_USERNAME` and the printed `ADMIN_PASSWORD_HASH` in `.env`.
2. Open `/admin/packages` and activate some packages.
3. Buy one from the storefront and press **"Mock төлбөр хийх"** on the payment page. Within ~15 s the order goes PAID → PROVISIONING → DELIVERED. The mock simulates the provider's asynchronous allocation, so you also exercise the retry path.
4. Use **Миний eSIM** with the order code and phone to see usage and buy a top-up.

```sh
npm run typecheck
npm test
npm run build
```

## How an order flows

```
checkout ──► PENDING_PAYMENT ──(QPay payment check confirms)──► PAID ──► PROVISIONING ──► DELIVERED
                   │                                              │            │
                   └─(30 min, final check, invoice cancelled)─► EXPIRED ──(late payment)──► PAID
                                                                  └────────────┴──► FAILED ──► PROVISIONING (admin retry)
                                                                                        └────► REFUNDED (admin, manual refund)
```

- **Only the payment check marks an order PAID.** QPay callbacks (signed URL, always answered `200 SUCCESS`), the customer's "Би төлсөн" button, the 2-minute sweep and the expiry job just enqueue `verify-qpay-payment`, which calls `POST /v2/payment/check`. A PAID row must cover the price in MNT.
- **Idempotency.** Every status change goes through `transitionOrder()`, a row-locked conditional `UPDATE` plus an audit event in the same transaction. `qpay_payment_id`, `provider_transaction_id` and the checkout idempotency key are unique. eSIM Access dedupes orders by our `transactionId`, and a per-order fulfillment lease stops two workers from calling the provider at once.
- **Asynchronous allocation.** After ordering, the job re-checks with backoff (10 s → 5 min). The eSIM Access `ORDER_STATUS` webhook triggers an immediate check, and whichever comes first wins. After 30 minutes without a profile, or right away on a permanent provider error (insufficient balance, price changed, unknown package), the order becomes FAILED for an admin.
- **Top-ups** are orders with `kind = TOPUP` and a `parent_order_id`; they reuse the same payment flow. eSIM Access does not document top-up idempotency, so if a top-up request's outcome is unknown the order fails safe: check the eSIM Access console before pressing retry.
- **Secrets.** The LPA code and QR are shown only with the order's secret token and only once DELIVERED. Tokens are stored hashed, plus AES-GCM encrypted when email is enabled so the link can be rebuilt. Every external call is logged to `order_events` with secrets redacted.

## Switching to real providers

### QPay

1. Try the sandbox first. In `.env` set `QPAY_PROVIDER=qpay`, `QPAY_ENVIRONMENT=sandbox`, `QPAY_CLIENT_ID=TEST_MERCHANT`, `QPAY_CLIENT_SECRET=123456` and `QPAY_INVOICE_CODE=TEST_INVOICE`.
2. `APP_URL` must be a public HTTPS URL for callbacks. Without one, the sweep and the "Би төлсөн" button still detect payments.
3. For production, use your merchant's credentials and invoice code with `QPAY_ENVIRONMENT=production`.

> ⚠️ **Verify before selling.** QPay's public docs don't show a *paid* row from `/v2/payment/check`. The client expects `payment_id`, `payment_status` (`PAID`), `payment_amount` and optionally `payment_currency`. If QPay returns any other shape, the check throws and the order stays unpaid (fail closed); you'll see `QPAY_PAYMENT_CHECK_FAILED` in the admin event log. Make one real small payment and confirm it reaches DELIVERED. The parser is in `src/server/qpay/qpay-client.ts`.

### eSIM Access

1. Set `ESIM_PROVIDER=esim-access`, `ESIM_ACCESS_CODE` and `ESIM_ACCESS_SECRET`. There is no sandbox, so every order spends real balance; cancel unused test profiles to get it back.
2. Run `npm run packages:sync` (the worker also syncs daily at 04:00 Ulaanbaatar time). Only single-country, fixed-volume plans for China and South Korea are imported, and they start inactive.
3. Curate in `/admin/packages`: activate packages and set sort order and price overrides. For China, tick "Google/FB/IG" only for plans whose traffic exits outside mainland China; the `ipExport` column helps.
4. Register the webhook once you're on HTTPS: set `ESIM_WEBHOOK_SECRET` (32+ chars), then run `npm run esim:webhook:configure`. eSIM Access sends a test event while saving.

### Email

Set `RESEND_API_KEY`, `RESEND_FROM_EMAIL` (on a verified domain) and `ORDER_TOKEN_ENCRYPTION_KEY`. Customers who leave an email then get the order link and QR when the order is delivered.

## Admin (`/admin`)

- **Dashboard:** revenue today and this month, order counts, failed orders and the eSIM Access balance (checked hourly, with a low-balance warning).
- **Orders:** filter and search by code, phone or ICCID. Each order shows its full event log, with actions to retry, mark refunded and re-check payment.
- **Packages:** sync, activate, set price overrides, set the China social-apps flag and set sort order.
- **Settings:** USD→MNT rate, markup and rounding. Saving reprices every package without an override.

Login is rate-limited and sessions are signed cookies scoped to `/admin`. Changing `ADMIN_PASSWORD_HASH` logs out all sessions.

Pricing: `price = ceil(cost_usd × usd_to_mnt × (1 + markup%) / step) × step`, unless overridden.

## Deploying to a VPS (Docker + Traefik)

The same image runs `migrate` (one-off), `web` and `worker`. `docker-compose.prod.yml` assumes Traefik is already running on the host with an external network and a certificate resolver.

1. On the server, clone the repo and create `.env.production` from `.env.example`:
   - `NODE_ENV=production`, `APP_URL=https://your-domain`, `APP_SECRET` (`openssl rand -hex 32`)
   - real QPay and eSIM Access credentials, `ESIM_WEBHOOK_SECRET`, the admin login, and optionally Resend and support contacts
   - compose variables: `POSTGRES_PASSWORD`, `APP_DOMAIN=your-domain`, and if they differ from the defaults, `TRAEFIK_NETWORK` (default `traefik`), `TRAEFIK_CERT_RESOLVER` (`letsencrypt`) and `TRAEFIK_ENTRYPOINT` (`websecure`)
   - `DATABASE_URL` is set by compose
2. Start it:

   ```sh
   docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
   docker compose -f docker-compose.prod.yml logs -f web worker
   ```

3. Do the first-time setup:

   ```sh
   docker compose -f docker-compose.prod.yml exec worker npm run packages:sync
   docker compose -f docker-compose.prod.yml exec worker npm run esim:webhook:configure
   ```

   Then log in to `/admin`, set pricing and activate packages.
4. To update: `git pull`, then run the same `up -d --build`. Migrations run automatically before web and worker start.
5. Back up Postgres, for example nightly with `docker compose -f docker-compose.prod.yml exec -T postgres pg_dump -U holbo holbo | gzip > holbo-$(date +%F).sql.gz`.

Notes:

- Rate limiting reads the client IP as the last `X-Forwarded-For` entry, which is correct directly behind Traefik. If you add Cloudflare in front, configure Traefik's forwarded-headers trust accordingly.
- If you run more than one `web` replica, set `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` to the same value on all of them.
- `/api/health` checks the database and is used by Docker and Traefik.

## Project layout

```
src/
  app/(shop)/        storefront: home, country, checkout, payment, order, my-esim, guides
  app/admin/         admin panel (login + (panel) pages + server actions)
  app/api/           checkout, order status, QPay callback, eSIM webhook, my-esim, health
  server/esim/       EsimProvider interface, eSIM Access client, mock, webhook handler
  server/qpay/       PaymentProvider interface, QPay client, mock, payment decision
  server/orders/     checkout, payment verification, fulfillment, state machine, audit
  server/my-esim/    lookup sessions, usage, top-up options
  server/jobs/       pg-boss queues, enqueue helpers, worker registrations
  server/pricing/    price formula and settings
  server/ebarimt/    EbarimtProvider interface (not implemented yet)
  db/                Drizzle schema (migrations in /migrations)
worker/index.ts      worker entry
scripts/             migrate, admin password hashing
```
