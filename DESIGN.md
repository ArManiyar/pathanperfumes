---
name: Pathan Perfumes
description: A cream-and-copper house in daylight that turns to night at the shop, where perfumes stand on stone panels and spray their notes.
colors:
  cream: "#F5EDE3"
  paper: "#FFFFFF"
  ink: "#3A2418"
  soft: "#5E4A3E"
  copper: "#9A5428"
  copper-light: "#C98A5C"
  copper-deep: "#6E3A1C"
  line: "#E4D6C6"
  night: "#121110"
  on-night: "#1A1613"
  champagne: "#C9B08A"
  champagne-light: "#E5D6BC"
  ivory: "#F6F1E9"
  mute: "#B5ACA1"
  stone: "#E4DCD0"
  sand: "#D3C4B1"
  clay: "#CDB09A"
  shade: "#B9AEA0"
  ok: "#2E7A4B"
  bad: "#A3361F"
typography:
  display:
    fontFamily: "Cormorant Garamond, Georgia, serif"
    fontSize: "clamp(64px, 7vw, 92px)"
    fontWeight: 500
    lineHeight: 0.95
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "Cormorant Garamond, Georgia, serif"
    fontSize: "clamp(48px, 6.4vw, 96px)"
    fontWeight: 500
    lineHeight: 0.98
    letterSpacing: "-0.012em"
  lead-in:
    fontFamily: "Cormorant Garamond, Georgia, serif"
    fontSize: "26px"
    fontWeight: 500
    lineHeight: 1.15
  title:
    fontFamily: "Cormorant Garamond, Georgia, serif"
    fontSize: "30px"
    fontWeight: 500
    lineHeight: 1.1
  body:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.55
  detail:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.45
  button:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 600
  price:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 600
    fontFeature: "tnum"
rounded:
  panel: "6px"
  field: "12px"
  box: "22px"
  sheet: "26px"
  dialog: "30px"
  pill: "999px"
spacing:
  gutter: "5%"
  section: "100px"
  section-phone: "64px"
  grid-row: "40px"
  grid-column: "22px"
components:
  button-primary:
    backgroundColor: "{colors.copper}"
    textColor: "{colors.paper}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: "0 28px"
    height: "54px"
  button-primary-hover:
    backgroundColor: "{colors.copper-deep}"
    textColor: "{colors.paper}"
  button-buy-night:
    backgroundColor: "{colors.champagne-light}"
    textColor: "{colors.on-night}"
    rounded: "{rounded.pill}"
    padding: "0 30px"
    height: "56px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.copper}"
    rounded: "{rounded.pill}"
    padding: "0 22px"
    height: "48px"
  field:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    padding: "0 14px"
    height: "48px"
  shelf-panel:
    backgroundColor: "{colors.stone}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
  perfume-window:
    backgroundColor: "{colors.night}"
    textColor: "{colors.ivory}"
    rounded: "{rounded.dialog}"
  summary-box:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.box}"
    padding: "22px 24px 24px"
---

# Design System: Pathan Perfumes

## Overview
**Creative North Star: "From Daylight to the Back Room"**

The store opens in warm daylight: a cream page, copper type and a lit arch with the three things the shop sells on one plinth: a black-and-gold perfume, an attar flacon with its dauber and a piece of oud wood, each named in italic on the plinth's face. As the visitor scrolls into the collection, the page itself darkens to near-black and the accents turn from copper to champagne, so browsing feels like being shown into the back room where the good bottles are kept. Anything on the page ground that can be on screen while it is night (the trust strip above the shop, the Notes heading and its button below it, the search hint) carries its own night colours: ivory text, muted secondary text and gold accents, never cream boxes or copper type on night. Everything after that (the bag, sign-in, checkout) returns to daylight, because those are tasks, not browsing.

Perfumes are never shown on a white product grid. Each one stands on a muted stone, sand, clay or shade panel chosen by its kind, and opening one gives a dark window where the bottle sprays and its notes float out, top first. Help is a person: WhatsApp links sit wherever a customer hesitates. Nothing is invented to persuade, so the design earns trust through plain prices, honest stand-ins and real stock.

