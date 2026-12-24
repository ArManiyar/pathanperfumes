// Cuts the product out of a photo and stands it on the shop's backdrop. Runs off the main thread so the form stays usable.
import * as ort from "onnxruntime-web/wasm";
import wasmUrl from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";

ort.env.wasm.wasmPaths = { wasm: new URL(wasmUrl, self.location.href).href };
ort.env.wasm.numThreads = 1; // more threads need special headers on the website, which would break Razorpay's window

const MODEL = "/cutout/isnet-w8.onnx";
const CACHE = "pp-cutout";
const N = 1024; // the model looks at every photo at this size

// The one picture every product gets: 4:5, the bottle standing on the same line and filling the same box.
const OUT = { w: 1200, h: 1500, floor: 1330, boxW: 960, boxH: 1130 };
const STONE = "#E4DCD0"; // the same as --stone in styles.css, so the picture's edge disappears into its panel

const say = (id, step, share) => self.postMessage({ id, step, share });

async function modelBytes(id) {
  const store = await self.caches?.open(CACHE).catch(() => null);
  const kept = await store?.match(MODEL);
  if (kept) return kept.arrayBuffer();
  const res = await fetch(MODEL);
  // A host that answers unknown paths with the home page would hand back HTML here.
  if (!res.ok || /html/i.test(res.headers.get("Content-Type") || "")) throw new Error("The background tool could not be downloaded. Check your connection and try again.");
  const total = Number(res.headers.get("Content-Length")) || 46_500_000;
  const parts = []; let got = 0;
  for (const reader = res.body.getReader(); ;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); got += value.length;
    say(id, "download", Math.min(1, got / total));
  }
  const blob = new Blob(parts);
  await store?.put(MODEL, new Response(blob)).catch(() => {}); // no room to keep it: it downloads again next time
  return blob.arrayBuffer();
}

let session;
function getSession(id) {
  session ??= modelBytes(id).then((b) => ort.InferenceSession.create(new Uint8Array(b), { executionProviders: ["wasm"] }));
  session.catch(() => { session = undefined; }); // a failed download can be tried again
  return session;
}

const surface = (w, h) => { const c = new OffscreenCanvas(w, h); return [c, c.getContext("2d", { willReadFrequently: true })]; };

/** A PNG that already has a see-through background needs no guessing: its own edge is the best one. */
function ownCutout(px) {
  let clear = 0;
  for (let i = 3; i < px.length; i += 4) if (px[i] < 10) clear++;
  return clear > (px.length / 4) * 0.02;
}

/** 0 to 255 for each point of an N x N copy of the photo: how surely it is the product. */
async function findProduct(id, bmp) {
  const s = await getSession(id);
  say(id, "cut");
  const [, g] = surface(N, N);
  g.fillStyle = "#fff"; g.fillRect(0, 0, N, N);
  g.drawImage(bmp, 0, 0, N, N);
  const { data } = g.getImageData(0, 0, N, N);
  const x = new Float32Array(3 * N * N);
  for (let i = 0, n = N * N; i < n; i++) for (let c = 0; c < 3; c++) x[c * n + i] = data[i * 4 + c] / 255 - 0.5;
  const out = await s.run({ [s.inputNames[0]]: new ort.Tensor("float32", x, [1, 3, N, N]) });
  const m = out[s.outputNames[0]].data;
  let lo = Infinity, hi = -Infinity;
  for (const v of m) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const mask = new Uint8ClampedArray(N * N);
  if (hi > 0.3) for (let i = 0; i < mask.length; i++) mask[i] = ((m[i] - lo) / (hi - lo)) * 255;
  return mask;
}

