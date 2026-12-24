# pathanperfumes.com (React + Node/Express + MySQL)

```
React (Vite)  ──►  Express API (Node 20+)  ──►  MySQL 8 (any external host, or local Docker)
 client/             server/                      server/src/db/migrations/*.sql
```

```
server/src/
  index.js            app setup, security headers, CORS, graceful shutdown
  config/db.js        mysql2 connection pool, transactions, SSL handling
  db/migrations/      numbered .sql files (the schema lives here)
  db/migrate.js       applies pending migrations (npm run migrate)
  repositories/       all SQL (userRepo, productRepo, otpRepo)
  services/           otpService (code rules), sessionService (sign-in session rules), notify (email via SMTP, WhatsApp via Meta Cloud API, SMS via Twilio/MSG91)
  routes/             HTTP endpoints (health, auth, products)
  middleware/         JWT auth + admin check
  utils/              validation, error handling, password hashing
  scripts/seed.js     admin user + sample perfumes (safe to re-run)
client/src/           storefront UI (components/, data/dummy.js)
  auth/               AuthContext (sign-in state + account calls), session.js (tokens, authFetch), AuthModal (sign in / sign up / verify / delete)
```

## API
- GET  /api/hello                health check for an uptime monitor: 200 when the store can take orders, 503 when the database does not
                                 answer within 4 seconds or its tables could not be updated at start. Never cached
- GET  /api/products             list (?q=, ?category=, ?page=, ?limit=)
- GET  /api/products/:slug       one product
- POST/PUT/DELETE /api/products  admin only (PUT with `variants` replaces the variant list)
- GET  /api/sections             the homepage: `{ sections: [{ id, slug, name, products: [...] }] }`, in display order.
                                 Only live perfumes; sections with none are left out; perfumes with no section come last under "More Perfumes"
- GET  /api/hero                the homepage hero carousel: `{ slides: [...] }`, only slides that are switched on and inside their dates, in order.
                                 Empty list = the site shows the first five perfumes in the shop
- POST /api/subscribe           newsletter sign-up (`{ email }`), saved in the `newsletter_subscribers` table
- POST /api/stock-alerts        "Email me when it is back" (`{ productId, sizeMl, email }`), for a sold-out size; 409 `IN_STOCK` if it can be bought already.
                                 Saved in `stock_alerts`. The 5-minute sweep sends one email once the size has stock again, then deletes the row.
                                 `GET /api/admin/products` gives each size's number of people waiting (`waiting`), shown under Products
- GET  /api/media/:id            a photo uploaded from the admin panel (public, cached for a year)
- GET  /api/settings             how the store looks and moves, plus `announce` (the bar above the header), `sale` (the countdown slide) and
                                 `checkout: { standard: { fee, freeOver, days }, express: { price, days } | null, giftWrap: { price } | null }`.
                                 A part that is switched off comes back as `null`. Also `business` (registered name, address, contact and return rules for the
                                 policy pages) and `legalReady` (true once name, address and email are set; the footer links to `#privacy`, `#terms`, `#returns`)
- GET  /perfume/:slug            a perfume's own page, written for search engines and link previews (title, price, photo, Google product data, `?size=`);
                                 404 once a perfume is gone. Served by Express with `SERVE_CLIENT=true`, else by `perfume.php` (see "Put the site live")
- GET  /api/pages/perfume/:slug  what `perfume.php` puts in that page: `{ status, head, body }`. Always 200; the page's own status is inside
- GET  /api/pages/sitemap.xml    the home page and every perfume on sale (shown at `/sitemap.xml`)
- GET  /p/:slug                  older shared links: sends people and robots on to the perfume's page
- POST /api/visits               counts how far a visit got (`{ id, step, source, device, onPerfume, productId? }`, sent as text). Always 204; robots are left out
- GET/POST /api/saved           signed in: the perfumes saved with the heart (`{ ids }`, product ids). POST `{ ids: [...] }` adds them;
  DELETE /api/saved/:id          removes one. All three answer with the whole list
- GET  /api/points               signed in: loyalty points, `{ on, earn, share, balance, coming, moves }`; only `{ on: false }` while they are switched off
- GET  /api/reviews/product/:id  approved reviews of a perfume: `{ rating: { avg, count }, items: [{ id, rating, body, author, createdAt }] }`.
                                 `author` is first name and last initial only
