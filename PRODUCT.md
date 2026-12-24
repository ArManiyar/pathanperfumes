# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

**Everyday wearers.** People buying a perfume for themselves to wear regularly. They want something that lasts, at a fair price.

**Attar and oud lovers.** People who already know traditional fragrance and judge it on strength, quality and authenticity.

These two groups buy most often today. Gift buyers are not a confirmed core audience, although the catalog has a `gift-set` category.

The **store owner** is the secondary user. They run the catalog, homepage, photos and orders from the admin panel (`/#admin`).

## Product Purpose

Pathan Perfumes is an online store in India (pathanperfumes.com) selling perfumes, attars and oud: its own line alongside other brands. The site lets a customer browse, choose a size, and order with cash on delivery or pay online (Razorpay).

## Positioning

What the owner confirms sets the store apart from large marketplaces and local attar shops:

- **Attar and oud expertise:** real knowledge of traditional fragrance.
- **Personal guidance:** customers can message on WhatsApp for help choosing a scent.
- **Better value:** comparable quality at a lower price.

The combination matters: knowledgeable, personal help across both modern perfume and traditional attar, at a fair price. Exclusive blends were not confirmed as a reason to buy, so do not lead with them.

## Operating Context

- Prices are in Indian rupees, formatted `en-IN`. Delivery addresses use a state and 6-digit pincode.
- Orders are cash on delivery or paid online through Razorpay, then confirmed by phone or WhatsApp.
- Placing an order requires an account, verified by a code sent to email or mobile.
- Homepage sections and hero banners are edited by the owner, so layouts must cope with any number of sections, perfumes and slides, names of any length, and missing photos.
- Social channels linked from the site: WhatsApp, Instagram (`pathan_perfumes`) and Facebook.

## Capabilities and Constraints

**Works today**
- Homepage sections, in the order the owner sets; perfumes with sizes, prices, stock and sold-out states.
- Product reviews: customers review perfumes from delivered orders in My Orders; the owner approves them under Admin › Reviews before they show (stars on the card, reviews in the perfume window). A "Ask us about this perfume on WhatsApp" link in the perfume window names the perfume and size.
- Shop search (name, brand, kind or note), type chips, in-stock toggle and price/name sort, all in the browser. The state lives in the hash (`#shop-<section>?q=oud&type=attar&sort=price&stock=1`), so a shared link opens the same results.
- Hero carousel with offers, optional live product price, and start/end dates. A default banner shows when there are no slides.
- Visitor counts for the owner (Admin › Visitors): visits, where they stop on the way to an order, sources and most-opened perfumes. The store's own count, with no cookie, no personal details and no outside tracker.
- Buy again: a delivered, cancelled or returned order in My orders can go back in the bag in one tap, at today's prices and stock.
- Back in stock emails: on a sold-out size, anyone can leave an email address and gets one email when it can be bought again. Nothing is set aside for them.
- Newsletter sign-up, saved to the database. The owner can search, remove and download the list in the admin panel. The site does not send newsletters itself.
- Cart, coupons, server-calculated totals; cash on delivery, or online payment through Razorpay when its keys are set. Express delivery and gift wrapping when the owner turns them on. Guests see their items, delivery and total before signing in.
- Sign up (by WhatsApp number when the server can send codes to phones, otherwise email), sign in, password reset and account deletion.
- Saved perfumes (hearts) appear as a "Saved" tab in the shop (`#shop-saved`) for everyone, guests included, and in the empty bag. Removing a bag line offers Undo for a few seconds.
- Each perfume has its own page at `/perfume/<slug>` (with `?size=<ml>`): photo, sizes with prices, delivery and return facts, notes from first spray to last trace, reviews and related perfumes. Search engines and link previews get its name, prices and photo from the server. Tapped in the shop, the same address opens the perfume in a window over the shelf instead, and Back returns to the same spot; a search result, a shared link or a reload opens the page. Old `#perfume-<slug>` links still work.
- Sharing a perfume: the Share button sends the perfume's page at the chosen size. WhatsApp, Facebook, X and others show a preview naming the perfume, size and price, with its photo or the store's card (`client/public/art/share.jpg`). Links in the older form, `/p/<slug>` on the API, lead to the same page. The home page has its own preview tags in `client/index.html`.
- "Find your scent": three questions (who it is for, which kind of smell, budget) that suggest up to four in-stock perfumes, matched on their listed notes (`client/src/lib/scent.js`), with a WhatsApp message carrying the answers. A defining note (oud for woody, rose for floral, vanilla for sweet, citrus for fresh) counts double, then the smell in the perfume's name, then men's or women's perfumes over unisex for "him" or "her". Budget choices are worked out from the shop's in-stock prices in thirds, rounded to ₹500 ("Under ₹2,000", "₹2,000–₹3,500", "₹3,500 and up", "Any budget"), so they move when prices change. Opened from the "Find your scent" card under the hero (paired with WhatsApp), the empty bag and the empty checkout; shown only when at least four perfumes are in stock, otherwise the card offers WhatsApp alone.
- Loyalty points, off until the owner switches them on: points for every ₹100 paid for perfumes, credited on delivery, each worth ₹1 off a later order up to a share of its price. Customers see them on the perfume page, in the bag, at checkout (one switch, all or nothing), on the order and under Account › Points. No expiry, no tiers, no cash value; don't imply otherwise.
- Admin panel for products, sections, hero slides, photos, orders, coupons and newsletter subscribers.
- Privacy policy, terms and shipping & returns pages (`#privacy`, `#terms`, `#returns`). The owner fills in the business details and return rules under Admin › Store design › Business & policies; the footer links appear once the name, address and email are saved. The source wording is in `docs/legal/`.

