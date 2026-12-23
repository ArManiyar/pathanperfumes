---
version: 1
slug: "client-src-app-jsx"
primary_target: "client/src/App.jsx"
related_targets: ["client/src/admin/AdminPanel.jsx"]
---

# Storefront redesign v3 (from the owner's prototype)

Scope: everything customers see (home, product view, bag, checkout, order placed, sign in, sign up, verify, password reset, account, maintenance) plus a reskin of the admin panel that keeps every admin feature. Built from the owner's approved prototype (claude.ai artifact "Pathan Perfumes · website prototype"). New end-to-end features: express delivery, gift wrapping with note, UPI / card choice inside Razorpay, announcement bar, sale countdown slide, saved-for-later hearts (server-backed when signed in).
Mode: Persuade (store), Operate (admin, checkout).
Audience: everyday wearers and attar/oud lovers, mostly on phones, many budget Android.
Job: find a scent and order it.
Constraints from the owner: animation never delays browsing or buying (intro is skippable, honours reduced motion and the motion setting); prices and Add to bag always plain; all current behaviour kept (sections, hero slides, sizes, coupons, Razorpay, OTP flows, delete account, order tracking, offer popup, trust/notes/house/newsletter switches, maintenance).
Proof on hand: 100% authentic, 14-day returns, 8-10 hours wear, responsibly sourced naturals, free delivery over the server's threshold. No reviews, no history.

## Direction contract

- THESIS: A cream-and-copper house that turns to night at the shop. The page opens in warm daylight with a lit arch and one black-and-gold bottle, then the ground darkens to near-black as the collection arrives, so browsing feels like stepping into the back room. Refuses the generic white product grid: perfumes sit on stone-coloured panels and every bottle can spray to show its notes.
- OWN-WORLD: Cream #F5EDE3 ground, ink #3A2418, copper #9A5428 actions; night #121110 with matte champagne #C9B08A at the shop; stone, sand and clay panels per kind; Cormorant Garamond display in an italic small line plus a large roman line; Hanken Grotesk body; pill buttons; drawn black-and-gold bottles carrying the P mark.
- STORY: Sees perfume, attar and oud at fair prices with a person to ask on WhatsApp; opens a bottle, watches it spray and reads top, heart and base; adds a size to the bag and checks out with cash on delivery or online.
- FIRST VIEWPORT: Header (mark, name, Shop/Notes/The House/Contact, Sign in, Bag). Left: italic "Fragrance that" over large "stays with you", one line of copy, copper "See all perfumes" pill. Right: rounded arch scene: the perfume settling on a plinth beside an attar flacon and a piece of oud, the three named on the plinth's face. Carousel controls below; white "Just ask us" card rising under the fold edge.
- FORM: seed: none (pinned) "add this UI design to my website and support all ui/ux operation supproted whatever we have now" with the prototype artifact as the approved composition. Signature interaction: the spray, where the bottle's cap presses, mist and droplets leave the nozzle and the notes float in.
- FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
