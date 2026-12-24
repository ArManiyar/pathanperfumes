import { useSyncExternalStore } from "react";

/**
 * Where the visitor is. Most of the store lives after the "#" on the home page (#shop, #checkout, #orders). A perfume has a real
 * address, /perfume/<slug>?size=<ml>, so search engines, shared links and a reload all open that perfume's own page.
 * Opened from the home page, the same address shows the perfume in a window over the shop instead (history state ppPerfume),
 * and Back returns to the same spot on the shelf.
 */
export const perfumePath = (p, sizeMl) => `/perfume/${encodeURIComponent(p.slug)}${sizeMl ? `?size=${sizeMl}` : ""}`;

const PATH = /^\/perfume\/([a-z0-9-]+)\/?$/i;
/** The address before perfumes had pages: still in chats and bookmarks. */
const OLD = /^#perfume-([a-z0-9-]+)(?:\?size=(\d+))?$/i;

/** Makes the address one of ours: an old #perfume- link becomes its page, and leaving a perfume by a "#" link leaves its path behind. */
function tidy() {
  const { pathname, hash, href } = window.location;
  const old = hash.match(OLD);
  if (old) history.replaceState(null, "", perfumePath({ slug: old[1].toLowerCase() }, old[2]));
  else if (PATH.test(pathname) && href.includes("#")) history.replaceState(history.state, "", `/${hash}`);
}

let now;
/** The shop writes its filters into the "#" as they change (see note). While the visitor stays on the home page that is not a move:
 *  `hash` is what the address says, `as` the place they came to, which is what the page goes on being told. */
let noted = null;
function read() {
  const m = window.location.pathname.match(PATH);
  const inWindow = Boolean(m && history.state?.ppPerfume);
  return {
    href: window.location.href, inWindow,
    perfume: m ? { slug: m[1].toLowerCase(), size: Number(new URLSearchParams(window.location.search).get("size")) || null } : null,
    // Under a perfume's window the home page stays exactly as it was, so closing it moves nothing.
    hash: inWindow ? now?.hash || "" : noted ? noted.as : window.location.hash,
  };
}

// A reload (or a link opened in a new tab) shows the page, never a window with a freshly loaded shop behind it.
if (history.state?.ppPerfume) history.replaceState(null, "", window.location.href);
tidy();
now = read();

const subs = new Set();
function changed() {
  tidy();
  if (noted && !history.state?.ppPerfume && window.location.hash !== noted.hash) noted = null;
  const next = read();
  if (next.href === now.href && next.inWindow === now.inWindow) return;
  now = next;
  subs.forEach((f) => f());
}
window.addEventListener("popstate", changed);
window.addEventListener("hashchange", changed);

export const address = () => now;
export const useAddress = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, address);

/** Goes to an address in the store without loading the page again. */
export function go(url, { replace = false, state = null } = {}) {
  history[replace ? "replaceState" : "pushState"](state, "", url);
  changed();
}
/** Notes something in the address (the size picked, the shop's filters) without moving or adding a Back step. */
export function note(url) {
  history.replaceState(history.state, "", url);
  if (!now.perfume) noted = { hash: window.location.hash, as: now.hash };
}
/** The home page's own address under a perfume's window, filters included. */
export const underneath = () => `/${noted?.hash ?? now.hash}`;
const onSheet = () => { const s = history.state; return Boolean(s?.ppPerfume || s?.ppBag || s?.ppFinder); };
/** Opens a sheet over the page (a perfume's window, the bag, the scent finder) as a step that Back closes. */
export function openOver(state, url = window.location.href) {
  // Left to itself the browser answers Back by jumping to the "#shop" in the address, so the visitor would lose their place on the
  // shelf. The place is noted here instead, and returnToPlace puts it right even when they come back by way of another page.
  if (!onSheet()) history.replaceState({ ...history.state, ppY: Math.round(window.scrollY) }, "");
  history.scrollRestoration = "manual";
  go(url, { state });
}
/** After a sheet closes, or on Back from the page it led to: the visitor sees the spot they left. */
export function returnToPlace() {
  const { ppY, ...rest } = history.state || {};
  if (ppY === undefined || onSheet()) return;
  if (Math.abs(window.scrollY - ppY) > 1) window.scrollTo({ top: ppY, behavior: "instant" });
  history.replaceState(Object.keys(rest).length ? rest : null, "");
  history.scrollRestoration = "auto";
}
/** Opens a perfume's own page. From its window, or another sheet, the page takes that sheet's place in the history. */
export function goToPage(path) {
  go(path, { replace: onSheet() });
  history.scrollRestoration = "auto";
  window.scrollTo({ top: 0, behavior: "instant" });
}

/** For an <a href="/perfume/…">: a plain click stays in the app; a new tab, a middle click or a modifier key work as on any link. */
export const plainClick = (e) => !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