- GET  /api/reviews/eligible     signed in: perfumes from the customer's delivered orders not reviewed yet (`{ items: [{ productId, name, slug, orderNo }], reviewed: [ids] }`)
- POST /api/reviews              signed in: `{ productId, rating: 1-5, body }` (1000 characters). 403 if no delivered order holds the perfume,
                                 409 if already reviewed. Saved as `pending` until the owner approves it

Admin only, under `/api/admin`: `GET/POST /sections`, `PATCH/DELETE /sections/:id`, `PUT /sections/order` (`{ ids: [...] }`),
`GET/POST /media` (POST the raw image bytes, `Content-Type: image/jpeg|png|webp|gif`, 6 MB max, `?name=` for the file name), `DELETE /media/:id`.
Hero slides, admin only: `GET/POST /hero-slides`, `PATCH/DELETE /hero-slides/:id`, `PUT /hero-slides/order` (`{ ids: [...] }`), 12 slides at most.
Order alerts, admin only: `POST /alerts/test` (`{ email }`, optional) sends a sample alert; 502 if the server cannot send email.
Newsletter, admin only: `GET /subscribers` (`?q=`, `?page=`, `?limit=`), `GET /subscribers.csv` (the whole list), `DELETE /subscribers/:id`.
Visitors, admin only: `GET /visits?days=7|30|90`: `{ since, steps: [{ key, n }], sources, devices, perfumes, onPerfume }`.
Loyalty points, admin only: `GET /points`: `{ held, customers, coming, used, usedOrders }`, what customers hold and have used.
Reviews, admin only: `GET /reviews?status=pending|approved|hidden` (with `counts`), `PATCH /reviews/:id` (`{ status: "approved" | "hidden" }`).
`GET /stats` also returns `reviewsPending`.
Perfumes take a `sectionId` (or `null`) on `POST/PUT /api/admin/products`.

Orders and payments (under `/api/orders`, see "Online payments (Razorpay)" below):
- POST   /quote                  price a cart (`{ items, couponCode, delivery, giftWrap, usePoints }`); also returns `paymentMethods` (`["cod"]` or `["cod","online"]`).
                                 Signed in with `usePoints: true`, the price has as many points taken off as the order allows
- POST   /                       signed in: place an order (`{ items, address, couponCode, paymentMethod: "cod" | "online", delivery, giftWrap, giftNote, usePoints }`).
                                 `delivery` is `"standard"` (default) or `"express"`; `giftWrap` is `true`/`false`; `giftNote` is the card message (200 characters).
                                 Their prices come from the store settings. Asking for an extra that is switched off answers 409 `EXTRA_UNAVAILABLE`.
                                 `usePoints` is the exact number of points the customer was shown. If that is no longer possible the order is refused
                                 with 409 `POINTS`, so nobody pays a total they did not see.
                                 A cash order over the customer's limit of open cash orders answers 409 `COD_LIMIT`.
                                 Online orders come back with `razorpay: { keyId, orderId, amount, currency, expiresInMinutes }`
- POST   /:orderNo/verify        signed in: Razorpay Checkout's result (`{ razorpayOrderId, razorpayPaymentId, razorpaySignature }`) -> marks it paid
- POST   /:orderNo/pay           signed in: reopen payment for an order still awaiting it
- POST   /:orderNo/abandon       signed in: give up on paying and release the stock now
- POST   /api/payments/razorpay/webhook   Razorpay webhook (signed with `RAZORPAY_WEBHOOK_SECRET`)

Accounts (all under `/api/auth`, see "Accounts and verification" below):
- GET    /password-key           public key for encrypting passwords (fetch before each request that sends one)
- POST   /register               create an unverified account and send a code (email, WhatsApp or SMS)
- POST   /verify                 check the code, mark the contact verified, sign in (same answer as /login)
- POST   /resend                 send a new code (60 s apart, 5 per hour)
- POST   /login                  email or mobile + password: access token in the body, refresh token in a cookie
- POST   /refresh                refresh cookie -> new access token and new refresh cookie
- POST   /logout                 end this browser's session and clear the cookie
- GET    /me                     current user (Bearer access token)
- POST   /forgot                 email or mobile -> sends a reset code (same answer whether or not the account exists)
- POST   /forgot/verify          identifier + code -> a reset ticket valid for 10 minutes
- POST   /forgot/reset           ticket + new password -> password changed, signed out on every device
- POST   /delete/request         signed in: password -> sends a confirmation code
- DELETE /me                     signed in: code -> permanently deletes the account

