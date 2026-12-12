# API testing guide

How to test the MAJESTRONICZ backend API by hand (Swagger, Postman, curl) and with the automated tests.

- Live API docs (Swagger UI): **http://localhost:4000/docs**
- OpenAPI JSON (import into Postman / Insomnia / Bruno): **http://localhost:4000/docs-json**
- Base URL: `http://localhost:4000/api` (the website also forwards `http://localhost:3000/api/*` to it)

---

## 1. Start everything

```bash
# Postgres must be running (brew services start postgresql@16)
cd backend && npm run start:dev      # API on :4000
cd .. && npm run dev                 # website on :3000
```

Health check: `curl http://localhost:4000/api/health` → `{"ok":true,...}`

---

## 2. Rules every request follows

| Topic | Rule |
|---|---|
| **Money** | Always **paise** (integer): `7900` = ₹79.00. Exception: price filters on `/catalog/products` (`from`, `to`) are rupees. |
| **Errors** | JSON `{ "message": "..." }` with a normal HTTP status: 400 bad input, 401 not signed in, 403 not allowed / missing CSRF header, 404 not found, 409 conflict (e.g. out of stock, UTR already used), 429 too many requests. |
| **Signing in (apps, Postman, curl)** | `POST /api/auth/login` (with header `X-MZ: 1`) returns `token`. Send it as `Authorization: Bearer <token>` on later requests. |
| **CSRF header** | Every POST/PUT/PATCH/DELETE **without** a Bearer token must send **`X-MZ: 1`** (this includes login and register). Browsers sign in with the httpOnly `mz_session` cookie instead of a token. Swagger fills this header in for you. |
| **Guest cart** | Browsers: cookie `mz_cart`. Apps without login: send header `X-Cart: <cartId>` (returned as `cartId` by cart endpoints). Signing in merges the guest cart into the account. |
| **Validation** | Every body/query is validated; unknown or wrong-type fields return 400 with the reason. |
| **Rate limits** | 300 requests/min per IP overall; stricter limits on sign-in (8 per 15 min per account), sign-up (10/hour per IP), orders (10/hour per user), UTR submission. |

---

## 3. Test accounts

| Account | Where to find the login |
|---|---|
| Admin | `ADMIN_PHONE` / `ADMIN_PASSWORD` in `backend/.env` (created by `npm run db:seed`) |
| Test customer | `TEST_CUSTOMER_PHONE` / `TEST_CUSTOMER_PASSWORD` in `backend/.env.example` (local only) |

Or create a customer with `POST /api/auth/register`.

---

## 4. Testing in Swagger UI (easiest)

1. Open **http://localhost:4000/docs**.
2. `auth` → **POST /api/auth/login** → *Try it out* (the `X-MZ` header is pre-filled with `1`) → body
   `{ "id": "<phone>", "password": "<password>" }` → *Execute*. Copy `token` from the response.
3. Click **Authorize** (top right) → **bearer** → paste the token → *Authorize*.
4. Every endpoint with a lock icon now runs as that user. Try `GET /api/auth/me`.

To test admin endpoints, log in with the admin account and authorize with that token.

---

## 5. Postman / Insomnia / Bruno

Import → *Link* → `http://localhost:4000/docs-json`. All 45 endpoints appear with their request bodies.
Create an environment variable `token`, set *Authorization → Bearer Token* = `{{token}}` on the collection.

---

## 6. Full purchase flow with curl

