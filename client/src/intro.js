// Opening intro: every time the site loads, perfume photos are dealt one by one onto a pile in the middle of
// the copper splash, faster as they go. The pile then folds into the centre while the brand mark draws in its place.
// Product photos uploaded in the admin come first; the shop's own bottle renders fill in when there are too few.
// People who ask for reduced motion go straight to the brand mark.
// `introDone` resolves when the brand mark starts drawing; main.jsx times the rest of the splash from it.

import { imgUrl } from "./lib/media.js";

const API = import.meta.env.VITE_API_URL || "";
const MAX = 16;
const MIN = 10;
const RENDERS = ["tall-dark", "round-light", "square-dark", "dark-light", "round-dark", "tall-light", "dark-dark", "square-light", "room-tall", "house"]
  .map((n) => `/art/${n}.webp`);

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ease = "cubic-bezier(.16, 1, .3, 1)";

async function productPhotos() {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 900);
    const res = await fetch(`${API}/api/products?limit=50`, { signal: ctrl.signal });
    clearTimeout(t);
    if (!res.ok) return [];
    const { items = [] } = await res.json();
    return [...new Set(items.map((p) => imgUrl(p.image)).filter(Boolean))];
  } catch {
    return [];
  }
}

// Starts loading every picture at once; each entry resolves to a ready <img> or null.
function load(list) {
  return list.map(({ src, kind }) => {
    const img = new Image();
    img.decoding = "async";
    img.alt = "";
    img.className = `splash-card is-${kind}`;
    img.src = src;
    const ready = img.decode().then(() => img, () => null);
    return Promise.race([ready, wait(1400).then(() => (img.complete && img.naturalWidth ? img : null))]);
  });
}

async function play(splash) {
  const stack = splash.querySelector(".splash-stack");
  const skipBtn = splash.querySelector(".splash-skip");
  let skipped = false;
  let onKey;
  const skip = new Promise((r) => {
    const go = () => { skipped = true; r(); };
    skipBtn?.addEventListener("click", go, { once: true });
    onKey = (e) => { if (e.key === "Escape") go(); };
    window.addEventListener("keydown", onKey);
  });
  splash.classList.add("is-dealing"); // Skip is offered from the start, even while the photos are still on their way

  const photos = (await productPhotos()).slice(0, MAX).map((src) => ({ src, kind: "photo" }));
  const fill = RENDERS.slice(0, Math.max(0, MIN - photos.length)).map((src) => ({ src, kind: "render" }));
  // Spread the renders through the product photos rather than bunching them at the end.
  const list = [...photos];
  fill.forEach((f, i) => list.splice(Math.round(((i + 1) * (list.length + 1)) / (fill.length + 1)), 0, f));
  const pending = load(list);

  const dealt = [];
  for (let i = 0; i < pending.length && !skipped; i++) {
    // The first card may wait for its picture; after that a picture that is not ready in time is left out
    // rather than stalling the riffle.
    const img = await Promise.race([pending[i], skip.then(() => null), wait(dealt.length ? 240 : 1400).then(() => null)]);
    if (!img || skipped) continue;
    const last = i === pending.length - 1;
    const side = dealt.length % 2 ? 1 : -1;
    const turn = last ? 0 : side * (2 + Math.random() * 5);
    const x = last ? 0 : (Math.random() - 0.5) * 22;
    const y = last ? 0 : (Math.random() - 0.5) * 16;
    stack.append(img);
    img.animate(
      [
        { transform: `translate(${x * 0.4}px, 46px) rotate(${turn * 2.2}deg) scale(1.14)`, opacity: 0 },
        { opacity: 1, offset: 0.13 }, // opaque almost at once, so two photos never show through each other
        { transform: `translate(${x}px, ${y}px) rotate(${turn}deg) scale(1)`, opacity: 1 },
      ],
      { duration: 560, easing: ease, fill: "forwards" }
    );
    dealt.push(img);
    if (dealt.length > 6) dealt[dealt.length - 7].remove(); // buried under the pile; nothing to paint
    // Slow first, quickening to a riffle: 300ms between the opening cards, 110ms by the end.
    const p = pending.length > 1 ? i / (pending.length - 1) : 1;
    await Promise.race([wait(Math.round(300 - 190 * Math.sqrt(p))), skip]);
  }

  if (!skipped && dealt.length) await Promise.race([wait(520), skip]); // let the last card settle and be seen
  window.removeEventListener("keydown", onKey);
  skipBtn?.setAttribute("hidden", "");
  if (dealt.length) {
    // Fold toward the brand mark, which sits a little above the middle of the screen.
    const mark = splash.querySelector(".splash-in svg")?.getBoundingClientRect();
    const dy = mark ? Math.round(mark.top + mark.height / 2 - window.innerHeight / 2) : 0;
    // No blur or filter: uploaded product photos keep their true look (DESIGN.md). The pile stays solid for the first
    // half of the fold, so it is still there when the mark becomes solid in its place.
    stack.animate(
      [
        { transform: "translateY(0) scale(1)", opacity: 1 },
        { opacity: 1, offset: 0.45 },
        { transform: `translateY(${dy}px) scale(.3)`, opacity: 0 },
      ],
      { duration: skipped ? 380 : 620, easing: "cubic-bezier(.65, 0, .35, 1)", fill: "forwards" }
    );
    await wait(skipped ? 120 : 260); // the mark starts drawing while the pile is still folding into it
  }
  splash.classList.add("is-brand", "is-from-intro");
  splash.classList.remove("is-dealing");
  setTimeout(() => stack.remove(), 700);
}

function start() {
  const splash = document.getElementById("splash");
  if (!splash) return Promise.resolve();
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) {
    splash.querySelector(".splash-stack")?.remove();
    splash.querySelector(".splash-skip")?.remove();
    splash.classList.add("is-brand");
    return Promise.resolve();
  }
  return play(splash).catch(() => splash.classList.add("is-brand"));
}

export const introDone = start();
