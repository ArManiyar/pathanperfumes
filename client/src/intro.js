// Opening intro, once: the full sequence plays on a visitor's first visit to the plain home page (styles and markup in index.html):
//  1. On the dark screen, perfume pictures are dealt one by one onto a pile in the middle, quickening as they go.
//     Product photos uploaded in the admin come first; the shop's own bottle renders fill in when there are too few.
//  2. The cards slip away and, from where the pile stood, the background opens out to fill the screen: black, with dark
//     panels edged in thin gold lines (drawn in index.html), whose lines then draw themselves in.
//  3. On it the logo writes itself: the P, its dots, the name and پٹھان پرفیومز.
// Every other arrival gets the finished logo, still, for only as long as the store takes to paint: a returning visitor,
// any link into the site (/perfume/…, #checkout, #shop-…, a shared link), the owner's motion set to off, or a device that
// asks for reduced motion. Nobody waits for the intro twice, and nobody following a link waits for it at all.
// `introDone` resolves when the logo has finished and been seen, when the visitor skips (button or Escape), or at once on
// the quick path; main.jsx then takes the splash away.

import { imgUrl, onShopBackdrop } from "./lib/media.js";

const API = import.meta.env.VITE_API_URL || "";
// About 3 s from first paint to the store: a short deal, the room opening, the logo writing itself.
const MAX = 7; // product photos at most
const MIN = 6; // pictures dealt, at least
const RENDERS = ["tall-light", "round-dark", "square-light", "dark-dark", "round-light", "square-dark", "dark-light", "tall-dark", "round-light", "house"];
const HOLD = 350; // let the finished logo be seen before it fades
const LIMIT = 5000; // never keep anyone from the store if something stalls

const SEEN = "pp_intro_seen";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const stored = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
/** The full intro is for a first visit that starts on the home page itself, with motion allowed. */
function wantsFullIntro() {
  if (stored(SEEN)) return false;
  if (window.location.pathname.startsWith("/perfume/") || window.location.hash.replace(/^#/, "")) return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  try { if (JSON.parse(stored("pp_design"))?.motion === "off") return false; } catch { /* no cached settings yet */ }
  return true;
}
const ease = "cubic-bezier(.16, 1, .3, 1)";

async function productPhotos() {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 450);
    const res = await fetch(`${API}/api/products?limit=50`, { signal: ctrl.signal });
    clearTimeout(t);
    if (!res.ok) return [];
    const { items = [] } = await res.json();
    return [...new Set(items.map((p) => imgUrl(p.image)).filter(Boolean))];
  } catch {
    return [];
  }
}

// Starts loading a picture at once; resolves to the ready <img>, or null if it fails or takes too long.
function load(src, className = "") {
  const img = new Image();
  img.decoding = "async";
  img.alt = "";
  img.className = className;
  img.src = src;
  const ready = img.decode().then(() => img, () => null);
  return Promise.race([ready, wait(700).then(() => (img.complete && img.naturalWidth ? img : null))]);
}

