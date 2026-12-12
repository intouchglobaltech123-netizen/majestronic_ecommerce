# MAJESTRONICZ store

Two apps in one repo:

| | Folder | Tech | Runs on |
|---|---|---|---|
| **Website** | `/` (this folder) | Next.js 16 – pages and components only, no database access | Vercel |
| **Backend API** | `backend/` | NestJS 12 + PostgreSQL (Prisma 7) – all business logic, payments, admin API | Render / Railway / Fly.io / VPS |

```
Browser ──► Website (Next.js) ──/api/* proxy──► Backend (NestJS) ──► PostgreSQL
Mobile app (later) ─────────────────────────────► Backend (Bearer token)
```

The browser only ever talks to the website's own domain; `/api/*` is forwarded to the backend, so the httpOnly
sign-in cookie stays first-party. Pages render on the website server, which calls the backend directly.

## Run locally

```bash
# 1. Backend (see backend/README.md)
cd backend
cp .env.example .env          # DATABASE_URL, UPI_ID, ADMIN_PHONE/ADMIN_PASSWORD, REVALIDATE_SECRET
npm install && npm run db:migrate && npm run db:seed
npm run start:dev             # http://localhost:4000/api  · docs http://localhost:4000/docs

# 2. Website (new terminal, repo root)
cp .env.example .env          # BACKEND_URL=http://localhost:4000, same REVALIDATE_SECRET
npm install
npm run dev                   # http://localhost:3000
```

Admin panel: sign in with the admin phone/password from `backend/.env`, then open `/admin`.

**Testing the API:** see [docs/API_TESTING.md](docs/API_TESTING.md). Interactive docs at http://localhost:4000/docs (Swagger), OpenAPI JSON at http://localhost:4000/docs-json (import into Postman).

## Website layout

| Path | What |
|---|---|
| `app/` | Pages: `/`, `/shop`, `/category/[slug]`, `/collection/[slug]`, `/search`, `/product/[id-slug]`, `/cart`, `/checkout`, `/order/[orderNo]`, `/account/*`, `/admin/*`, `/policies/[slug]`, `/contact`, `/print-3d`; `app/api/revalidate` lets the backend refresh cached pages |
| `components/` | React components. Class names match the old markup, so `app/globals.css` is unchanged |
| `lib/api.ts` | Server-side calls to the backend (catalog cached, personal data with the visitor's cookies) |
| `lib/client.ts` | Browser-side calls through `/api` |
| `lib/types.ts` | Shapes of the API responses |

## Payments (no gateway)

UPI (QR / deep link to your own UPI ID with the exact amount and order number) and bank transfer: the customer pays,
enters the UTR, and you verify it in **Admin → Orders**. COD: you call the customer and confirm. Unpaid UPI/bank
orders are cancelled automatically after `PAY_WINDOW_MINUTES` and their stock released. Details in `backend/README.md`.

## Deploy

1. **Database**: Postgres on Neon or Supabase (pooled connection string).
2. **Backend**: deploy `backend/` to Render/Railway/Fly (build `npm ci && npm run build`, start `npm run db:deploy && npm run start:prod`, health check `/api/health`). Set the variables from `backend/.env.example`; run `npm run db:seed` once.
3. **Website**: deploy the repo root to Vercel with `BACKEND_URL` (the backend's URL), `REVALIDATE_SECRET`, `NEXT_PUBLIC_SITE_URL`.
4. Set `FRONTEND_REVALIDATE_URL=https://<your-site>/api/revalidate` on the backend.

## Deploying (Railway)

Railway project `majestronicz-store`: **Postgres**, **api** (root directory `/backend`) and **web** (repo root). Each service builds from its own `Dockerfile`.

- `api` is private (no public address); the website forwards `/api/*` to it. Its pre-deploy command is `npx prisma migrate deploy && npm run db:seed`: the seed only adds missing products, so admin edits are kept.
- `web` needs `BACKEND_URL` and `NEXT_PUBLIC_SITE_URL` when it builds, so rebuild it after changing either one.
- Admin account: sign up on the site, then set `ADMIN_PHONE` to that phone number on `api` and deploy; the seed makes the account an admin. Remove `ADMIN_PHONE` afterwards.