The site is built for phones first, many of them budget Android on slow data. Motion is one authored moment (the first-visit intro and the spray), never a delay: prices and Add buttons are always plain and always there.

**Key Characteristics:**
- Cream daylight at the top and around tasks; night (#121110) for the collection and the perfume window.
- Copper acts on light grounds; champagne gold acts on night grounds.
- Two-size headings: an italic serif lead-in over a large roman line.
- Perfumes on tinted stone panels, with drawn stand-in bottles labelled "Illustration" until a photo exists.
- Pills for every action; generous radius on boxes, tight radius on shelf panels.

## Colors
A warm, low-saturation palette of cream, cocoa ink and copper by day, with near-black, ivory and champagne by night, and four stone tints that hold the perfumes.

### Primary
- **Copper** (#9A5428): the action and accent colour on cream and white: main buttons, links, italic lead-ins, kickers. White text on it is about 6:1.
- **Deep Copper** (#6E3A1C): hover and pressed state for copper buttons and links.
- **Light Copper** (#C98A5C): the logo's dots and small warm highlights only.

### Secondary
- **Champagne** (#C9B08A): the accent on night surfaces: lead-ins, kickers, the current filter underline in the dark shop.
- **Light Champagne** (#E5D6BC): the face of the gold buying button (a champagne gradient, #F3DC9A to #C9A13B) and focus rings on dark ground.

### Neutral
- **Cream** (#F5EDE3): the page in daylight.
- **Paper** (#FFFFFF): boxes that hold a task (bag, sign-in card, checkout fields and summary) and every text field.
- **Cocoa Ink** (#3A2418): all body text and large headings by day.
- **Soft Cocoa** (#5E4A3E): secondary text, hints, labels by day.
- **Line** (#E4D6C6): hairlines and box borders by day.
- **Night** (#121110) and **On Night** (#1A1613): the dark shop and the text on gold buttons.
- **Ivory** (#F6F1E9) and **Mute** (#B5ACA1): primary and secondary text on night.
- **Stone** (#E4DCD0), **Sand** (#D3C4B1), **Clay** (#CDB09A), **Shade** (#B9AEA0): the panels perfumes stand on. Clay for attars, Shade for clear glass, Sand for gift sets, Stone for the rest.
- **Ok** (#2E7A4B) and **Bad** (#A3361F): success and error text, and the red delete-account button.

### Named Rules
**The One Colour per Ground Rule.** Copper is the action colour on cream and white; champagne gold is the action colour on night. A light surface never carries a gold button and a night surface never carries a copper one, and there is no third accent for sales, badges or categories.

**The True Photo Rule.** An uploaded product photo keeps its real colour; never tint or filter it.

**The One Backdrop Rule.** Every product photo stands on the same backdrop: Stone (#E4DCD0) with a soft light behind and a soft shadow on the floor, 4:5, the product filling the same box and standing on the same line. The admin panel does this on upload, and the picture's edge is exactly Stone, so it fills a Stone panel of any shape without a seam. A photo's panel is always Stone; Sand, Clay and Shade are for drawn bottles. A photo that keeps its own background is multiplied onto Stone so a white background disappears.

## Typography
**Display Font:** Cormorant Garamond (500 and 600, roman and italic, self-hosted), with Georgia as fallback. A high-contrast book serif for names, headings and prices' neighbours, never for prices themselves.
**Body Font:** Hanken Grotesk (400 to 700, self-hosted), with system-ui as fallback. A calm grotesk for everything a customer reads to act.

### Hierarchy
- **Display** (500, clamp(64px, 7vw, 92px), line-height .95, -0.01em): the hero's large line only.
- **Headline** (500, clamp(48px, 6.4vw, 96px), line-height .98, -0.012em): the large line of section and page headings ("All perfumes", "Checkout").
- **Lead-in** (italic 500, 26px; 40 to 46px in the hero): the small line that starts a two-size heading, in copper by day and champagne by night.
- **Title** (500, 30px; 23px on phones): perfume names on shelf cards, wrapping up to three lines; 52px in the perfume window.
- **Body** (400, 16px, line-height 1.55): paragraphs, kept to a comfortable measure.
- **Detail** (400, 14px; 12.5px on shelf cards on phones): brand, sizes, notes and hints.
- **Button** (600, 17px; 15 to 16px inside compact controls).
- **Price** (600, 17px, tabular figures): always the sans.

### Named Rules
**The One Thought Rule.** A two-size heading reads as one sentence: the italic lead-in begins it and the large line finishes it ("Fragrance that / stays with you", "The difference between / perfume, attar and oud"). If the small line would read as a category label on its own, rewrite it.

**The Plain Price Rule.** Prices are Hanken Grotesk 600 with tabular figures, with the size beside them or in the size pills above. They never animate, fade or move.

## Layout
Content sits in a 1360px column with 5% side gutters (4 to 4.5% on phones). Home sections breathe at 100px top and bottom (64px on phones); the shop grid is `repeat(auto-fill, minmax(270px, 1fr))` with 40px rows and 22px columns and every perfume card the same size, in the owner's order. Phones get exactly two columns (26px rows, 12px columns).

Breakpoints are 860px (header and hero rearrange) and 700px (phone layout: two-column shelf, bottom sheets, a tab bar under the thumb). Checkout is a wrapping flex row: the form takes the room, and the summary (340 to 440px) sits beside it, sticky on desktop and below it on phones.

### Named Rules
**The Any Number Rule.** The owner can add any number of sections, perfumes and slides with names of any length. Names wrap (up to three lines on cards) and blocks grow; nothing has a fixed height that cuts off a name or a price. Shelf cards are a picture row above a words row, so longer words take room from the picture, never from the words.

## Elevation & Depth
Depth is mostly tonal (cream against white boxes, night against stone panels) with a few soft, long, low-opacity shadows that lift whole surfaces. Small controls are flat.

### Shadow Vocabulary
- **Lifted box** (`0 30px 80px rgba(60, 30, 10, .12)`): the sign-in card and other daylight boxes.
- **Hero frame** (`0 40px 100px rgba(120, 72, 36, .25)`): the arch scene and large daylight pictures. Every slide's picture shares one height, `clamp(440px, 100svh − 250px, 640px)` (on phones `clamp(260px, 100svh − 523px, 380px)`, sized so the controls sit above the tab bar, and each slide's picture grows to fill its slide), so the slide controls stay on the first screen and an owner's slide never leaves an empty band; the arch scene crops from the top, never losing the plinth's names.
- **Dialog on night** (`0 0 0 1px rgba(243, 220, 154, .3), 0 60px 160px rgba(0, 0, 0, .7)`): the perfume window, with a thin champagne edge.
- **Gold button** (`0 10px 30px rgba(201, 161, 59, .28)`): the buying button on night.
- **Copper button on light** (`0 10px 24px -10px rgba(110, 58, 28, .55)`): main buttons in the bag, sign-in and checkout.
- **Toast** (`0 18px 50px rgba(0, 0, 0, .4)`): the short message at the foot of the screen; on phones it drops in under the header instead (over the search bar), so it never covers a price, an Add button or the tab bar. At checkout it stays at the foot.

### Named Rules
**The Never Wait Rule.** Nothing a customer needs to buy is held back by motion. The intro plays once per browser and only when arriving on the plain home page; every other arrival gets the finished logo for as long as the page takes to paint. The intro itself (six pictures dealt onto a pile, the room opening out, the logo writing itself) takes about 3 seconds and is cut off at 5 whatever happens; a tap anywhere skips it, and a 48px "Skip intro" pill sits where the thumb rests (bottom centre on phones, bottom right on wide screens). Price and Add to bag never fade in, and the carousel's first turn waits until the intro is over.

**The Shopper Turns It Rule.** Perfumes never move by themselves. When the shelf is first scrolled into view its cards come in from the left and right edges, one by one (full motion only; under 2 seconds for a screenful, price and button riding with their card, never fading). Only the hero carousel turns on its own (every 6.5 seconds), and it stops while pointed at, focused, behind an open window or with reduced motion.

## Shapes
Every action is a full pill (999px), including size pills, filter chips and the quantity stepper. Shelf panels are nearly square-cornered (6px) so the bottles read as objects on a plinth. Boxes that hold a task are softly rounded (22px; 18px on phones), the bag and phone sheets 26px, the perfume window 30px. Text fields are 12px with a 1px warm border (#D9C8B6).

## Components

### Buttons
Rounded, confident and always labelled in words.
- **Primary (copper):** copper fill, white 600 text, 54px tall, 28px side padding. Hover to deep copper; press scales to .98. Used on cream and white.
- **Buy on night (gold):** champagne gradient (#F3DC9A to #C9A13B), On Night text at 700, 56px tall, gold glow. Used in the perfume window. On the bag, sign-in and checkout it becomes copper automatically.
- **Ghost:** transparent with a copper hairline and copper text; the second choice beside a primary.
- **Danger:** Bad red fill, white text, for deleting an account only.
- **Link button:** copper 600 text with an underline at 35% opacity, 44px tap height.
- **Disabled:** 45% opacity, no shadow, not-allowed cursor.

### Shop bar
A sticky bar under the header, cream by day and night over the shop: the collection tabs, then one row with the search field, an outlined "Filters" pill ("Filters · 2" and filled once any are on) and the count. The pill opens a second row with the type pills, "In stock" and the sort menu, on every screen size. The row stays open while choices are made, so they can be combined, and folds away once the visitor scrolls on to the perfumes or presses Escape (focus returns to the pill).

### Shelf card
A perfume on its stone panel. The picture row holds the bottle (photo or drawn stand-in), a heart to save it, a stock tag ("Sold out", "Only 3 left") with the "Illustration" label on drawings stacked under it in the top-left corner, and the action button in the bottom-right corner: "+ Add" for one size, "Choose size" for several, or a − n + stepper once in the bag. The words row holds the kind in copper (champagne at night), the name, brand and sizes, one note from each stage ("Saffron · Oud · Amber") and the price. On phones the button leaves the picture: every card ends in one row with the price on the left ("from" on a small line above it) and the button on the right, outlined in champagne on the night shop, so prices line up across each row and nothing covers the bottle. Also on phones, the five promises leave the strip above the shop and sit in the shelf as a full-width band after the first rows (free delivery across the top, the rest in two columns), so bottles come first.

### Perfume window (signature)
A dark window (a bottom sheet on phones) split into a stage and details. On the stage the drawn bottle's cap presses, mist leaves the nozzle and the notes float out as small dark chips, top first, anchored to the stage's right edge so they never cross the bottle; "Spray again" replays it. An attar is never sprayed: its stopper lifts out and moves aside, one golden drop falls from the dauber and gleams where it lands as the notes rise, and the stopper settles back (about 1.4 s to the landing); its button reads "Show again". Details list the kind and brand, name, description, stock, size pills and quantity (on phones these come before the notes, so the size is chosen in view), "What it smells of" as a 24px Cormorant heading with a one-line explanation of top, heart and base under it, and a sticky buy bar with the chosen size above the price (Hanken Grotesk 600) and the gold button. Share and Close sit together at the top; Close takes focus first. A WhatsApp link to ask about the perfume closes the window.

### Fields
White, 48px tall, 12px radius, warm hairline; copper focus ring (2px, 1px offset) and copper border on focus; Bad border when invalid, with the message beneath in Bad text. Labels sit above in 600 weight; hints below in Soft Cocoa.

### Navigation
A cream header with the mark and wordmark, section links (Shop, Notes, The House, Contact) whose copper underline marks the section on screen, and Sign in and Bag on the right. Signed in, Sign in becomes the visitor's initial and first name with a chevron, opening a small cream menu (night over the shop): their full name and email, then Your account, Your orders and Saved perfumes (and Admin panel for admins), and Sign out set apart under a line at the end. Escape or a click away closes it. Sign out is also a pill in the account page's heading (beside the greeting, on every tab; the way in on phones through the Account tab) and a link in the footer; wherever it is pressed, the visitor leaves the account pages for home and a message says they are signed out. It turns night with the shop. On phones a tab bar (Home, Shop, Bag, Account) sits under the thumb and hides at checkout.

The footer is where Contact lands, so it carries the shop's details in a "Reach us" column: WhatsApp and Call with the number written out, then the email, reply hours and address from Admin › Business & policies, each shown only once it is set, every line with a copper icon. Instagram and Facebook sit apart under "Follow us".

### Bag and checkout summary
White boxes listing each perfume with a small thumbnail on the same panel colour as its shelf card (`panelOf`) and quantity badge, then subtotal, delivery, gift wrap and a bold total with tabular figures. Guests see the same summary beside the sign-in card, with the total repeated at its top. In the bag, a line's thumbnail and name open that perfume at the size in the bag, in the bag's place. The header's Bag shows no badge while the bag is empty. Checkout fields check themselves in words under the field (on leaving a field once something is typed, and all at once on "Place order", where the first wrong field takes focus), never with the browser's pop-ups.

### Scent finder
A daylight sheet like the bag (centred on desktop, rising from the bottom on phones), one question per screen: a large display question, then full-width answer boxes (label, one-line plain hint, arrow) with "Back" and "1 of 3" in the head. Results reuse the bag's rows (thumbnail, name, kind, the matching notes in deep copper, price, an outlined Add or Choose size). Budget answers are bands drawn from the live prices. A row that misses an answer says which ("Over your budget", "Below your budget") in soft italic; no scores, no personality labels. It ends on a cream box with the WhatsApp button.

### Help card
The one place on the home page that offers help choosing: a white card under the hero, "Not sure what suits you?" over "Find your scent", one sentence, then the copper "Answer 3 questions" button beside an outlined "Ask us on WhatsApp" (stacked full width on phones). When the finder can't run it falls back to "Just ask us" with WhatsApp alone. The shelf has its own, different offer only once it is narrowed (a collection tab, a search or a filter): a night tile at the end of the results, "Not what you were after?" over "Ask us", in night colours (dark panel, fine gold border, gold italic, muted text), never a copper block on night. A search that finds nothing for a known note ("jasmine") names its family and offers that family's notes the shelf does carry as pills with counts, then the finder.

The hero's small outlined pill beside "See all perfumes" names the first in-stock perfume of the owner's first section with a reason above it ("Our pick · Unisex perfume") and its price.

### Notes cards
The three Perfume, Attar and Oud cards each end in a deep-copper link to that shelf ("See attars" with a count chip and an arrow; Perfume searches "perfume", Oud searches "oud", Attar sets the Attar type). The whole card is the link; it lifts slightly on hover and takes the focus ring. A card with nothing on the shelf has no link. The outlined button below reads "Find yours in 3 questions" and opens the scent finder (a plain "Find yours" link to the shop when the finder can't run).

### Stand-in bottle and Illustration label
Until a photo is uploaded, a perfume is drawn: glass, metal and liquid follow its kind, and proportions vary a little by perfume. Perfumes are spray bottles with a cap and nozzle; attars are a cut-glass flacon of golden oil with a gold collar and a glass stopper whose dauber reaches into the oil, in the same family as the flacon in the hero, everywhere an attar appears (shelf, bag, checkout, finder, perfume window). It always carries a visible "Illustration" label (12px, #4A3426 on panels; light at 70% on the dark stage).

## Do's and Don'ts

### Do:
- **Do** use copper (#9A5428) for actions on cream and white, and champagne gold for actions on night (#121110).
- **Do** write two-size headings as one sentence: italic lead-in, then the large roman line.
- **Do** set every price in Hanken Grotesk 600 with tabular figures.
- **Do** let names wrap (up to three lines on shelf cards) instead of truncating them.
- **Do** put a WhatsApp link wherever a customer might hesitate (perfume window, empty descriptions, checkout errors).
- **Do** keep every tap target at least 44px and text at 4.5:1 or better against its real background.
- **Do** honour reduced motion and the owner's motion setting (full, gentle, off).

### Don't:
- **Don't** put a gold button on a light surface or a copper button on night, and don't add a third accent colour.
- **Don't** fade, delay or move a price or an Add to bag button for an animation.
- **Don't** play the intro on a return visit or on any link into the site.
- **Don't** tint or filter an uploaded product photo, or present a drawn bottle as a photo.
- **Don't** set the small line of a heading in capitals or as a standalone label.
- **Don't** invent reviews, scarcity, counts or claims; "Only N left" comes from real stock.
- **Don't** let a message, pop-up or sticky bar cover a price, a total or an Add button.
- **Don't** bring the storefront's night shop, stone panels or display type into the admin panel.
