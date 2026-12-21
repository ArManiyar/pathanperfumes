---
name: Pathan Perfumes
description: A lit copper room you shop inside, with white and copper cards overlapping down the page.
colors:
  copper: "#7c4b35"
  cocoa: "#3b241a"
  glow: "#f3d9c6"
  paper: "#ffffff"
  silk-shade: "#f1e9e4"
  sand: "#dccabf"
  ink: "#24150e"
  muted: "#6d574b"
  gold: "#8a5a41"
  line: "rgba(59, 36, 26, .16)"
  error: "#8a2222"
typography:
  display:
    fontFamily: "Libre Caslon Display, Libre Caslon Text, Georgia, serif"
    fontSize: "clamp(50px, 5.5vw, 84px)"
    fontWeight: 400
    lineHeight: 1.02
    letterSpacing: "-.012em"
  headline:
    fontFamily: "Libre Caslon Display, Libre Caslon Text, Georgia, serif"
    fontSize: "clamp(42px, 4.6vw, 70px)"
    fontWeight: 400
    lineHeight: 1.02
    letterSpacing: "-.012em"
  heading-lead-in:
    fontFamily: "Libre Caslon Display, Libre Caslon Text, Georgia, serif"
    fontSize: ".42em"
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "0"
  title:
    fontFamily: "Libre Caslon Display, Libre Caslon Text, Georgia, serif"
    fontSize: "28px"
    fontWeight: 400
    lineHeight: 1.1
  body:
    fontFamily: "Hanken Grotesk, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.55
  detail:
    fontFamily: "Hanken Grotesk, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "15px"
    fontWeight: 400
  button:
    fontFamily: "Hanken Grotesk, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "15px"
    fontWeight: 500
    lineHeight: 1.2
  price:
    fontFamily: "Hanken Grotesk, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "20px"
    fontWeight: 600
    fontFeature: "tnum"
rounded:
  card: "32px"
  card-phone: "26px"
  picture-phone: "20px"
  field: "16px"
  pill: "99px"
spacing:
  gutter: "clamp(20px, 4.4vw, 64px)"
  card-padding: "clamp(26px, 2.6vw, 40px)"
  shelf: "clamp(40px, 5vw, 72px)"
  grid-row: "clamp(36px, 4vw, 60px)"
  grid-column: "clamp(16px, 2vw, 28px)"
components:
  button-primary:
    backgroundColor: "{colors.copper}"
    textColor: "{colors.paper}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: "0 24px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.cocoa}"
  button-light:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.cocoa}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: "0 24px"
    height: "48px"
  button-light-hover:
    backgroundColor: "{colors.glow}"
  button-outline:
    textColor: "{colors.cocoa}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: "0 24px"
    height: "48px"
  button-outline-hover:
    backgroundColor: "{colors.copper}"
    textColor: "{colors.paper}"
  button-glass:
    textColor: "{colors.paper}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: "0 24px"
    height: "48px"
  button-glass-hover:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.cocoa}"
  size-chip:
    typography: "{typography.detail}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "44px"
  size-chip-selected:
    backgroundColor: "{colors.silk-shade}"
  card:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "{spacing.card-padding}"
  text-field:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    padding: "0 16px"
    height: "48px"
  newsletter-field:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0 22px"
    height: "52px"
---

# Design System: Pathan Perfumes

## Overview

**Creative North Star: "The Lit Copper Room"**

The shop is a warm copper room with a glowing arch, and the customer shops inside it. White and copper cards with large rounded corners overlap all the way down the page. The first screen is never just a pretty picture: it already holds a perfume with its price and an Add to bag button.

The look follows the reference the owner supplied (`.impeccable/reference/user-reference.jpg`): copper-brown walls, warm white light, white silk, a sharp high-contrast serif set in two sizes, and overlapping cards. Everything here is taken from the finished site. If this file and the site disagree, check the site first.

