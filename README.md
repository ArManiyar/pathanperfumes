# pathanperfumes.com (MERN)

```
pathanperfumes-mern/
├── server/   Express + MongoDB (Mongoose): products, login, admin-only product editing
└── client/   React (Vite): storefront homepage UI (responsive, dummy art + products)
```

API
- GET  /api/hello                health check
- GET  /api/products             list (?q=, ?category=, ?page=, ?limit=)
- GET  /api/products/:slug       one product
- POST /api/auth/register        create customer account
- POST /api/auth/login           returns a JWT
- GET  /api/auth/me              current user (Bearer token)
- POST/PUT/DELETE /api/products  admin only

## 1. Run on your computer

You need Node 18+ and a MongoDB database. Easiest: a free MongoDB Atlas cluster
(cloud.mongodb.com), then copy its connection string.

Terminal 1 (server):
```bash
cd server
npm install
cp .env.example .env        # then edit .env: MONGODB_URI, JWT_SECRET, ADMIN_PASSWORD
npm run seed                # creates the admin user + 2 sample perfumes
npm run dev
```
Check http://localhost:5000/api/hello

Terminal 2 (client):
```bash
cd client
npm install
npm run dev
```
Open http://localhost:3000

Create a JWT secret with:
`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

## 2. Put the Hello page live on Hostinger shared hosting

```bash
cd client
npm run build
```
Upload everything inside `client/dist/` (index.html and the assets folder) into `public_html`
using hPanel File Manager. Turn on SSL and Force HTTPS.

Without a backend the page still shows "Hello from Pathan Perfumes".

## 3. Deploy the API (when ready)

Option A: Hostinger "Node.js Apps" (if your plan shows it in hPanel).
Option B: Render / Railway (free or low-cost tiers) with MongoDB Atlas.

Set these environment variables on the host (never upload your .env to GitHub):
- MONGODB_URI, JWT_SECRET
- CORS_ORIGIN=https://pathanperfumes.com,https://www.pathanperfumes.com
- Start command: `npm start` (root directory: `server`)

Then rebuild the client pointing at the live API and re-upload dist/:
```bash
cd client
VITE_API_URL=https://api.pathanperfumes.com npm run build
```
In Atlas, add your host's IP (or allow 0.0.0.0/0 while testing) under Network Access.

## Next steps
Cart, orders (store prices on each order item), Razorpay payments with server-side
verification, an admin screen for products, and image uploads (Cloudinary).

## Storefront UI (client/src)
- `components/Header.jsx`  announcement bar, nav, mobile drawer menu
- `components/Sections.jsx` Hero, TrustStrip, BestSellers/ProductCard, Story, Newsletter, Footer
- `components/Art.jsx`  dummy SVG bottles / flower / silk. Replace with real photos later
- `data/dummy.js`  dummy products, nav links, free-shipping threshold, WhatsApp number
- If the API returns products they replace the dummy ones; otherwise dummy data shows.