```bash
API=http://localhost:4000/api
# 1. sign in (use the test customer from section 3)
TOKEN=$(curl -s -X POST $API/auth/login -H 'content-type: application/json' -H 'x-mz: 1' \
  -d '{"id":"9000000002","password":"<password>"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')
AUTH="Authorization: Bearer $TOKEN"

# 2. browse
curl -s "$API/catalog/products?scope=category&slug=sensors&sort=lo&page=1"   # listing
curl -s "$API/catalog/suggest?q=esp32"                                         # search suggestions
curl -s "$API/catalog/products/822"                                            # product details

# 3. cart
curl -s -X POST $API/cart/items -H "$AUTH" -H 'content-type: application/json' -d '{"productId":822,"delta":2}'
curl -s $API/cart -H "$AUTH"

# 4. address (once)
curl -s -X POST $API/addresses -H "$AUTH" -H 'content-type: application/json' \
  -d '{"name":"Test","phone":"9000000002","line1":"12 Test St","line2":"Area","city":"Erode","pin":"638001","state":"Tamil Nadu","isDefault":true}'
ADDR=$(curl -s $API/addresses -H "$AUTH" | node -pe 'JSON.parse(require("fs").readFileSync(0))[0].id')

# 5. which payment methods are on?  → {"methods":["PAYTM","COD"]} when Paytm is configured
curl -s $API/payments/methods

# 6. place the order (server computes all prices, shipping and stock)
ORDER=$(curl -s -X POST $API/orders -H "$AUTH" -H 'content-type: application/json' \
  -d "{\"addressId\":\"$ADDR\",\"pay\":\"COD\"}" | node -pe 'JSON.parse(require("fs").readFileSync(0)).orderNo')
curl -s $API/orders/$ORDER -H "$AUTH"
```

### Paying with Paytm (pay = "PAYTM")
```bash
curl -s -X POST $API/orders/$ORDER/paytm -H "$AUTH"          # → { mid, orderId, txnToken, amount, scriptUrl }
# The website opens Paytm's checkout with these. After paying, Paytm posts to /api/payments/paytm/callback.
curl -s -X POST $API/orders/$ORDER/paytm/check -H "$AUTH"    # → {"status":"CONFIRMED"} once Paytm says it's paid
```

### Admin: confirm, ship, deliver
```bash
ADMIN="Authorization: Bearer <admin token>"
curl -s "$API/admin/orders?status=PLACED" -H "$ADMIN"
curl -s -X POST $API/admin/orders/<orderId>/advance -H "$ADMIN" -H 'content-type: application/json' -d '{"to":"CONFIRMED"}'
curl -s -X POST $API/admin/orders/<orderId>/advance -H "$ADMIN" -H 'content-type: application/json' -d '{"to":"SHIPPED","courier":"DTDC","trackingNo":"X123"}'
curl -s -X POST $API/admin/orders/<orderId>/advance -H "$ADMIN" -H 'content-type: application/json' -d '{"to":"DELIVERED"}'
```

---

## 7. Testing Paytm

| Step | How |
|---|---|
| Are my keys and account OK? | `cd backend && npm run paytm:check` → shows ✓/✗ for keys and for starting a payment |
| Real Paytm test payment (staging) | Place an order with UPI on the website, pay with test UPI ID **`7777777777@paytm`** (no real money on staging) |
| Without Paytm (offline) | `node backend/test/fake-paytm.mjs` and set `PAYTM_HOST=http://localhost:4555`, `PAYTM_MID=FAKEMID0001`, `PAYTM_MERCHANT_KEY=FakeMerchantKy16` in `backend/.env`. A stand-in checkout with **Pay (success)** / **Fail payment** buttons appears. Local development only. |
| Webhook | Paytm can't reach `localhost`. Test the webhook in a deployed staging environment, or rely on the minute-by-minute reconciliation job locally. |

How a Paytm payment is confirmed: the order becomes CONFIRMED **only** when the backend's own call to Paytm's Transaction Status API says `TXN_SUCCESS` with the exact amount and merchant ID. Callback and webhook data alone never confirm anything.

Status codes you may see from Paytm: `0000` ok · `2005` / `330` wrong key (checksum) · `334` unknown order id · `239` / `501` account not enabled for payments yet (contact Paytm).

---

## 8. Automated tests

```bash
cd backend
npm test             # unit tests (Paytm checksum compatibility with Paytm's official library)
npm run test:e2e     # end-to-end against the majestronicz_test database (setup in backend/README.md)
```

The e2e suite covers: catalog listing/search, sign-up/sign-in, CSRF, admin access control, server-side prices and shipping,
manual UPI/UTR + admin verification, order expiry with stock release, 20 customers racing for the last unit, and the
Paytm flow against a fake Paytm server (success, failure + retry, forged callbacks, wrong amount, missed callbacks,
payment after cancellation).

---

## 9. Endpoint reference

