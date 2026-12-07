# MAJESTRONICZ API (NestJS)

The store backend: products, search, accounts, carts, orders, UPI / bank-transfer / COD payments and the admin API.
The website (Next.js, in the parent folder) calls it through its `/api/*` proxy; mobile apps can call it directly.

```bash
cp .env.example .env      # DATABASE_URL, UPI_ID, ADMIN_PHONE/ADMIN_PASSWORD, REVALIDATE_SECRET ...
npm install               # also generates the Prisma client
npm run db:migrate        # create tables (production: npm run db:deploy)
npm run db:seed           # load 1,017 products + create the admin account
npm run start:dev         # http://localhost:4000/api   ·   API docs: http://localhost:4000/docs
```

Testing guide (Swagger, Postman, curl walkthrough, Paytm testing, endpoint table): [../docs/API_TESTING.md](../docs/API_TESTING.md)

## Modules (`src/`)

| Module | Endpoints |
|---|---|
| `catalog` | `GET /api/catalog/meta · home · products · products/:id · suggest · by-ids · sitemap` (public, cached in memory) |
| `auth` | `POST /api/auth/register · login · logout`, `GET /api/auth/me`, `PATCH /api/auth/profile` |
| `cart` | `GET /api/cart`, `POST /api/cart/items` (guest carts merge into the account at sign-in) |
| `addresses` | `GET/POST /api/addresses`, `PUT/DELETE /api/addresses/:id`, `POST /api/addresses/:id/default` |
| `orders` | `POST /api/orders`, `GET /api/orders(/:orderNo)`, `POST /api/orders/:orderNo/payment` (UTR) · `/cancel`; a cron job cancels unpaid orders every minute |
| `admin` | dashboard, orders (verify/reject payment, confirm, ship, deliver, cancel), products (create/edit/quick stock & price), customers (roles) |
| `health` | `GET /api/health` for the host's health check |

## Security

- Sessions: random 256-bit token, only its SHA-256 hash stored; httpOnly `mz_session` cookie for browsers or `Authorization: Bearer` for apps. Revocable; password change signs out other devices.
- CSRF: cookie-authenticated writes must send `X-MZ: 1` (only our own pages can).
- bcrypt passwords; constant-time sign-in for unknown accounts.
- Rate limits: global per-IP throttle, plus database-backed limits for sign-in, sign-up, orders and UTR submission (shared across instances).
- Every request body/query validated with Zod; prices, shipping and totals computed only on the server.
- Stock reserved with a conditional `UPDATE … WHERE stock >= qty` inside the order transaction; a UTR can be used once.
- helmet headers, CORS closed by default.

## Tests

```bash
createdb majestronicz_test
DATABASE_URL=postgresql://localhost:5432/majestronicz_test npx prisma migrate deploy
DATABASE_URL=postgresql://localhost:5432/majestronicz_test ADMIN_PHONE=9000000001 ADMIN_PASSWORD=test-admin-pass npm run db:seed
npm run test:e2e
```

Covers catalog, auth, CSRF, access control, server-side pricing and shipping, UPI/UTR + admin verification,
order expiry with stock release, and 20 customers racing for the last unit (exactly one wins).

## Deploy

Any Node 20+ host that runs a long-lived process (Render, Railway, Fly.io, a VPS): `npm ci && npm run build && npm run db:deploy && npm run start:prod`.
Set the variables from `.env.example`. Use a pooled Postgres URL (Neon/Supabase) and set `SWAGGER=off` if the docs shouldn't be public.
