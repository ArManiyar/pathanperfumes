# pathanperfumes.com (React + Node/Express + MySQL)

```
React (Vite)  ──►  Express API (Node 18+)  ──►  MySQL 8 (any external host, or local Docker)
 client/             server/                      server/src/db/migrations/*.sql
```

```
server/src/
  index.js            app setup, security headers, CORS, graceful shutdown
  config/db.js        mysql2 connection pool, transactions, SSL handling
  db/migrations/      numbered .sql files (the schema lives here)
  db/migrate.js       applies pending migrations (npm run migrate)
  repositories/       all SQL (userRepo, productRepo, otpRepo)
  services/           otpService (code rules), sessionService (sign-in session rules), notify (email via SMTP, SMS via Twilio/MSG91)
  routes/             HTTP endpoints (health, auth, products)
  middleware/         JWT auth + admin check
  utils/              validation, error handling, password hashing
  scripts/seed.js     admin user + sample perfumes (safe to re-run)
client/src/           storefront UI (components/, data/dummy.js)
  auth/               AuthContext (sign-in state + account calls), session.js (tokens, authFetch), AuthModal (sign in / sign up / verify / delete)
```

## API
- GET  /api/hello                health check (also reports database status)
- GET  /api/products             list (?q=, ?category=, ?page=, ?limit=)
- GET  /api/products/:slug       one product
- POST/PUT/DELETE /api/products  admin only (PUT with `variants` replaces the variant list)
- GET  /api/sections             the homepage: `{ sections: [{ id, slug, name, products: [...] }] }`, in display order.
                                 Only live perfumes; sections with none are left out; perfumes with no section come last under "More Perfumes"
- GET  /api/hero                the homepage hero carousel: `{ slides: [...] }`, only slides that are switched on and inside their dates, in order.
                                 Empty list = the site shows the first five perfumes in the shop
- POST /api/subscribe           newsletter sign-up (`{ email }`), saved in the `newsletter_subscribers` table
- GET  /api/media/:id            a photo uploaded from the admin panel (public, cached for a year)

Admin only, under `/api/admin`: `GET/POST /sections`, `PATCH/DELETE /sections/:id`, `PUT /sections/order` (`{ ids: [...] }`),
`GET/POST /media` (POST the raw image bytes, `Content-Type: image/jpeg|png|webp|gif`, 6 MB max, `?name=` for the file name), `DELETE /media/:id`.
Hero slides, admin only: `GET/POST /hero-slides`, `PATCH/DELETE /hero-slides/:id`, `PUT /hero-slides/order` (`{ ids: [...] }`), 12 slides at most.
Newsletter, admin only: `GET /subscribers` (`?q=`, `?page=`, `?limit=`), `GET /subscribers.csv` (the whole list), `DELETE /subscribers/:id`.
Perfumes take a `sectionId` (or `null`) on `POST/PUT /api/admin/products`.

Accounts (all under `/api/auth`, see "Accounts and verification" below):
- GET    /password-key           public key for encrypting passwords (fetch before each request that sends one)
- POST   /register               create an unverified account and send a code (email or SMS)
- POST   /verify                 check the code, mark the contact verified, sign in (same answer as /login)
- POST   /resend                 send a new code (60 s apart, 5 per hour)
- POST   /login                  email or mobile + password: access token in the body, refresh token in a cookie
- POST   /refresh                refresh cookie -> new access token and new refresh cookie
- POST   /logout                 end this browser's session and clear the cookie
- GET    /me                     current user (Bearer access token)
- POST   /delete/request         signed in: password -> sends a confirmation code
- DELETE /me                     signed in: code -> permanently deletes the account

Products come back as `{ id, slug, name, brand, description, category, image, notes:{top,heart,base}, variants:[{id,sizeMl,price,stock,sku}] }`. Prices are in rupees.

## Managing the store from the admin panel (`/#admin`)

Sign in with an admin account, open **Account**, then press **Admin panel** (next to Sign out). Only admins see this button. Anyone else who
opens `/#admin` is sent back to the store, and the API refuses their requests. While the maintenance page is on, open `/#admin` to sign in.

- **Products**: add or edit a perfume, its sizes, prices and stock. A perfume with "Show in the store" ticked is on the website straight away.
- **Sections**: the headings on the homepage ("Best Sellers", "Attars", ...). Create, rename, reorder and delete them, and put perfumes in them
  (move an existing one, or "Add new perfume here"). Deleting a section never deletes its perfumes; they move to "More Perfumes".
- **Hero banner**: the rotating banner at the top of the homepage. Add a slide for each discount offer or premium perfume (badge such as "20% OFF", headline,
  description, photo, button text and link), optionally linked to a perfume so it shows the live price. Reorder slides, switch them off, or give a
  start/end date so a sale banner appears and disappears by itself. With no slides showing, the first five perfumes in the shop are shown.
