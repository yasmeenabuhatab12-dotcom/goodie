# Goodie | قوتي

Surplus-food marketplace for Amman. Bakeries, sweet shops, restaurants, cafés, hotels and supermarkets sell unsold food as discounted **Surprise Bags**. Customers reserve in the app, pay cash at pickup, and show a 4-digit code / QR in store.

**Live:** https://goodie-jo.vercel.app (Vercel + Neon Postgres, Frankfurt). Every push to `main` deploys automatically.

**Stage 1 MVP**: phone + password auth, vendor onboarding with admin approval, bag management with one-tap "Post surplus now", customer list + map browsing, cash reservations with pickup code + QR, vendor pickup screen, customer order history. Arabic (RTL) is the default; English is one tap away.

---

## Test logins

All accounts use the password **`Goodie2026!`**. You can type phone numbers in any format (`0791000001`, `+962 79 100 0001`, …).

| Role | Name | Phone | Notes |
|---|---|---|---|
| Admin | Goodie Admin | `0790000000` | Opens on the vendor approvals page |
| Vendor | Salem Haddad | `0791000001` | **Abu Salem Bakery** (مخبز أبو سالم), Jabal Amman, approved |
| Vendor | Rana Khalil | `0791000002` | **Al-Balad Kunafa House** (بيت الكنافة – البلد), Downtown, approved |
| Customer | Lina Mansour | `0781000001` | Arabic UI |
| Customer | Omar Nasser | `0771000002` | English UI |

To try the **new-vendor flow**, sign up on `/signup` with "I own a business", fill in the shop form, then log in as the admin to approve it or ask for changes.

> **Live site:** the demo password is public, so change the admin's password from the account screen (person icon, top bar) on the live site. Admins still on the demo password see a red warning until they do. Set `ADMIN_PASSWORD` in Vercel so a freshly seeded database never gets the demo password for the admin.

### Business registration flow

1. Owner signs up as a business, then sends the shop form. One name (Arabic or English) is enough, and they must place the map pin themselves (or use "Use my location").
2. The application waits under **Pending review** in `/admin`, oldest first, and the Admin tab shows a count. Owners who made an account but never sent the form are under **Not finished**, with call and WhatsApp buttons.
3. Admin **approves**, or **asks for changes** with a note. The owner sees the note, fixes the details, and the shop goes back to Pending.
4. If an approved shop later changes its name, address or pin, it stays live but shows **Details changed** to the admin until marked "Looks fine".

### Emails

