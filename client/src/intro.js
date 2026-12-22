// Opening intro: every time the site loads, the logo writes itself (پٹھان, then the P, its dots and the name).
// The drawing is pure CSS in index.html, so it starts with the first paint, before this script has loaded.
// `introDone` resolves when it has finished, when the visitor skips it (button or Escape), or at once for people who
// ask for reduced motion; main.jsx then takes the splash away.

const HOLD = 550; // let the finished logo be seen before it fades
const LIMIT = 7000; // never keep anyone from the store if a browser fails to report the end

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function start() {
  const splash = document.getElementById("splash");
  if (!splash) return Promise.resolve();
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return wait(400);

  let onKey;
  const skipped = new Promise((resolve) => {
    onKey = (e) => { if (e.key === "Escape") resolve(); };
    window.addEventListener("keydown", onKey);
    splash.querySelector(".splash-skip")?.addEventListener("click", resolve, { once: true });
  });
  // Already finished animations resolve straight away, so a slow connection never replays or extends the intro.
  const drawing = splash.querySelector(".splash-in").getAnimations?.({ subtree: true }) ?? [];
  const played = Promise.allSettled(drawing.map((a) => a.finished)).then(() => wait(HOLD));

  return Promise.race([played, skipped, wait(LIMIT)]).finally(() => window.removeEventListener("keydown", onKey));
}

export const introDone = start();