🔓 public · 👤 signed-in customer · 🛠 admin

| Method | Path | Who | What |
|---|---|---|---|
| GET | `/api/health` | 🔓 | API + database up |
| GET | `/api/catalog/meta` | 🔓 | categories, collections, sort options |
| GET | `/api/catalog/home` | 🔓 | home page data |
| GET | `/api/catalog/products` | 🔓 | listing: `scope=all\|category\|collection\|search`, `slug`, `q`, `sort`, `page`, `in`, `out`, `from`, `to` |
| GET | `/api/catalog/products/{id}` | 🔓 | product details + related |
| GET | `/api/catalog/suggest?q=` | 🔓 | top 6 search matches |
| GET | `/api/catalog/by-ids?ids=1,2` | 🔓 | cards for wishlist ids |
| GET | `/api/catalog/sitemap` | 🔓 | URLs for the sitemap |
| POST | `/api/auth/register` | 🔓 | `{name, phone, email?, password}` → `{user, token}` |
| POST | `/api/auth/login` | 🔓 | `{id (phone or email), password}` → `{user, token}` |
| POST | `/api/auth/logout` | 🔓 | ends the session |
| GET | `/api/auth/me` | 🔓 | current user or null |
| PATCH | `/api/auth/profile` | 👤 | name, phone, email, password (current password needed for sensitive changes) |
| GET | `/api/cart` | 🔓 | cart lines, count, subtotal |
| POST | `/api/cart/items` | 🔓 | `{productId, delta}` add/remove or `{productId, qty}` set (0 removes) |
| GET/POST | `/api/addresses` | 👤 | list / add |
| PUT/DELETE | `/api/addresses/{id}` | 👤 | edit / remove |
| POST | `/api/addresses/{id}/default` | 👤 | make default |
| GET | `/api/payments/methods` | 🔓 | enabled methods, e.g. `["PAYTM","COD"]` |
| POST | `/api/orders` | 👤 | `{addressId, pay}` → `{orderNo}` |
| GET | `/api/orders` | 👤 | my orders |
| GET | `/api/orders/{orderNo}` | 👤 | order details + how to pay |
| POST | `/api/orders/{orderNo}/paytm` | 👤 | start/resume Paytm UPI payment |
| POST | `/api/orders/{orderNo}/paytm/check` | 👤 | ask Paytm now; returns order status |
| POST | `/api/orders/{orderNo}/payment` | 👤 | manual UPI: `{utr}` |
| POST | `/api/orders/{orderNo}/cancel` | 👤 | cancel (before payment/confirmation) |
| POST | `/api/payments/paytm/callback` | Paytm | browser return from Paytm (form post) → redirects to the order page |
| POST | `/api/payments/paytm/webhook` | Paytm | server-to-server payment status |
| GET | `/api/admin/dashboard` | 🛠 | counts, today's sales, low stock, needs attention |
| GET | `/api/admin/orders` | 🛠 | `status`, `q` (order no / phone / name / UTR / Paytm txn), `page` |
| GET | `/api/admin/orders/{id}` | 🛠 | full order |
| POST | `/api/admin/payments/{id}/verify` · `/reject` | 🛠 | manual UPI review `{note}` |
| POST | `/api/admin/orders/{id}/advance` | 🛠 | `{to: CONFIRMED\|SHIPPED\|DELIVERED, courier?, trackingNo?}` |
| POST | `/api/admin/orders/{id}/cancel` | 🛠 | `{note}`; returns stock |
| GET | `/api/admin/categories` | 🛠 | for the product form |
| GET/POST | `/api/admin/products` | 🛠 | list (`q`, `f=low\|out\|hidden`, `page`) / create |
| GET/PATCH | `/api/admin/products/{id}` | 🛠 | details / update (prices in paise). `videos`: YouTube links or .mp4/.webm files; `documents`: `[{title, url}]` |
| PATCH | `/api/admin/products/{id}/quick` | 🛠 | `{stock}` or `{price}` |
| GET | `/api/admin/customers` | 🛠 | search customers |
| POST | `/api/admin/customers/{id}/role` | 🛠 | `{role: CUSTOMER\|ADMIN}` |