Products come back as `{ id, slug, name, brand, description, category, image, notes:{top,heart,base}, variants:[{id,sizeMl,price,stock,sku}], defaultSizeMl }`. Prices are in rupees.
In `/api/sections` each product also has `rating: { avg, count }` from approved reviews, or `null`.

## Managing the store from the admin panel (`/#admin`)

Sign in with an admin account and press **Admin panel**: it sits in the header next to your name on a computer, and at the top of **Account** on a phone. Only admins see it. **Sign out** is at the foot of the
admin menu on a computer and in its top bar on a phone. Anyone else who opens `/#admin` is sent back to the store, and the API refuses their requests. While the maintenance page is on, open `/#admin` to sign in.

- **Visitors**: how many visits came in the last 7, 30 or 90 days and where they stopped on the way to an order (looked at a perfume, bag, checkout,
  signed in, pressed Place order, ordered), where they came from and which perfumes they opened. The store counts this itself (migration `020`, tables
  `visits` and `visit_perfumes`, `client/src/lib/visits.js`): no cookie, no name, account or IP address, nothing sent to another company, deleted after
  400 days. A browser an admin has signed in on is not counted. End a link you post with `?utm_source=instagram` and it is counted by that name.
- **Products**: add or edit a perfume, its sizes, prices and stock. With two or more sizes, **Default size** picks the one already selected when a
  customer opens it (migration `018`, column `products.default_size_ml`; empty, or sold out, means the smallest size in stock). A perfume with "Show in the store" ticked is on the website straight away.
  **Orders confirm themselves**: a cash-on-delivery order is confirmed the moment it is placed, and an online order as soon as its payment
  is verified; the customer gets the "order confirmed" email. Tick **"I confirm orders for this perfume myself"** on a perfume to stop that:
  any order containing it waits under **New** until you confirm it (migration `014`, column `products.manual_confirm`).
  Cash orders over the amount in **Store design › Checkout** wait too. The customer of a waiting order gets a "we have your order" email.
- **Sections**: the headings on the homepage ("Best Sellers", "Attars", ...). Create, rename, reorder and delete them, and put perfumes in them
  (move an existing one, or "Add new perfume here"). Deleting a section never deletes its perfumes; they move to "More Perfumes".
- **Hero banner**: the rotating banner at the top of the homepage. Add a slide for each discount offer or premium perfume (badge such as "20% OFF", headline,
  description, photo, button text and link), optionally linked to a perfume so it shows the live price. Reorder slides, switch them off, or give a
  start/end date so a sale banner appears and disappears by itself. With no slides showing, the first five perfumes in the shop are shown.
