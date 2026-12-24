import { address } from "./address.js";
import { motionLevel } from "./storeSettings.js";

/**
 * The store's own movements, for what CSS cannot do alone: a drop that falls into the bag, and a perfume that grows from its card into
 * its window and goes back there. The visitor always sets them off, nothing waits for them, and nothing here can be clicked.
 * "gentle" keeps a glow where the drop would have landed; "off" and a card that is out of sight do nothing.
 */

const SLIDE = "cubic-bezier(.32, .72, 0, 1)";
const full = () => motionLevel() === "full";
const make = (cls, parent = document.body) => { const e = document.createElement("div"); e.className = cls; e.setAttribute("aria-hidden", "true"); parent.append(e); return e; };
/** Plays, then calls `done` once: also when the browser drops the animation (a hidden tab), so nothing is ever left behind. */
const play = (el, frames, options, done) => {
  const a = el.animate(frames, { fill: "both", ...options });
  if (done) a.finished.catch(() => {}).then(done);
  return a;
};

// ---------- into the bag ----------
/** The bag button in sight right now: the header's, or the phone's tab bar. Null when a window lies over it. */
function bagInSight() {
  for (const b of document.querySelectorAll("[data-bag]")) {
    const r = b.querySelector("svg").getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (r.width && y > 0 && y < window.innerHeight && b.contains(document.elementFromPoint(x, y))) return { b, x, y };
  }
  return null;
}

const ring = ({ x, y }) => {
  const e = make("drop-ring"); e.style.left = `${x}px`; e.style.top = `${y}px`;
  play(e, [{ transform: "scale(.4)", opacity: 0.9 }, { transform: "scale(1.7)", opacity: 0 }], { duration: 520, easing: "ease-out" }, () => e.remove());
};

/**
 * One drop leaves the button that was pressed and falls into the bag. The count changes at once; its little bump waits for the drop.
 * The button is measured now, because it may turn into a quantity; the bag a frame later, because a new count moves its picture aside.
 */
export function dropIntoBag(from) {
  if (motionLevel() === "off" || !from?.isConnected || document.querySelectorAll(".drop-fly").length > 3) return;
  const r = from.getBoundingClientRect();
  requestAnimationFrame(() => fall(r));
}

function fall(r) {
  const bag = bagInSight();
  if (!bag) return;
  if (!full()) { ring(bag); return; }
  // From the button's edge on the bag's side, so it never crosses what the button says.
  const x = r.left + r.width / 2, down = bag.y > r.top + r.height / 2, y = down ? r.bottom + 6 : r.top - 6;
  const dx = bag.x - x, dy = bag.y - 6 - y, duration = Math.min(760, 380 + Math.hypot(dx, dy) * 0.36);
  const root = document.documentElement, land = `${Math.round(duration)}ms`;
  root.style.setProperty("--land", land);
  setTimeout(() => { if (root.style.getPropertyValue("--land") === land) root.style.removeProperty("--land"); }, duration + 600);
  const fly = make("drop-fly"), drop = make("", fly);
  drop.innerHTML = '<svg viewBox="0 0 12 16"><path d="M6 0C8.7 4.4 12 7 12 10.4a6 5.6 0 0 1-12 0C0 7 3.3 4.4 6 0z"/></svg>';
  fly.style.left = `${x}px`; fly.style.top = `${y}px`;
  // Up to the header it rises over the bag and drops in; down to the tab bar it gathers on the button's edge, then falls.
  play(fly, [{ transform: "none" }, { transform: "none", offset: down ? 0.24 : 0, easing: "cubic-bezier(.3, .1, .55, 1)" }, { transform: `translateX(${dx}px)` }], { duration });
  const path = !down
    ? [{ transform: "translateY(0) scale(.5)", easing: "cubic-bezier(.2, .6, .35, 1)" }, { transform: `translateY(${dy - 30}px) scale(1)`, offset: 0.74, easing: "cubic-bezier(.5, 0, .9, .55)" }, { transform: `translateY(${dy}px) scale(.8)` }]
    : [{ transform: "translateY(-4px) scale(.2)", easing: "cubic-bezier(.2, .7, .4, 1)" }, { transform: "translateY(4px) scale(1)", offset: 0.24, easing: "cubic-bezier(.5, 0, .85, .5)" }, { transform: `translateY(${dy}px) scale(.8)` }];
  play(drop, path, { duration }, () => {
    fly.remove(); ring(bagInSight() || bag);
    bag.b.querySelector("svg")?.animate([{ transform: "none" }, { transform: "translateY(2.5px)", offset: 0.35 }, { transform: "none" }], { duration: 320, easing: "ease-out" });
  });
}

/** A heart that was just pressed on fills in. */
export const fillHeart = (btn) => { if (full()) btn?.querySelector("svg")?.animate([{ transform: "scale(.72)" }, { transform: "none" }], { duration: 280, easing: "cubic-bezier(.16, 1, .3, 1)" }); };

// ---------- a perfume between its card and its window ----------
const GROW = 460, BACK = 300;
let origin = null; // the card that was pressed a moment ago
let landsAt = 0;
export const openedFrom = (card) => { origin = { card, at: performance.now() }; };
/** How long until the perfume being opened is in place (0 when nothing is moving), so its spray starts after it lands. */
export const landsIn = () => Math.max(0, landsAt - performance.now());