The room should feel warm and well made, but not out of reach. Prices and buying buttons stay plain, in the everyday typeface. Movement shows that cards are layers and that one perfume has replaced another. It never makes a customer wait to buy.

This covers the storefront, bag, checkout, account dialog and maintenance page. The admin panel shares only the colours and typefaces. It keeps its own compact layout with square corners.

**Key Characteristics:**
- One colour family: copper and cocoa, with white, silk and warm light.
- Two-size serif headings that read as one thought.
- Large rounded cards that overlap and cross from one band of the page into the next.
- A split picture whose halves slide in opposite directions.
- Plain prices and pill-shaped buttons, always within reach.

## Colors

Copper, cocoa and warm white. Any other colour on the page comes from a product photo or a short message.

The names below are for people. In the code the colours are CSS variables in `client/src/styles.css`, shown in brackets. Some keep old names such as `--wine-900` because the bag, account dialog and admin panel use them, so do not rename them.

### Primary
- **Copper** (#7c4b35, `--copper`): the main action. Add to bag, Subscribe, Checkout, the chosen tab, text links, promise icons and the keyboard focus ring. White text on it has 7.2:1 contrast.
- **Cocoa** (#3b241a, `--wine-900`): dark text on white cards and light buttons, the hover colour for copper buttons, and the admin sidebar.

### Secondary
- **Warm Glow** (#f3d9c6, `--glow`): the light in the room. The offer badge, and the hover colour for white buttons.

### Neutral
- **Paper** (#ffffff, `--paper`): the page, the white cards and the header once the customer scrolls.
- **Silk Shade** (#f1e9e4, `--cream`): quiet fill behind light pictures, the chosen size and the bag's totals.
- **Sand** (#dccabf, `--sand`): the scrollbar, and quiet text and step lines in the admin panel.
- **Ink** (#24150e, `--ink`): normal text.
- **Muted Brown** (#6d574b, `--muted`): brand names, bottle size beside a price, help text. Contrast is 6.7:1 on white and 5.6:1 on Silk Shade, so do not go lighter.
- **Old Gold** (#8a5a41, `--gold`): small markers in the admin panel only.
- **Hairline** (rgba(59, 36, 26, .16), `--line`): thin dividers and the outline of size and collection pills.

### Messages
- **Error** (#8a2222, `--error`): error text and the delete-account button. In the bag, errors sit on pale pink (#f6e0de, text #6b1a1a) and an accepted coupon on pale green (#dcebd9, text #234a29).

### Named Rules
**The One Metal Rule.** Copper is the only accent on the storefront. Do not add a second one for sales, badges or categories.

**The True Photo Rule.** An uploaded product photo keeps its real colour. Never tint, filter or recolour it to match the room.

**The Travelling Shade Rule.** White text over the lit arch carries its own soft brown shade, attached to the words and moving with them. Do not darken the whole room to make text readable, because the bright rim of the arch is the point of the picture.

## Typography

**Display Font:** Libre Caslon Display (then Libre Caslon Text, Georgia)
**Body Font:** Hanken Grotesk (then the device's own sans-serif)

The serif is sharp and high-contrast, and is used for headings, perfume names and the logo. The sans is quiet and easy to read, and does all the practical work. Both load from the site's own `client/public/fonts` folder. The serif comes in one weight (400), so headings get their strength from size, not bold.

### Hierarchy
- **Display** (400, clamp(50px, 5.5vw, 84px), 1.02): the first-screen heading. Phones use clamp(46px, 13.4vw, 64px). Shelf names are nearly as large, at clamp(46px, 5.6vw, 84px).
- **Headline** (400, clamp(42px, 4.6vw, 70px), 1.02): Notes and newsletter headings; the House heading starts at 44px. Headings in smaller cards run from 36px to 54px.
- **Heading lead-in** (400, 0.42 of its heading, 1.2): the small first line of a two-size heading, in the same serif and colour.
- **Title** (400, 28px, 1.1): perfume names on the shelf, 23px on phones. Larger when a shelf has only one or two perfumes.
- **Body** (400, 17px, 1.55): normal text, 16px on phones. The first-screen line is 19px (17px on phones). Keep lines short: the shipped text is held to between 30 and 52 characters.
- **Detail** (400, 15px): brand names, fragrance notes, promises and menus. 14px is used for small help text, and 12px only for the Illustration tag and bag count.
- **Button** (500, 15px, 1.2): all buttons, written in sentence case.
- **Price** (600, 20px): shelf prices; 25px in the showcase. Digits are equal width so amounts line up.

### Named Rules
**The One Thought Rule.** A two-size heading is one heading: the small line starts the thought and the large line finishes it, as in "Fragrance that / stays with you" or a brand followed by its perfume. Read both lines aloud together. If the small line sounds like a category label, rewrite it. Never set it in capitals, in the sans, or in another colour.

**The Plain Price Rule.** Prices are always in Hanken Grotesk at weight 600, never in the serif, with the bottle size beside them or in the size pills above.

## Layout

Content sits in a centred column up to 1400px wide, with side margins of clamp(20px, 4.4vw, 64px). Large sections use twelve columns so cards can share columns and overlap.

- **First screen:** heading inside the arch at upper left, copper product card right of centre, split picture behind and below it, white "Just ask us" card at lower left. The card and picture hang over the room's lower edge.
- **Shelves:** columns at least 268px wide, as many as fit. Phones show two columns, or one on screens 350px and narrower. Price and button line up along the bottom of each row.
- **Shelves with one or two perfumes:** a larger picture with the details on a white card overlapping it, so a short collection looks intended rather than empty. Two perfumes sit side by side, and stack on phones.
- **Notes and House:** two overlapping pieces each. The copper silk card hangs out of the white silk band, and the House card overlaps its picture.
- **Space between sections** is large and uneven, from 40px up to 250px. It makes room for the overlaps.

The layout changes at 1080px (tighter first screen, icon-only account and bag), 860px (menu button replaces the links) and 760px (phone). On phones the cards keep overlapping, stepping left and right instead of sitting side by side.

### Named Rules
**The Crossing Cards Rule.** In the room, Notes and House sections, cards must overlap a neighbour and cross the edge of a band or picture. If every card sits neatly in its own box, the design has been lost. Overlaps may cover walls, silk and empty parts of a picture, but never words, prices or buttons.

**The Any Number Rule.** The owner can add any number of sections, perfumes and slides, with names of any length. Let names wrap and cards grow, and never set a fixed height that cuts off a name or a price.

## Elevation & Depth

Depth comes from three things: cards overlapping, soft brown shadows, and the light painted into the room. Shadows are wide and soft, and belong to cards that really sit on top of something. Shelf pictures, buttons, pills and fields have none.

### Shadow Vocabulary
- **Card** (`0 2px 6px rgba(59, 36, 26, .05), 0 28px 60px -20px rgba(59, 36, 26, .28)`, `--shadow`): white cards, the split picture and the account dialog.
- **Copper card, showcase** (`0 34px 70px -22px rgba(31, 19, 13, .62)`): the product card on the first screen.
- **Copper card, silk** (`0 34px 70px -22px rgba(31, 19, 13, .5)`): the notes card.
- **Pressed** (`inset 0 2px 8px rgba(31, 19, 13, .3)`): a button while it is held down.

Behind the menu, bag and account dialog, the page is covered with see-through dark brown (rgba(31, 19, 13, .55) to .6).

### Movement
- **Split picture:** the halves slide in opposite directions for 0.72 seconds with `cubic-bezier(.32, .72, 0, 1)` (`--slide`). With reduced motion switched on, the new picture fades in over the old one in 0.3 seconds and nothing slides. The old picture stays solid underneath, so there is no blank moment.
- **Arrival:** on first load the room's light comes up over 1.3 seconds while the showcase rises 44px into place. These are never faded in, so they can be read and used straight away.
- **Drift:** on wide screens, the overlapping Notes and House pieces drift slightly apart as the page scrolls. This is left out on phones, with reduced motion, and in browsers that do not support it.
- **Owner control:** the admin "Store design" tab sets `<html data-motion="full|gentle|off" data-hover="on|off">`. Gentle keeps fades and light but nothing travels; Off stills the store, leaving only colour changes. A visitor's reduce-motion setting always lowers Full to Gentle. The admin panel never carries these attributes.
- **Reveal:** pieces marked `data-reveal` (shelf headings, product pictures, Notes and House cards, newsletter heading) rise 40px (pictures 28px, 90ms stagger up to four) and fade in once as they scroll into view. The House picture opens from its centre with a clip-path. Anything on screen at load is shown at once. Prices and Add to bag are never marked.
- **Hover (mouse only):** a product picture lifts 8px and leans up to 7 degrees toward the pointer; the card around it stays still. Copper and white buttons catch one sweep of light. Collection pills fill with copper from below.
- **Offer popup:** a copper card rises 32px over a fading scrim (0.6s `--ease`); its photo halves close in from opposite directions (0.64s `--slide`, 0.12s delay), echoing the split picture. It leaves in 0.2s. On phones it is a bottom sheet. Reduced motion and Gentle: one fade, no travel.
- **Everything else:** colour changes take 0.2 to 0.3 seconds. Panels slide in about a third of a second with `cubic-bezier(.16, 1, .3, 1)` (`--ease`).

- **Opening intro:** on near black, پٹھان is written right to left, then the P is drawn by a pen, its dots land and the name opens (4.4 seconds, CSS in `client/index.html`). It can always be skipped. Reduced motion shows the finished logo for a moment.

### Named Rules
**The Never Wait Rule.** Price and Add to bag never fade, and never move out of reach, for an animation. When the perfume changes, its name and text may soften briefly, but the price and button appear at full strength at once.

**The Shopper Turns It Rule.** Perfumes never change by themselves; they wait for the customer. Only the owner's offer slides turn automatically, every 7 seconds. They wait while someone is pointing at or using them, have a Pause button, and stay still with reduced motion.

## Shapes

Large, soft corners on anything you look at, and full pills on anything you press.

- **Cards and pictures:** 32px corners (`--r-lg`), 26px on phones. Shelf pictures use 20px on phones.
- **Buttons, sizes, collection links, badges:** full pills (99px). Arrow, social and quantity buttons are circles.
- **Fields and small boxes in the bag and account dialog:** 16px. The newsletter field is a pill, to match the button beside it.
- **Side panels:** rounded only on the edge facing the page. On phones the bag fills the screen with square corners.
- **Pictures:** product pictures are 4:5 upright.
- **Icons:** thin outline drawings with a 1.3 stroke and rounded ends, from `client/src/components/Icons.jsx`.
- **Logo:** a P written with a reed pen, standing on the three dots of the Urdu letter پ, beside the name in Cormorant Garamond SemiBold (kept as outlines; it is not a third typeface for the page). White with warm glow dots on copper; light to deep copper on white; light copper on near black (#151210) in the opening intro, the app icon and emails.

## Components

### Buttons
Rounded, calm and plainly worded.
- **Shape:** full pill, at least 48px high (44px on shelves, 52px in the bag and newsletter), with 24px of space at each side.
- **Copper:** the main action on white. Turns cocoa on hover.
- **White:** the main action on a copper card. Turns warm glow on hover.
- **Outline:** a quieter action on white, with a half-strength copper edge. Fills with copper on hover.
- **Glass:** a quieter action over the room, with a white edge and white text. Fills white on hover. It has no blur.
- **States:** pressing adds the inner shadow. Keyboard focus is a 2px copper ring, 3px away (white on copper surfaces). Disabled buttons are half strength. Add to bag changes its own words to "Added to bag" for 1.6 seconds, or "Sold out".

### Size and collection pills
At least 44px high with a hairline edge. The chosen size has a silk-shade fill and copper edge; on the copper card, a see-through white fill and white edge. Sold-out sizes are crossed out. Size pills appear only when there is more than one size.

### Cards
- **White card:** white, 32px corners, the card shadow, and clamp(26px, 2.6vw, 40px) of space inside.
- **Copper card:** a diagonal fade from lighter to deeper copper (`linear-gradient(160deg, #98654d, #7c4b35 46%, #4c2c1f)`) with white text.
- **Silk card:** the copper silk picture with a brown shade on the text side.

### Shelf product
A 4:5 picture, then name, brand, notes, sizes, and a last row with price and Add to bag. It has no box or shadow. The picture grows by 3.5% on hover. Light and copper backgrounds alternate in a checker pattern across stand-in pictures. Price and button are always visible, never only on hover. On phones the button fills the width under the price.

### Fields
White, with a copper edge (rgba(124, 75, 53, .45)), at least 48px high, 16px text. Labels sit above the field; the newsletter and coupon boxes are the exceptions. Errors are written out in words next to the field or form.

### Navigation
The header stays at the top. It is clear with white text over the room, and turns almost solid white with cocoa text after 24px of scrolling. Links get a thin line drawn under them on hover. Below 860px a menu button opens a panel from the left with 36px serif links. The bag button shows a count.

### Split picture (signature)
One rounded picture cut down the middle. A stand-in bottle is shown as one bottle, half in white light and half in copper light. An uploaded photo shows the whole bottle on the left and a close-up of the same photo on the right, both in true colour. Changing perfume slides the halves in opposite directions: the old bottle parts and the next one closes. Customers can use the arrows, the dots or a swipe. The next picture gets up to a quarter of a second to load, then the change goes ahead.

### Stand-in bottle and Illustration tag
Until the owner uploads a photo, a perfume shows one of four rendered bottles carrying the shop's P mark, each in light and copper. Each bottle picture carries a small white "Illustration" tag, so nobody mistakes it for the real product. The tag disappears when a real photo is uploaded. Small bag thumbnails do not carry it.

### Rendered pictures
The rooms, silks and bottles in `client/public/art` are original 3D renders made for this shop, saved as small WebP files (each under 25 KB). Each has a `.json` file beside it recording where it came from. Phones get their own upright version of the room.

## Do's and Don'ts

### Do:
- **Do** keep a perfume with its price and an Add to bag button on the first screen whenever the shop has stock to show.
- **Do** write two-size headings as one thought, with the small line at 0.42 of the large one.
- **Do** let cards overlap and cross bands, on phones as well as on wide screens.
- **Do** give white text over the lit arch its own travelling shade.
- **Do** put the "Illustration" tag on every stand-in bottle in the showcase and on shelves.
- **Do** keep things people tap at least 44px high where there is room.
- **Do** provide a still or simple fade version of every movement for people who choose reduced motion.
- **Do** keep old variable names such as `--wine-900` and `--cream`. The bag, account dialog and admin panel depend on them.
- **Do** keep new pictures small, and save a note of their origin beside them.

### Don't:
- **Don't** use the small heading line as a separate label, or set it in capitals.
- **Don't** fade, hide, delay or slide away a price or an Add to bag button.
- **Don't** make perfumes turn by themselves.
- **Don't** tint, filter or recolour an uploaded product photo.
- **Don't** present a stand-in bottle as a photo of the real product.
- **Don't** fill the first screen with a picture and only a "Shop now" link.
- **Don't** add another accent colour or a third typeface.
- **Don't** bring the storefront's large cards and overlaps into the admin panel. It shares colour and type only.