- **Photos**: upload pictures of the bottles (several at once), then choose one when adding or editing a perfume. **Every perfume photo gets the same
  background**: the admin panel cuts the product out of whatever is uploaded and stands it on the shop's stone backdrop, at the same size and on the
  same line. If a photo does not suit it, "Use my photo with its own background" keeps the original, and photos added before this can be changed
  together from the Photos page (originals stay in the library). Hero slide and offer popup photos are left as they are.
  The work happens in the owner's browser (`client/src/admin/backdrop.worker.js`, about 6 seconds a photo) with a 47 MB model in `client/public/cutout/`
  and a 15 MB WebAssembly file in the build; only the admin panel downloads them, once. Upload both with the site. If the website sends its own
  Content-Security-Policy, `script-src` needs `'wasm-unsafe-eval'` (the API's own policy has it). Such photos are marked by `media.backdrop`
  (migration `017`) and `?bg=shop` in their address. Photos are stored in the database (table `media`), so they survive redeploys on any host. Perfumes without a photo show a stand-in bottle marked "Illustration".
- **Store design**: motion and hover effects, which homepage sections show, and four switches that each start off:
  the **announcement bar** (one line above the header, with an optional link), **checkout extras** (gift wrapping with a card message, and
  express delivery with its price and delivery time; express replaces the standard fee), the **sale countdown** (a banner slide counting down
  to the start time, with an "Add to my calendar" button, gone by itself once the sale starts) and the **offer popup**. Gift wrap and express
  orders are marked on the order and in its email.
- **Store design › Checkout › Loyalty points** (off until you switch them on): customers earn points on what they pay for perfumes and use them on a later
  order. One point is always worth ₹1. You choose how many points ₹100 brings (5 unless changed, so 5% back) and how much of an order they can pay
  (50% unless changed). The card shows what customers hold: that is money you will give off later orders. The rules:
  - Points count on the perfumes' price after coupon and points, never on delivery or gift wrapping. The number is fixed when the order is placed and
    arrives when you mark it **Delivered**, so a new rate only applies to later orders.
  - A cancelled or returned order, or an online order nobody paid, gives back the points used on it. A return also takes back what the order brought; if
    those were already spent, the balance goes below zero and the next points fill the gap.
  - Using points never costs a customer free delivery. Points don't expire and can't be exchanged for cash. Deleting an account deletes its points.
  - Switching off hides points everywhere and loses nothing. Orders already placed still bring and return theirs.
  - The terms and privacy pages describe all this by themselves while points are on.

  Every change is a row in `point_moves` (migration `021`), at most one of each kind per order, and the balance is their sum; orders keep `points_used`
  and `points_earn` (migration `022`). The rules are in `server/src/repositories/pointsRepo.js`.
- **Store design › Checkout › New order alerts**: an email to you for every new order (cash orders when placed, online ones once paid), with what to
  pack, who to call and whether it waits for you. Also sent when a payment arrives for an order that was already cancelled, because it needs a refund.
  On by default. They go to the address you enter there, else the business email, else the admin accounts; **Send a test email** shows whether the
  server can send. A failed alert never affects the order and is tried again every 5 minutes for a day (migration `019`, column `orders.owner_alerted_at`).
- **Store design › Checkout › Cash on delivery limits**: how many undelivered cash orders one customer may have (3 to start with, counted by account
  and by phone number), and the total above which a cash order waits for you to confirm it (₹5,000 to start with). 0 switches either one off.
- **Store design › Business & policies**: the registered business name, address, contact, GSTIN and your delivery, return and refund rules.
  They fill in the Privacy policy, Terms of service and Shipping and returns pages, which the footer links to once the name, address and email are saved.
  The source wording is in `docs/legal/`; have it checked before relying on it.
- **Reviews**: customers can review a perfume once an order holding it is marked **Delivered** (from My Orders, once per perfume).
  Reviews wait under **Waiting** until you approve them; then the stars show on the perfume's card and its reviews in the perfume window.
  Hide abusive or off-topic ones, or take an approved one down later (migration `015`, table `reviews`).
- **Subscribers**: everyone who joined the newsletter from the homepage. Search, remove someone who opts out, or download the whole list as a CSV
  for your email tool. The website does not send newsletters itself.

## 1. Database

Any MySQL 8.0+ server works (MariaDB 10.5+ also works). Pick one:

**Hosted MySQL** (Hostinger remote MySQL, Aiven, DigitalOcean, AWS RDS, ...)
1. Create a database and a user. If the host has an IP allow-list, add your API server's IP.
2. Build the connection string: `mysql://USER:PASSWORD@HOST:3306/DATABASE`
   (URL-encode special characters in the password: `@` becomes `%40`, `#` becomes `%23`).
3. Put it in `server/.env` as `DATABASE_URL`.
   TLS is switched on automatically for remote hosts. If your host has no TLS, set `DATABASE_SSL=false`;
   if it uses a self-signed certificate, provide `DATABASE_SSL_CA` (or, as a last resort, `DATABASE_SSL_REJECT_UNAUTHORIZED=false`).

**Local alternative:** `docker compose up -d` starts MySQL 8.4 on port 3306. The default
`DATABASE_URL` in `.env.example` already points to it.

## 2. Run on your computer

Terminal 1 (server):
```bash
cd server
npm install
cp .env.example .env     # edit DATABASE_URL, JWT_SECRET, ADMIN_PASSWORD
npm run migrate          # creates the tables
npm run seed             # admin user + 6 sample perfumes
npm run dev
```
Check http://localhost:5000/api/hello. It should say `"database": "connected"`.

Terminal 2 (client):
```bash
cd client
npm install
npm run dev
```
Open http://localhost:3000

Changing the schema later: add `002_something.sql` to `server/src/db/migrations/` and run `npm run migrate`.
Never edit a migration that has already been applied. MySQL cannot roll back `CREATE`/`ALTER`, so keep each
migration small; a migration is recorded as applied only after all of its statements succeed.

## 3. Put the site live

Frontend (Hostinger shared hosting):
```bash
cd client && npm run build
```
Upload everything inside `client/dist/` to `public_html`, **including `.htaccess`** (file managers hide names that start with a dot). If `public_html`
already has a `.htaccess`, add the lines to it instead of replacing it. Turn on SSL and Force HTTPS.

**Perfume pages.** `/perfume/<slug>` is not a file: `.htaccess` hands it to `perfume.php`, which asks the API for that perfume and puts it into
`index.html` (so the host needs Apache or LiteSpeed with PHP and its curl extension, as Hostinger shared hosting has). Put the API live first, then the
website, and open one perfume's address directly. A "not found" page from the host means the `.htaccess` did not arrive or is not read.
Then add the site to Google Search Console and submit `https://pathanperfumes.com/sitemap.xml`. Google takes days to weeks to list new pages, and lists
nothing while the store is in maintenance (the pages answer 503).

API: deploy `server/` to Hostinger "Node.js Apps", Render or Railway.
Set these environment variables on the host (never commit `.env`):
- `DATABASE_URL` (your MySQL connection string), `JWT_SECRET`
- `CORS_ORIGIN=https://pathanperfumes.com,https://www.pathanperfumes.com`
- `STORE_URL=https://pathanperfumes.com` (the addresses in emails, perfume pages and the sitemap) and `API_URL=https://api.pathanperfumes.com` (where photos are served from)
- Build/start: `npm install` then `npm start` (root directory: `server`)
- Run `npm run migrate` once (locally with the live `DATABASE_URL` is fine, if the host allows your IP).

Then rebuild the client pointing at the live API and re-upload dist/:
```bash
cd client && VITE_API_URL=https://api.pathanperfumes.com npm run build
```

**Before the store opens.** With `VITE_MAINTENANCE_MODE=true` in `client/.env`, visitors see a "coming soon" page instead of the store.
Set `VITE_LAUNCH_DATE` beside it, in Indian time (`2027-01-15 10:00`, or only `2027-01-15`), and the page also says the store opens
with a Launch Sale, with the date and a countdown; leave it empty to show none of that. Both are read when the client is built, so rebuild and upload after a change. The store does
not open by itself at zero: the page then says it is opening any moment, until you build with `VITE_MAINTENANCE_MODE=false`.

## Accounts and verification

**Sign up.** The customer picks *Email* or *WhatsApp number*, enters that contact, a name and a password. The
account is created **unverified** and a 6-digit code is sent (by email, or on WhatsApp with SMS as a backup). Entering it marks the contact verified and signs
them in. Signing in before verifying returns `403 NOT_VERIFIED`; the site then sends a fresh code and asks for it.
If someone abandons sign-up, the same email/number can sign up again later (nobody can squat on it).

**Sign in.** Email *or* mobile number plus password. A mobile number works with or without `+91`.

**Staying signed in.** Rules are in `server/src/services/sessionService.js`.
- The *access token* is a JWT that lasts 15 minutes. The browser keeps it in memory only and renews it automatically.
- The *refresh token* is in an httpOnly cookie and is replaced each time it is used. It lasts 30 days from the last use,
  so people who visit at least once a month stay signed in. If an already replaced token is used again (after a
  60-second allowance for several tabs), it was probably copied, and that session is ended.
- Each signed-in browser is a row in the `sessions` table. Signing out deletes the row, which also stops its access token at once.
  To sign someone out everywhere: `DELETE FROM sessions WHERE user_id = '...'`.
- In client code, use `authFetch` (`client/src/auth/session.js`) for every request that needs a signed-in user.
- The cookie only works if the site and API share a domain (`pathanperfumes.com` and `api.pathanperfumes.com`) and use HTTPS.
  An API left on a host's own address (`something.onrender.com`) cannot keep people signed in: give it a subdomain.

**Forgot password.** From the sign-in screen, *Forgot password?* asks for the email or mobile number the person
signs in with. A code goes to that contact, but only if it is a verified contact of an account. The answer is the
same either way, so the form can't be used to find out who is a customer. The right code is swapped for a reset
ticket (10 minutes, `services/passwordResetService.js`) that works once: it is tied to the current password, so it
stops working as soon as the password changes. Saving the new password ends every session of that account.

**Delete account.** Signed-in customer enters their password, receives a code on their verified email (or
mobile), enters it, and the account is permanently deleted. The only admin account cannot be deleted.

**Code rules** (`server/src/services/otpService.js`): 6 digits, valid 10 minutes, single use, 5 wrong guesses
then a new code is needed, a new code every 60 s and at most 5 per hour, a new code cancels the old one, and only
a keyed hash is stored. Per-IP limits sit on top (`middleware/rateLimit.js`).

**Where codes go** (set in `server/.env`, see `.env.example`):
- *Email*: any SMTP mailbox. On Hostinger create a mailbox (Emails in hPanel, e.g. `no-reply@pathanperfumes.com`)
  and set `SMTP_HOST=smtp.hostinger.com`, `SMTP_PORT=465`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`.
- *Look of the emails*: `server/src/services/emailTemplates.js` holds the welcome (sign-up code), delete-account code and order emails
  (confirmed, packed, shipped, delivered, cancelled, returned). Set these on the live server: `STORE_URL=https://pathanperfumes.com` (every button
  and link), `API_URL=https://api.pathanperfumes.com` if the API has its own address (product photos), and `BUSINESS_ADDRESS` (printed at the foot;
  left out while empty). `WHATSAPP_NUMBER` overrides the number, which otherwise matches the website.
