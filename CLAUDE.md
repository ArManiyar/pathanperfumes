# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Pathan Perfumes (pathanperfumes.com) is an Indian online perfume and attar store. It has two separate npm packages: `client/` (React 18 + Vite, plain JSX, no router library) and `server/` (Express 4, ES modules, Node 20+, MySQL 8 via `mysql2`). README.md is the main reference for the API, environment variables, deployment and the account, payment and security rules. Read it before changing auth, orders or payments.

## Commands

There are no test, lint or typecheck scripts. To check a change, run the app and hit the endpoints yourself.

```bash
docker compose up -d                  # optional local MySQL 8.4 on :3306 (user/pass pathan/pathan, db pathanperfumes)

cd server
npm run dev                           # node --watch, API on PORT (default 5001)
npm run migrate                       # apply pending migrations manually
npm run seed                          # admin user + sample perfumes (safe to re-run)
npm run seed:orders                   # sample orders

cd client
npm run dev                           # Vite on :3000, proxies /api -> http://localhost:5001 (override with API_PROXY)
npm run build                         # outputs client/dist; set VITE_API_URL for a separate API host
```

Health check: `GET /api/hello` reports whether the database is connected. The README says port 5000, but the real default in `server/src/index.js` and the Vite proxy is **5001**.

## Architecture

**Server layering** (`server/src`): `routes/` → `services/` (business rules) → `repositories/` (all SQL lives here, always with `?` placeholders). `config/db.js` holds the pool and transaction helper, and handles TLS automatically for remote hosts. Errors go through `utils/errors.js` and the central `errorHandler`. In `index.js`, `/api/payments` is mounted *before* `express.json()` so the Razorpay webhook can check its signature against the raw body. Keep that order.

**Startup side effects** (`index.js` `boot()`): on every start, migrations run automatically (`db/runMigrations.js`; turn this off with `AUTO_MIGRATE=false`). A 5-minute sweep (`paymentService.sweepExpired`) also starts. It cancels unpaid online orders and gives back their stock and coupon use, then emails people waiting for a size that is back (`services/stockAlerts.js`), so code that changes stock needs no hook of its own. `SERVE_CLIENT=true` makes Express serve `client/dist` as a single deployment.

**Migrations**: numbered `.sql` files in `server/src/db/migrations/`. Add a new `NNN_name.sql` and never edit one that has already been applied. MySQL can't roll back DDL, so keep each migration small. IDs are UUID `CHAR(36)` values that the API generates, not auto-increment.

**Auth model** (see README "Accounts and verification" and "Security notes"):
- The access JWT lasts 15 minutes and lives only in memory. The rotating refresh token sits in an httpOnly cookie and is backed by a `sessions` table row. Reusing a refresh token after it has been replaced ends that session. The rules are in `services/sessionService.js`.
- Passwords are RSA-OAEP encrypted in the browser (`client/src/auth/encryptPassword.js`, key from `GET /api/auth/password-key`). The server refuses plain-text passwords on `/register`, `/login` and `/delete/request`.
- OTP rules (6 digits, 10 min, rate limits) are in `services/otpService.js`. In development with no SMTP or SMS configured, codes are printed to the server terminal. With `NODE_ENV=production`, the server refuses to send codes unless email or SMS is configured.
- Admins are created only by the seed script. `middleware/auth.js` checks the role on every `/api/admin` request.

**Orders and payments**: online orders hold their stock in status `awaiting` until Razorpay's signature is verified (`/verify` or the webhook). Then they become `paid` → `pending`. The browser's result is never trusted on its own. Without Razorpay keys, checkout offers cash on delivery only. Order and OTP emails are built in `services/emailTemplates.js` and `orderMail.js`.

**Loyalty points** (off by default, `points` in the store settings): 1 point = ₹1. `repositories/pointsRepo.js` holds the rules; a balance is the sum of `point_moves`. Any code that changes an order's status must call `points.follow(db, order, to)` before it touches stock. In order code, read settings before `withTransaction`, lock the customer's row before reading a balance, and lock sizes in id order: live is MariaDB, where another order means a clash. `withTransaction` retries a clash, so its callback may only talk to the database.

**Client**:
- `App.jsx` routes by `window.location.hash`, except a perfume, which has a real address, `/perfume/<slug>` (`lib/address.js`): a window over the shop when tapped there, its own page (`pages/Perfume.jsx`) when arrived at directly. The server writes that page's title, price and Google product data (`services/perfumePage.js`), served by Express with `SERVE_CLIENT=true`, or through `client/public/.htaccess` and `perfume.php` on static hosting. Go through `lib/address.js` rather than calling `history` yourself. `#admin` lazy-loads `admin/AdminPanel.jsx` (admins only; anyone else is sent back to the store). `#shop-<slug>` scrolls to a section.
- Every authenticated request must use `authFetch` from `client/src/auth/session.js`, which attaches the token and refreshes it. `AuthContext.jsx` holds the sign-in state.
- `lib/visits.js` counts how far a visit gets (Admin › Visitors). It must stay free of anything personal: the privacy policy (`pages/Legal.jsx`) says so.
- `lib/motion.js` has the movements CSS cannot do (the drop into the bag, a perfume growing out of its card and back). Movement starts from what the visitor did, never moves or covers a price, and must respect `motionLevel()`: "gentle" keeps only a glow, "off" nothing. CSS movements go under `:root[data-motion="full"]` inside `@media (prefers-reduced-motion: no-preference)`.
- The cart is in `cart/` (`BagContext`, `CartDrawer`, `razorpay.js` for Checkout).
- Homepage content (sections, hero slides, store settings, uploaded photos stored in the DB `media` table) comes from the API and is edited by the owner. Layouts must cope with any number of items, long names and missing photos (`ProductArt` draws a stand-in bottle).
- `Maintenance.jsx` is shown while maintenance mode is on (`VITE_MAINTENANCE_MODE=true`), with the Launch Sale and a countdown to `VITE_LAUNCH_DATE` when that is set. `/#admin` still works then.

## Design and product context

- `PRODUCT.md`: audiences, positioning, and operating context (rupees formatted `en-IN`, Indian addresses with 6-digit pincodes, WhatsApp-led help).
- `DESIGN.md`: the visual system (cream and copper by day, night and gold over the shop, Cormorant Garamond display with Hanken Grotesk text, perfumes on stone panels). Follow its tokens for UI work.
- `.claude/skills/impeccable` and `.claude/agents/impeccable-*` hold the project's design workflow, with state under `.impeccable/`.
