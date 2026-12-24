// Every perfume photo gets the same background: the product is cut out of the owner's photo and stood on the shop's stone
// backdrop, always the same size and on the same line. All of it happens in the owner's browser (backdrop.worker.js).
const IDLE = 90_000; // the tool holds a lot of memory, so it is let go when no photo has come for a while
const MAX = 1600;

let worker, idle, next = 0;
const jobs = new Map();

function stop(message) {
  worker?.terminate(); worker = undefined;
  for (const j of jobs.values()) j.reject(new Error(message));
  jobs.clear();
}

function start() {
  if (worker) return worker;
  worker = new Worker(new URL("./backdrop.worker.js", import.meta.url), { type: "module" });
  worker.onmessage = ({ data }) => {
    const j = jobs.get(data.id); if (!j) return;
    if (data.step) return j.onStep?.(data.step === "download" ? `Getting the background tool, first time only… ${Math.round(data.share * 100)}%` : "Changing the background…");
    jobs.delete(data.id);
    if (!jobs.size) idle = setTimeout(() => stop(""), IDLE);
    if (data.error) j.reject(new Error(data.error)); else j.resolve(data);
  };
  worker.onerror = (e) => { e.preventDefault?.(); stop("This browser could not change the background. Try again in the latest Chrome, Edge or Safari on a computer."); };
  return worker;
}

/**
 * `file` on the shop's backdrop, as { file, cropped }. `cropped` means the product runs off the edge of the photo.
 * Throws with a message for the owner when no product can be found or the browser cannot do it.
 */
export async function onBackdrop(file, onStep) {
  if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") throw new Error("This browser cannot change the background. Use the latest Chrome, Edge or Safari.");
  let bmp;
  try {
    bmp = await createImageBitmap(file);
    const k = MAX / Math.max(bmp.width, bmp.height);
    if (k < 1) { const big = bmp; bmp = await createImageBitmap(big, { resizeWidth: Math.round(big.width * k), resizeHeight: Math.round(big.height * k), resizeQuality: "high" }); big.close(); }
  } catch { throw new Error("This photo could not be opened. Save it as a JPG or PNG and try again."); }
  clearTimeout(idle);
  onStep?.("Changing the background…");
  const { blob, cropped } = await new Promise((resolve, reject) => {
    const id = ++next;
    jobs.set(id, { resolve, reject, onStep });
    start().postMessage({ id, bmp }, [bmp]);
  });
  return { file: new File([blob], `${(file.name || "photo").replace(/\.[^.]+$/, "")}.jpg`, { type: blob.type }), cropped };
}