- *WhatsApp* (phone numbers; the default way phone codes travel): Meta's WhatsApp Cloud API. Meta charges each code
  as an authentication message (roughly ₹0.10–0.15 in India; see Meta's rate card). Setup:
  1. In Meta Business Manager, add a WhatsApp Business Platform number (it cannot also be in use in the normal WhatsApp
     app unless you turn on Meta's coexistence option), and add a payment method.
  2. Create a message template of category **Authentication** with a **Copy code** button, and wait for approval.
  3. Create a System User with a permanent access token that has `whatsapp_business_messaging`.
  4. Set `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_OTP_TEMPLATE` (the template name), and optionally
     `WHATSAPP_OTP_LANGUAGE` (default `en`, it must match the template) and `WHATSAPP_API_VERSION` (default `v23.0`).
  A phone code is sent by WhatsApp first. If that fails (for example the number is not on WhatsApp) and an SMS provider
  is set, it goes by SMS instead; otherwise the person sees "We could not send the code". The API answers say which
  way the code went (`via`: `whatsapp`, `sms` or `email`) so the site can say "on WhatsApp" or "by text message".
- *SMS* (backup for WhatsApp, or alone): `SMS_PROVIDER=twilio` (Twilio keys) or `msg91` (auth key + template id). In India, SMS needs a registered
  sender and an approved message template (DLT); MSG91 walks you through it. The template must contain the `##OTP##` variable.
- *Development*: with nothing configured, the code is **printed in the server terminal**, so you can test everything locally.
- *Production*: set `NODE_ENV=production`. The server then refuses to "send" codes unless email/WhatsApp/SMS is really configured.

Existing accounts (such as the seeded admin) are treated as verified by migration `002`.

## Online payments (Razorpay)
Checkout offers **Pay online** (UPI, cards, netbanking, wallets) next to cash on delivery once these are set in `server/.env`:

```
RAZORPAY_KEY_ID=rzp_test_xxxxxxxx         # Dashboard > Account & Settings > API Keys (test keys first, live keys when you go live)
RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxxxx      # server only, never in client/.env
RAZORPAY_WEBHOOK_SECRET=any-long-random   # the secret you type when creating the webhook
# RAZORPAY_HOLD_MINUTES=30                # how long an unpaid online order holds its stock (10 minimum)
```

With the keys missing, the site keeps working with cash on delivery only.

**How it works.** The customer places the order with "Pay online". The server prices the cart, takes the stock and creates
the order with status `awaiting` (shown as "Awaiting payment" in the admin panel), then creates a Razorpay order for the exact total.
Razorpay Checkout opens in the browser. When it reports success, the server checks Razorpay's signature (HMAC with the key secret)
before marking the order `paid`, and the order moves to `pending` ("New") like any other. The browser's word is never trusted on its own.

- **Webhook (recommended).** In Dashboard > Webhooks, add `https://<your API>/api/payments/razorpay/webhook` with the
  `payment.captured` and `order.paid` events and your `RAZORPAY_WEBHOOK_SECRET`. This confirms payments even if the customer closes the tab first.
- **Capture.** Keep automatic capture on (Dashboard > Account & Settings > Payment capture), so authorised payments are captured.
- **Unpaid orders.** Every 5 minutes the server checks orders still awaiting payment after `RAZORPAY_HOLD_MINUTES`. It asks Razorpay
  first: paid ones are confirmed, and the rest are cancelled with their stock and coupon use given back.
- **Late payments.** If money arrives for an order that was already cancelled, the order is marked paid and its history says to refund it.
  Refund from the Razorpay dashboard, then press "Record refund" in the admin panel. Refunds are not issued automatically.
- **Single-deployment mode** (`SERVE_CLIENT=true`): the server's Content-Security-Policy already allows `checkout.razorpay.com`. If another
  host or CDN serves the site, allow `https://checkout.razorpay.com` (scripts) and `https://api.razorpay.com` (frames) there too.
- **UPI or card.** At checkout the customer picks UPI, card or "other" (netbanking and wallets). The choice only narrows the methods shown in
  Razorpay Checkout; the order is still `paymentMethod: "online"`, and the server confirms it the same way.
- **Testing.** With test keys, use Razorpay's test cards or UPI ID `success@razorpay`. No real money moves.

## Security notes
- This app reads and writes the database only through the Express server. Use a dedicated MySQL user with
  rights on this one database only (not root), and never expose port 3306 to the whole internet.
- Passwords are bcrypt-hashed (8 to 72 characters); new accounts are always `customer`; admins are created by the seed script.
- The browser encrypts passwords (RSA-OAEP) before sending them, as `encryptedPassword`; `/register`, `/login` and `/delete/request`
  refuse plain-text ones. This keeps passwords out of request bodies and logs but does not replace HTTPS, which is still required
  (browsers only allow the encryption on `https://` or `localhost`). Deploy the client and server together.
  The key is created at each server start; if you run several API processes, set the same `PASSWORD_PRIVATE_KEY` (RSA 2048 PEM, `\n` for line breaks) on all.
- Login gives the same error for an unknown account and a wrong password, and verification endpoints don't reveal who has an account.
- Codes go to the email or phone saved on the account, never to the address someone typed, and emails are compared letter for letter
  (migration `024`). Otherwise `name@gmáil.com`, which anyone could own, would match `name@gmail.com` and receive its reset code.
- No token is stored where page scripts can read it later (see "Staying signed in"). An XSS bug could still act as the user while the page is open, so keep the site free of untrusted HTML.
- Keep `DATABASE_URL` and `JWT_SECRET` on the server only. Do not put them in `client/.env`.
- All SQL uses `?` placeholders (values are never concatenated into queries).

## Notes for people coming from the PostgreSQL version
- IDs are still UUID strings (stored as `CHAR(36)`, generated by the API), so the JSON the React app gets is unchanged.
- Product search is a case-insensitive "contains" match on name, brand and description (every word must match),
  replacing PostgreSQL full-text search. For a very large catalog, add a `FULLTEXT` index in a new migration.
- Existing data: export from Postgres and import through the seed/admin API, or write a one-off script. Nothing is migrated automatically.

## Next steps
Forgot-password (reuses the same code system), cart and orders (copy the price onto each order line at purchase time; when orders exist, change account deletion to anonymise the user instead of removing the row), automatic refunds from the admin panel through the Razorpay API, an admin screen for products, and image uploads (Cloudinary or S3).