- **Photos**: upload pictures of the bottles (several at once), then choose one when adding or editing a perfume. Photos are shrunk in the
  browser first and stored in the database (table `media`), so they survive redeploys on any host. Perfumes without a photo show a stand-in bottle marked "Illustration".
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
Upload everything inside `client/dist/` to `public_html`. Turn on SSL and Force HTTPS.

API: deploy `server/` to Hostinger "Node.js Apps", Render or Railway.
Set these environment variables on the host (never commit `.env`):
- `DATABASE_URL` (your MySQL connection string), `JWT_SECRET`
- `CORS_ORIGIN=https://pathanperfumes.com,https://www.pathanperfumes.com`
- Build/start: `npm install` then `npm start` (root directory: `server`)
- Run `npm run migrate` once (locally with the live `DATABASE_URL` is fine, if the host allows your IP).

Then rebuild the client pointing at the live API and re-upload dist/:
```bash
cd client && VITE_API_URL=https://api.pathanperfumes.com npm run build
```

## Accounts and verification

**Sign up.** The customer picks *Email* or *Mobile OTP*, enters that contact, a name and a password. The
account is created **unverified** and a 6-digit code is sent. Entering it marks the contact verified and signs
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

**Delete account.** Signed-in customer enters their password, receives a code on their verified email (or
mobile), enters it, and the account is permanently deleted. The only admin account cannot be deleted.

**Code rules** (`server/src/services/otpService.js`): 6 digits, valid 10 minutes, single use, 5 wrong guesses
then a new code is needed, a new code every 60 s and at most 5 per hour, a new code cancels the old one, and only
a keyed hash is stored. Per-IP limits sit on top (`middleware/rateLimit.js`).

**Where codes go** (set in `server/.env`, see `.env.example`):
- *Email*: any SMTP mailbox. On Hostinger create a mailbox (Emails in hPanel, e.g. `no-reply@pathanperfumes.com`)
  and set `SMTP_HOST=smtp.hostinger.com`, `SMTP_PORT=465`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`.
- *SMS*: `SMS_PROVIDER=twilio` (Twilio keys) or `msg91` (auth key + template id). In India, SMS needs a registered
  sender and an approved message template (DLT); MSG91 walks you through it. The template must contain the `##OTP##` variable.
- *Development*: with nothing configured, the code is **printed in the server terminal**, so you can test everything locally.
- *Production*: set `NODE_ENV=production`. The server then refuses to "send" codes unless email/SMS is really configured.

Existing accounts (such as the seeded admin) are treated as verified by migration `002`.

## Security notes
- This app reads and writes the database only through the Express server. Use a dedicated MySQL user with
  rights on this one database only (not root), and never expose port 3306 to the whole internet.
- Passwords are bcrypt-hashed (8 to 72 characters); new accounts are always `customer`; admins are created by the seed script.
- The browser encrypts passwords (RSA-OAEP) before sending them, as `encryptedPassword`; `/register`, `/login` and `/delete/request`
  refuse plain-text ones. This keeps passwords out of request bodies and logs but does not replace HTTPS, which is still required
  (browsers only allow the encryption on `https://` or `localhost`). Deploy the client and server together.
  The key is created at each server start; if you run several API processes, set the same `PASSWORD_PRIVATE_KEY` (RSA 2048 PEM, `\n` for line breaks) on all.
- Login gives the same error for an unknown account and a wrong password, and verification endpoints don't reveal who has an account.
- No token is stored where page scripts can read it later (see "Staying signed in"). An XSS bug could still act as the user while the page is open, so keep the site free of untrusted HTML.
- Keep `DATABASE_URL` and `JWT_SECRET` on the server only. Do not put them in `client/.env`.
- All SQL uses `?` placeholders (values are never concatenated into queries).

## Notes for people coming from the PostgreSQL version
- IDs are still UUID strings (stored as `CHAR(36)`, generated by the API), so the JSON the React app gets is unchanged.
- Product search is a case-insensitive "contains" match on name, brand and description (every word must match),
  replacing PostgreSQL full-text search. For a very large catalog, add a `FULLTEXT` index in a new migration.
- Existing data: export from Postgres and import through the seed/admin API, or write a one-off script. Nothing is migrated automatically.

## Next steps
Forgot-password (reuses the same code system), cart and orders (copy the price onto each order line at purchase time; when orders exist, change account deletion to anonymise the user instead of removing the row), Razorpay payments with
server-side verification, an admin screen for products, and image uploads (Cloudinary or S3).