/** Where a picture is really drawn: `scale` against its own size, and the screen point of its top left corner. Null while a photo is loading. */
function drawn(el) {
  if (el instanceof SVGSVGElement) { const m = el.getScreenCTM(); return m && { scale: m.a, x: m.e, y: m.f }; }
  const w = el.naturalWidth, h = el.naturalHeight, r = el.getBoundingClientRect(), s = getComputedStyle(el);
  const px = parseFloat(s.paddingLeft) || 0, py = parseFloat(s.paddingTop) || 0, cw = r.width - 2 * px, ch = r.height - 2 * py;
  if (!w || !(cw > 0) || !(ch > 0)) return null;
  const scale = Math.min(cw / w, ch / h); // object-fit: contain
  return { scale, x: r.left + px + (cw - w * scale) / 2, y: r.top + py + (ch - h * scale) / 2 };
}

/**
 * A stand-in for the window's picture panel, that moves between the card's picture and the window's. `tuck` lets it reach that far under
 * the window's text, so no light shows between the two on the way.
 */
function standIn(stage, sheet, back, tuck = 0) {
  const at = stage.getBoundingClientRect(), pic = stage.querySelector(".pd-photo, .pd-bottle"), size = pic && drawn(pic);
  if (!size || !at.width) return null;
  const box = make(`${stage.className.replace(/\brun\b/, "")} pd-ghost`);
  Object.assign(box.style, { left: `${at.left}px`, top: `${at.top}px`, width: `${at.width}px`, height: `${at.height}px` });
  const panel = make("pd-ghost-panel", box), tint = make("pd-ghost-panel", panel), copy = pic.cloneNode(true);
  const wide = at.width > sheet.getBoundingClientRect().width - 2; // a phone: the picture tops the sheet instead of filling its left half
  const w = at.width + (wide ? 0 : tuck), h = at.height + (wide ? tuck : 0), corners = wide ? [26, 26, 0, 0] : [30, 0, 0, 30];
  Object.assign(panel.style, { background: back, right: `${at.width - w}px`, bottom: `${at.height - h}px` });
  copy.style.transformOrigin = "0 0"; copy.removeAttribute("role"); copy.removeAttribute("alt"); box.append(copy);
  const own = pic.getBoundingClientRect(); // the copy is laid out like the picture, so it is moved from the picture's own corner
  const poses = (media) => {
    const from = drawn(media.firstElementChild), m = media.getBoundingClientRect();
    if (!from) return null;
    tint.style.background = getComputedStyle(media).backgroundColor;
    const k = from.scale / size.scale, sx = m.width / w, sy = m.height / h, r = parseFloat(getComputedStyle(media).borderTopLeftRadius) || 0;
    return {
      panel: [`translate(${m.left - at.left}px, ${m.top - at.top}px) scale(${sx}, ${sy})`, "none"],
      corners: [`${r / sx}px / ${r / sy}px`, corners.map((c) => `${c}px`).join(" ")], // the card's own corners, whatever the scale
      copy: [`translate(${from.x - own.left - (size.x - own.left) * k}px, ${from.y - own.top - (size.y - own.top) * k}px) scale(${k})`, "none"],
    };
  };
  const move = (pose, duration, home, done) => {
    const o = { duration, easing: SLIDE }, way = (list) => (home ? [...list].reverse() : list).map((transform) => ({ transform }));
    play(panel, way(pose.panel), o);
    play(panel, (home ? [...pose.corners].reverse() : pose.corners).map((borderRadius) => ({ borderRadius })), o);
    play(tint, home ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }], { duration: duration * 0.7, easing: "ease-out" });
    play(copy, way(pose.copy), o, done);
  };
  return { box, poses, move };
}

const inSight = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > 60 && r.top < window.innerHeight - 60; };

/** The window opens: its picture grows out of the card that was pressed, under the text and price, which are there from the start. */
export function growFrom(sheet) {
  if (sheet.classList.contains("is-growing")) return;
  const o = origin; origin = null; landsAt = 0;
  const media = o && performance.now() - o.at < 900 && full() && o.card.querySelector(".media"), stage = sheet.querySelector(".pd-stage");
  if (!media || !stage || !inSight(media)) return;
  const back = getComputedStyle(stage).background;
  sheet.classList.add("is-grown", "is-growing"); // still, and see-through where the picture will be; it never plays the usual entrance
  const ghost = standIn(stage, sheet, back, 28), pose = ghost?.poses(media);
  if (!pose) { ghost?.box.remove(); sheet.classList.remove("is-grown", "is-growing"); return; }
  landsAt = performance.now() + GROW;
  ghost.move(pose, GROW, false, () => { sheet.classList.remove("is-growing"); ghost.box.remove(); });
}

/** The window closes onto the shelf: its picture goes back to its card, if that card is in sight. */
export function shrinkBack(sheet, id) {
  const left = address().perfume || history.state?.ppBag || history.state?.ppFinder; // gone somewhere else, not back to the shelf
  const stage = sheet.querySelector(".pd-stage");
  if (left || !full() || !stage || sheet.classList.contains("is-growing") || stage.getBoundingClientRect().bottom < 160) return;
  const find = () => [...document.querySelectorAll(`.card[data-id="${CSS.escape(id)}"] .media`)].find(inSight);
  if (!find()) return;
  const ghost = standIn(stage, sheet, getComputedStyle(stage).background);
  if (!ghost) return;
  const r = sheet.getBoundingClientRect(), shade = make("pd-shade");
  Object.assign(shade.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, borderRadius: getComputedStyle(sheet).borderRadius });
  play(shade, [{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: "ease-out" }, () => shade.remove());
  // Two frames on, the page behind has its scroll place back and the card is where it will stay.
  setTimeout(() => {
    const media = find(), pose = media && ghost.poses(media);
    if (!pose) { ghost.box.remove(); return; }
    const pic = media.firstElementChild;
    pic.style.visibility = "hidden";
    ghost.move(pose, BACK, true, () => { pic.style.visibility = ""; ghost.box.remove(); });
  }, 34);
}