async function play(splash, skip, isSkipped) {
  const stack = splash.querySelector(".splash-stack");
  const bg = splash.querySelector(".splash-bg");
  const pause = (ms) => Promise.race([wait(ms), skip]);

  splash.classList.add("is-dealing");
  const photos = (await productPhotos()).slice(0, MAX).map((src) => ({ src, kind: onShopBackdrop(src) ? "render" : "photo" }));
  const fill = RENDERS.slice(0, Math.max(0, MIN - photos.length)).map((n) => ({ src: `/art/${n}.webp`, kind: "render" }));
  // Spread the renders through the product photos rather than bunching them at the end.
  const list = [...photos];
  fill.forEach((f, i) => list.splice(Math.round(((i + 1) * (list.length + 1)) / (fill.length + 1)), 0, f));
  const pending = list.map(({ src, kind }) => load(src, `splash-card is-${kind}`));

  // 1. Deal. The first card may wait for its picture; after that, one that is not ready in time is left out rather than
  //    stalling the rhythm. The last card lands straight.
  const dealt = [];
  for (let i = 0; i < pending.length && !isSkipped(); i++) {
    const img = await Promise.race([pending[i], skip.then(() => null), wait(dealt.length ? 160 : 700).then(() => null)]);
    if (img && !isSkipped()) {
      const last = i === pending.length - 1;
      const side = dealt.length % 2 ? 1 : -1;
      const turn = last ? 0 : side * (2 + Math.random() * 5);
      const x = last ? 0 : (Math.random() - 0.5) * 18;
      const y = last ? 0 : (Math.random() - 0.5) * 12;
      img.dataset.rest = `translate(${x}px, ${y}px) rotate(${turn}deg)`;
      stack.append(img);
      img.animate(
        [
          { transform: `translate(${x * 0.4}px, 40px) rotate(${turn * 2.2}deg) scale(1.12)`, opacity: 0 },
          { opacity: 1, offset: 0.13 }, // opaque almost at once, so two photos never show through each other
          { transform: img.dataset.rest, opacity: 1 },
        ],
        { duration: 440, easing: ease, fill: "forwards" }
      );
      dealt.push(img);
      if (dealt.length > 6) dealt.shift().remove(); // buried under the pile; nothing to paint
    }
    const p = pending.length > 1 ? i / (pending.length - 1) : 1;
    await pause(Math.round(190 - 100 * Math.sqrt(p))); // 190 ms quickening to 90 ms
  }
  if (isSkipped()) return;
  await pause(220); // the last card settles and is seen
  if (isSkipped()) return;

  // 2. The pile slips away and the background opens out from the card's place to the whole screen.
  const probe = document.createElement("div");
  probe.className = "splash-card";
  stack.append(probe);
  const card = probe.getBoundingClientRect();
  probe.remove();
  splash.classList.remove("is-dealing");
  dealt.forEach((img, i) =>
    img.animate([{ transform: img.dataset.rest, opacity: 1 }, { transform: `${img.dataset.rest} scale(.94)`, opacity: 0 }],
      { duration: 240, delay: (dealt.length - 1 - i) * 20, easing: "cubic-bezier(.5, 0, .75, 0)", fill: "forwards" }));
  bg.animate(
    [
      { clipPath: `inset(${card.top}px ${innerWidth - card.right}px ${innerHeight - card.bottom}px ${card.left}px round 6px)`, opacity: 1 },
      { clipPath: "inset(0px 0px 0px 0px round 0px)", opacity: 1 },
    ],
    { duration: 720, delay: 80, easing: "cubic-bezier(.76, 0, .24, 1)", fill: "forwards" }
  );
  await pause(440); // the lines and the logo start while the background is still opening
  if (isSkipped()) return;
  stack.remove();

  // 3. The gold lines draw themselves in and the logo writes itself.
  splash.classList.add("is-brand");
  const drawing = splash.querySelector(".splash-in").getAnimations?.({ subtree: true }) ?? [];
  await Promise.race([Promise.allSettled(drawing.map((a) => a.finished)), skip]);
  if (!isSkipped()) await pause(HOLD);
}

function start() {
  const splash = document.getElementById("splash");
  if (!splash) return Promise.resolve();
  if (!wantsFullIntro()) {
    splash.classList.add("is-brand", "is-quick"); // the finished logo, still, until the store has painted
    return Promise.resolve();
  }

  let skipped = false;
  let onKey;
  const skip = new Promise((resolve) => {
    const go = () => { skipped = true; resolve(); };
    onKey = (e) => { if (e.key === "Escape") go(); };
    window.addEventListener("keydown", onKey);
    splash.querySelector(".splash-skip")?.addEventListener("click", go, { once: true });
    splash.addEventListener("pointerdown", go, { once: true }); // a tap anywhere on the intro skips it
  });
  return Promise.race([play(splash, skip, () => skipped).catch(() => {}), skip, wait(LIMIT)])
    .finally(() => {
      window.removeEventListener("keydown", onKey);
      try { localStorage.setItem(SEEN, "1"); } catch { /* storage unavailable: they may see it again */ }
    });
}

export const introDone = start();