/** Drops specks and stray lines: keeps the largest shape and anything at least 3% of its size (a box, a cap beside the bottle). */
function keepProduct(mask) {
  const label = new Int32Array(N * N), stack = new Int32Array(N * N), sizes = [0];
  for (let start = 0; start < mask.length; start++) {
    if (mask[start] < 26 || label[start]) continue;
    const k = sizes.length; let solid = 0, top = 0;
    stack[top++] = start; label[start] = k;
    while (top) {
      const i = stack[--top], x = i % N;
      if (mask[i] > 127) solid++;
      for (const j of [x ? i - 1 : -1, x < N - 1 ? i + 1 : -1, i - N, i + N])
        if (j >= 0 && j < mask.length && !label[j] && mask[j] >= 26) { label[j] = k; stack[top++] = j; }
    }
    sizes.push(solid);
  }
  const least = sizes.reduce((a, b) => Math.max(a, b), 0) * 0.03;
  let x0 = N, y0 = N, x1 = -1, y1 = -1;
  for (let i = 0; i < mask.length; i++) {
    if (!label[i] || sizes[label[i]] < least) { mask[i] = 0; continue; }
    if (mask[i] > 127) { const x = i % N, y = (i / N) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  return { x0, y0, x1, y1, found: least > N * N * 0.0002 };
}

/** The photo with everything but the product see-through. Edge pixels still hold some of the old background, so they take
 *  their colour from the product just inside them: no dark or white outline. */
function cut(bmp, mask) {
  const w = bmp.width, h = bmp.height;
  const [mc, mg] = surface(N, N);
  const md = mg.createImageData(N, N);
  for (let i = 0; i < mask.length; i++) md.data[i * 4 + 3] = mask[i];
  mg.putImageData(md, 0, 0);
  const [, ag] = surface(w, h);
  ag.imageSmoothingQuality = "high"; ag.drawImage(mc, 0, 0, w, h);
  const a = ag.getImageData(0, 0, w, h).data;
  const [c, g] = surface(w, h);
  g.drawImage(bmp, 0, 0);
  const img = g.getImageData(0, 0, w, h), p = img.data, src = p.slice();
  const R = Math.max(2, Math.round(Math.max(w, h) / 400));
  for (let i = 0; i < w * h; i++) {
    const v = a[i * 4 + 3];
    p[i * 4 + 3] = Math.max(0, Math.min(1, (v / 255 - 0.3) / 0.6)) * 255;
    if (v < 77 || v > 242) continue;
    const x = i % w, y = (i / w) | 0;
    let r = 0, gr = 0, b = 0, n = 0;
    for (let yy = Math.max(0, y - R); yy <= Math.min(h - 1, y + R); yy++)
      for (let xx = Math.max(0, x - R); xx <= Math.min(w - 1, x + R); xx++) {
        const j = (yy * w + xx) * 4;
        if (a[j + 3] > 242) { r += src[j]; gr += src[j + 1]; b += src[j + 2]; n++; }
      }
    if (n) { p[i * 4] = r / n; p[i * 4 + 1] = gr / n; p[i * 4 + 2] = b / n; }
  }
  g.putImageData(img, 0, 0);
  return c;
}

/** A soft ellipse, drawn with a gradient because Safari's canvas has no blur filter. */
function pool(g, x, y, rx, ry, rgb, strength) {
  g.save(); g.translate(x, y); g.scale(rx, ry);
  const f = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  for (const [at, k] of [[0, 1], [0.35, 0.78], [0.6, 0.38], [0.8, 0.12], [1, 0]]) f.addColorStop(at, `rgba(${rgb}, ${strength * k})`);
  g.fillStyle = f; g.fillRect(-1, -1, 2, 2); g.restore();
}

/** Where the product touches the floor: the widest reach of its lowest part, as shares of the photo's width. */
function foot(mask, { y0, y1 }) {
  let l = N, r = 0;
  for (let y = Math.max(y0, Math.round(y1 - (y1 - y0) * 0.05)); y <= y1; y++)
    for (let x = 0; x < N; x++) if (mask[y * N + x] > 127) { if (x < l) l = x; if (x > r) r = x; }
  return [l / N, (r + 1) / N];
}

function compose(product, mask, box) {
  const w = product.width, h = product.height;
  const sx = (box.x0 / N) * w, sy = (box.y0 / N) * h, sw = ((box.x1 + 1 - box.x0) / N) * w, sh = ((box.y1 + 1 - box.y0) / N) * h;
  const k = Math.min(OUT.boxW / sw, OUT.boxH / sh);
  const left = (OUT.w - sw * k) / 2, top = OUT.floor - sh * k;
  const [c, g] = surface(OUT.w, OUT.h);
  g.fillStyle = STONE; g.fillRect(0, 0, OUT.w, OUT.h);
  pool(g, OUT.w / 2, 700, 590, 690, "255, 250, 242", 0.5); // light on the wall behind; gone before the picture's edge
  const [l, r] = foot(mask, box).map((v) => left + (v * w - sx) * k);
  const mid = (l + r) / 2, half = (r - l) / 2;
  pool(g, mid, OUT.floor + 8, Math.min(half * 1.35 + 40, 590), 74, "74, 48, 30", 0.3); // soft shadow on the floor
  pool(g, mid, OUT.floor - 2, half * 1.04 + 10, 20, "40, 24, 14", 0.62); // darker where it stands
  g.imageSmoothingQuality = "high";
  g.drawImage(product, left - sx * k, top - sy * k, w * k, h * k);
  return c;
}

self.onmessage = async ({ data: { id, bmp } }) => {
  try {
    const [, g] = surface(N, N);
    g.drawImage(bmp, 0, 0, N, N);
    const small = g.getImageData(0, 0, N, N).data;
    let mask;
    if (ownCutout(small)) { say(id, "cut"); mask = new Uint8ClampedArray(N * N).map((_, i) => small[i * 4 + 3]); }
    else mask = await findProduct(id, bmp);
    const box = keepProduct(mask);
    if (!box.found) throw new Error("No bottle could be found in this photo. Try one where the perfume is large and clear.");
    const blob = await compose(cut(bmp, mask), mask, box).convertToBlob({ type: "image/jpeg", quality: 0.92 });
    self.postMessage({ id, blob, cropped: box.x0 < 3 || box.y0 < 3 || box.x1 > N - 4 || box.y1 > N - 4 });
  } catch (e) {
    self.postMessage({ id, error: e?.message || "The background could not be changed" });
  } finally { bmp.close(); }
};