**Not built yet (do not imply otherwise)**
- The House section (`HOUSE` in `client/src/lib/content.js`, switched off): reserved for the owner's own perfume brand, planned for later. Leave it off until the owner gives the facts to write it from.
- Scent families set by hand: the finder reads smells from note words, so a perfume with blank or unusual notes only turns up as a "closest" suggestion.

**Constraints**
- React 18 + Vite client, Express API, MySQL 8. The client builds to static files for shared hosting.
- Free shipping threshold defaults to ₹999, with a ₹99 fee below it. The server can override both; the site reads them from `/api/settings` and only falls back to ₹999 and ₹99 (in `client/src/lib/storeSettings.js`) when the server cannot be reached.
- Product categories: men, women, unisex, attar, gift-set.

**Undecided**
- Which perfumes are the store's own and which are from other brands. The sample catalog does not settle it.

## Brand Commitments

- Name: **Pathan Perfumes**.
- Logo: the owner asked for a redesign that relates to Pathan Perfumes. The mark is a pen-written P standing on the three dots of the Urdu letter پ, set beside the name (`client/src/components/Logo.jsx`, `client/public/favicon.svg`). Printed packaging may still carry the old logo.
- The storefront follows the layout and look of a reference the owner supplied: `.impeccable/reference/user-reference.jpg`.
- Animation must never delay browsing or buying, and the site must stay fast on budget phones.

## Evidence on Hand

**Claims the owner confirmed as true**
- 100% authentic products.
- Easy returns within 14 days.
- 8-10 hours of wear.
- Responsibly sourced naturals.

No supporting documents are in the repository. Do not strengthen these claims, for example into certifications or lab-tested results.

**Assets**
- Product photos exist. They are not in the repository. Until one is uploaded, a perfume shows a rendered bottle marked "Illustration"; the admin panel puts each uploaded photo on the shop's one backdrop and stores it in the database.

**Missing: do not invent**
- Customer reviews and ratings.
- A brand story, founder history or founding date.
- Press, awards, customer counts and sales figures.

Product names, brands, prices and descriptions in the dummy data and `server/src/scripts/seed.js` are samples, not the confirmed catalog.

## Product Principles

1. **Guide the choice.** A customer cannot smell through a screen, so help them understand a scent and make it easy to ask a person.
2. **Respect both buyers.** Be clear enough for everyday wearers and precise enough for people who know attar and oud.
3. **Say only what is true.** No invented reviews, history, scarcity or figures.
4. **Show the cost plainly.** Price, size, shipping and payment method should be clear before commitment.
5. **The owner runs the store.** Whatever the admin panel can publish must look right without a developer.