Goodie emails people through [Resend](https://resend.com) (free plan: 3,000 emails a month, 100 a day), in each person's language (Arabic or English):

| When | Who |
|---|---|
| Signs up | Customer (if they gave an email) and business owner |
| Sends the shop form, or resends it after fixing | Business owner |
| Admin approves, asks for changes (with the note), suspends, or reactivates | Business owner |

Businesses must give an email at sign-up; owners without one can add it on the account screen.

Set these in Vercel (Settings → Environment Variables): `RESEND_API_KEY`, `EMAIL_FROM` (e.g. `Goodie <hello@yourdomain.com>`, on a domain verified in Resend), optionally `EMAIL_REPLY_TO` and `APP_URL`. Without `RESEND_API_KEY` nothing is sent and emails are only logged. Until a domain is verified, Resend only delivers to your own Resend account address.

Set `SUPPORT_WHATSAPP` / `CONTACT_EMAIL` in `web/src/content/pages.ts` to show owners a way to contact you while they wait.

---

## Running locally

Requirements: Node 20+, PostgreSQL 16 (or Docker).

```bash
# 1. Database (skip if you already run Postgres locally)
docker compose up -d

# 2. Install
npm install

# 3. Configure the API
cp server/.env.example server/.env      # edit DATABASE_URL / JWT_SECRET if needed

# 4. Create tables and seed 15 vendors, 30 bags and the test accounts
npm run db:migrate
npm run db:seed

# 5. Start API (:4000) and web app (:5173)
npm run dev
```

Open http://localhost:5173. The web dev server proxies `/api` to the API.

> **Seed times are relative to "now" in Amman.** Bags whose pickup window has already closed today move to tomorrow, so there is always something to reserve. Re-run `npm run db:seed` any time to reset all data.

### Tests

```bash
npm test                 # API tests (vitest + supertest) against the goodie_test database
node e2e/dod.cjs         # browser walkthrough of the Stage 1 definition of done (needs API + web running, and Playwright)
```

`npm test` needs a database called `goodie_test` (configured in `server/.env.test`). It resets that database on every run.

---

## Project layout

```
server/                     Express + Prisma API (TypeScript)
  prisma/schema.prisma      Data model (money stored as integer fils: 1 JOD = 1000)
  prisma/seed.ts            Amman vendors, bags, test accounts
  src/routes/               auth, bags (public), orders (customer), vendor, admin
  src/lib/                  time (Asia/Amman), money, pickup codes, phone parsing, JWT
  src/jobs/                 card-hold expiry job (ready for Stage 2, no-op today)
  tests/api.test.ts         business-rule and race-condition tests
web/                        React + Vite + Tailwind PWA ("/" = marketing homepage, "/explore" = bag list)
  src/i18n/ar.json, en.json All UI text (Arabic default, RTL)
  src/pages/                customer, vendor, admin, auth screens
  src/components/           BagCard, BagMap (Leaflet/OSM), QrCode, CodeScanner, UI kit
e2e/dod.cjs                 Playwright definition-of-done walkthrough
```

## Business rules and where they live

| Rule | Where |
|---|---|
| Prices in JOD, always 3 decimals (`2.500 JOD` / `2.500 د.أ`) | `web/src/lib/format.ts` (`jod`); stored as fils |
| Timezone Asia/Amman | `server/src/lib/time.ts`, `web/src/lib/format.ts` |
| Price ≤ 50% of original value | `checkBagRules` in `server/src/routes/vendor.ts` (create + edit), mirrored in the form |
| Reservations close 30 min before pickup ends | `POST /api/orders` + the `canReserve` flag on every bag |
| Stock can never go below 0 | One conditional `UPDATE … WHERE quantityLeft >= n` inside a transaction (`server/src/routes/orders.ts`) |
| Customer can cancel until 2 h before pickup starts | `POST /api/orders/:id/cancel` (restores stock) |
| Unique 4-digit pickup code + QR | `server/src/lib/pickupCode.ts`: unique per vendor per pickup day among active orders, with a per-vendor advisory lock. QR payload is `GOODIE:<orderId>:<code>` |
| Unpaid card holds expire after 10 min | `server/src/jobs/expireCardReservations.ts`. Card payments aren't built yet, so it never fires in Stage 1 |

## API overview

All errors return `{ "error": { "code": "BAG_SOLD_OUT", "message": "Sorry, this bag just sold out" } }`. The web app translates `code` into Arabic or English.

| Method | Path | Who |
|---|---|---|
| POST | `/api/auth/signup`, `/api/auth/login` | anyone |
| GET/PATCH | `/api/auth/me` | logged in |
| POST | `/api/auth/otp/send`, `/api/auth/otp/verify` | **stub → 501** (`TODO(OTP)`) |
| GET | `/api/bags?neighbourhood=&category=&availableNow=true&lat=&lng=`, `/api/bags/:id` | anyone |
| POST | `/api/orders` · GET `/api/orders/mine`, `/api/orders/:id` · POST `/api/orders/:id/cancel` | customer |
| GET/POST/PATCH | `/api/vendor/profile` | vendor |
| GET/POST | `/api/vendor/bags` · POST `/api/vendor/bags/quick` · GET `/api/vendor/bags/quick-defaults` | approved vendor |
| PATCH | `/api/vendor/bags/:id`, `/api/vendor/bags/:id/active` | approved vendor |
| GET | `/api/vendor/pickups/today` · POST `/api/vendor/pickups/lookup` | vendor |
| POST | `/api/vendor/orders/:id/collect`, `/api/vendor/orders/:id/no-show` | vendor |
| GET | `/api/admin/vendors?status=` · PATCH `/api/admin/vendors/:id/status` (`note` required to reject) · GET `/api/admin/unfinished` · POST `/api/admin/vendors/:id/checked` | admin |

## Deployment (Vercel)

- `vercel.json` builds with `npm run deploy:build`, which bundles the API into one serverless function (`api/index.mjs`), runs `prisma migrate deploy`, seeds demo data **only if the database is empty**, and builds the web app.
- Environment variables: `DATABASE_URL` and `DATABASE_URL_UNPOOLED` (added by the Neon integration) and `JWT_SECRET`.
- The card-hold expiry job doesn't run on serverless. It isn't needed until card payments exist (Stage 2 should use a Vercel Cron).

## Not in Stage 1

Card payments, notifications, reviews (table exists, no UI), donations, analytics, Ramadan mode, SMS OTP (stubbed).
