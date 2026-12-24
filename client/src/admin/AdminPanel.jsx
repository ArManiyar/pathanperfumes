import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./admin.css";
import { imgUrl, onShopBackdrop } from "../lib/media.js";
import { onBackdrop } from "./backdrop.js";
import { WHATSAPP_NUMBER } from "../lib/catalog.js";
import { pts } from "../lib/points.js";
import { authFetch, signOut } from "../auth/session.js";
import { OfferPopup } from "../components/OfferPopup.jsx";
import { Icon } from "../components/Icons.jsx";
import { Mark } from "../components/Logo.jsx";
import { useDialog } from "../components/useDialog.js";

/** Today plus `plus` days, as "YYYY-MM-DD" in India (the shop's day), for the date picker's limits. */
const indiaDay = (plus) => new Date(Date.now() + 5.5 * 3600_000 + plus * 86400_000).toISOString().slice(0, 10);
/** "YYYY-MM-DD" as "Thu, 24 Dec": a calendar day, so no time zone moves it. */
const shortDay = (ymd) => new Date(`${ymd}T00:00:00Z`).toLocaleDateString("en-IN", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });


async function api(path, { method = "GET", body } = {}) {
  let res;
  try {
    res = await authFetch(`/api/admin${path}`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch { throw new Error("Cannot reach the server. Check your connection and try again."); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong");
  return data;
}

// ---------- photos ----------
const PHOTO_TYPES = "image/jpeg,image/png,image/webp,image/gif";
const kb = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** Phone and camera photos are often 5 to 10 MB. Shrink them in the browser first (longest side 1600 px) so the site stays fast. */
async function shrink(file, max = 1600) {
  if (file.type === "image/gif") return file;
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { return file; }
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  if (scale === 1 && file.size <= 1.5 * 1024 * 1024) return file;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale); canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d").drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const type = file.type === "image/png" ? "image/png" : "image/jpeg"; // PNG keeps see-through backgrounds
  const blob = await new Promise((r) => canvas.toBlob(r, type, 0.86));
  return blob && blob.size < file.size ? blob : file;
}

const checkType = (file) => { if (!PHOTO_TYPES.split(",").includes(file.type)) throw new Error(`${file.name}: use a JPG, PNG, WebP or GIF photo`); };

/** Saves a photo as it is. `backdrop`: it is already on the shop's backdrop. `replaces`: the photo whose perfumes should use this one instead. */
async function uploadPhoto(file, { backdrop = false, replaces = "" } = {}) {
  checkType(file);
  const body = await shrink(file);
  let res;
  try {
    res = await authFetch(`/api/admin/media?name=${encodeURIComponent(file.name)}${backdrop ? "&backdrop=1" : ""}${replaces ? `&replaces=${replaces}` : ""}`, {
      method: "POST", headers: { "Content-Type": body.type || file.type }, body,
    });
  } catch { throw new Error("Cannot reach the server. Check your connection and try again."); }
  const data = await res.json().catch(() => ({}));
  if (res.status === 413) throw new Error(`${file.name} is too large (6 MB at most)`);
  if (!res.ok) throw new Error(data.error || "Upload failed");
  return data;
}

/** Every perfume photo goes through here: its own background is swapped for the shop's, then it is saved. */
async function addPerfumePhoto(file, { onStep, replaces } = {}) {
  checkType(file);
  const { file: done, cropped } = await onBackdrop(file, onStep);
  onStep?.("Saving the photo…");
  return { ...(await uploadPhoto(done, { backdrop: true, replaces })), cropped };
}

/** A photo already in the library, as a file again. */
async function libraryFile(url, name = "photo.jpg") {
  const res = await fetch(imgUrl(url), { cache: "no-store" }).catch(() => null);
  if (!res?.ok) throw new Error(`${name} could not be loaded from the library. Try again.`);
  const blob = await res.blob();
  return new File([blob], name, { type: blob.type });
}
const inLibrary = (url) => /^\/api\/media\//.test(url || "");

const LABEL = { awaiting: "Awaiting payment", pending: "New", confirmed: "Confirmed", packed: "Packed", shipped: "Shipped", delivered: "Delivered",
  cancelled: "Cancelled", returned: "Returned", active: "Active", off: "Off", expired: "Expired", scheduled: "Scheduled", exhausted: "Fully used", unpaid: "Unpaid", paid: "Paid", refunded: "Refunded" };
const VERB = { confirmed: "Confirm order", packed: "Mark as packed", shipped: "Ship order", delivered: "Mark delivered",
  cancelled: "Cancel order", returned: "Record return" };
const STEPS = ["pending", "confirmed", "packed", "shipped", "delivered"];
const TABS = ["", ...STEPS.slice(0, 5), "cancelled", "returned", "awaiting"];
const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const when = (d) => new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const Pill = ({ s }) => <span className={`pill pill-${s}`}>{LABEL[s] || s}</span>;

function Steps({ status }) {
  if (!STEPS.includes(status)) return <Pill s={status} />;
  const at = STEPS.indexOf(status);
  return (
    <ol className="steps" aria-label="Order progress">
      {STEPS.map((s, i) => <li key={s} className={i < at ? "done" : i === at ? "now" : ""}>{LABEL[s]}</li>)}
    </ol>
  );
}

const NEXT_HINT = {
  awaiting: "Waiting for the customer to pay online. Nothing to do yet.",
  pending: "New order. Check the stock below, then confirm it. The customer gets an email at every step.",
  confirmed: "Confirmed. Pack it, then mark it as packed.",
  packed: "Packed. Hand it to the courier, then ship it with the tracking number.",
  shipped: "On its way. Mark it delivered once it arrives.",
  delivered: "Delivered. A return can still be recorded if it comes back.",
  cancelled: "Cancelled. Its stock went back on the shelf.",
  returned: "Returned.",
};
const ago = (d) => {
  const m = Math.round((Date.now() - new Date(d)) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h} hr ago`;
  const days = Math.round(h / 24); return days < 31 ? `${days} day${days === 1 ? "" : "s"} ago` : new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};
const monthYear = (d) => new Date(d).toLocaleDateString("en-IN", { month: "short", year: "numeric" });

function CopyBtn({ text, label }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="om-link" onClick={() => navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1600); })}>
      {done ? "Copied" : label}
    </button>
  );
}

/** The store's business details for the slip's letterhead, fetched once per visit to the admin. */
let bizOnce = null;
const loadBusiness = () => (bizOnce ||= api("/settings").then((s) => s.business || {}).catch(() => { bizOnce = null; return {}; }));
const slipDate = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
const spacedPhone = (digits) => `+${digits.slice(0, 2)} ${digits.slice(2, 7)} ${digits.slice(7)}`;
/** Who packs and who checks every order, printed in the slip's sign-off. */
const SLIP_PACKED_BY = "Pathan Perfumes";
const SLIP_CHECKED_BY = "Yaseen Pathan";
/** An Indian mobile number as "+91 93535 50955"; anything else is shown as it was typed. */
const slipPhone = (raw = "") => {
  const d = raw.replace(/\D/g, "");
  if (d.length === 10) return spacedPhone(`91${d}`);
  if (d.length === 12 && d.startsWith("91")) return spacedPhone(d);
  return raw;
};
/** Print the slip. The document title becomes the PDF's file name, so it names the order rather than the admin page. */
const printSlip = (orderNo) => {
  const was = document.title;
  document.title = `Packing slip ${orderNo}`;
  window.addEventListener("afterprint", () => { document.title = was; }, { once: true });
  window.print();
};

/**
 * The printed packing slip: an A4 business document that goes in the box. It is mounted straight on <body>, hidden on
 * screen, and is the only thing the print stylesheet shows. A gift order's slip leaves the prices off.
 */
function PackingSlip({ o }) {
  const [biz, setBiz] = useState({});
  useEffect(() => { let on = true; loadBusiness().then((b) => on && setBiz(b)); return () => { on = false; }; }, []);
  const units = o.items.reduce((n, i) => n + i.qty, 0);
  const gift = o.giftWrap;
  const collect = o.payment.method === "cod" && o.payment.status !== "paid";
  const phone = (biz.phone || "").trim() || spacedPhone(WHATSAPP_NUMBER);
  const name = (biz.legalName || "").trim();
  return createPortal(
    <article className="slip" aria-hidden="true">
      <header className="slip-head">
        <div className="slip-brand">
          <Mark className="slip-mark" />
          <div>
            <b className="slip-word">Pathan Perfumes</b>
            {name && name !== "Pathan Perfumes" && <span>{name}</span>}
            {biz.address && <span>{biz.address}</span>}
            <span>{[phone, biz.email, "pathanperfumes.com"].filter(Boolean).join("  ·  ")}</span>
            {biz.gstin && <span>GSTIN {biz.gstin}</span>}
          </div>
        </div>
        <div className="slip-title">
          <h1>Packing slip</h1>
          <dl>
            <div><dt>Order</dt><dd><b>{o.orderNo}</b></dd></div>
            <div><dt>Order date</dt><dd>{slipDate(o.createdAt)}</dd></div>
            <div><dt>Delivery</dt><dd>{o.delivery === "express" ? "Express" : "Standard"}</dd></div>
            {o.courier && <div><dt>Courier</dt><dd>{o.courier}{o.trackingNo ? `, ${o.trackingNo}` : ""}</dd></div>}
          </dl>
        </div>
      </header>

      <section className="slip-parties">
        <div className="slip-to">
          <h2>Ship to</h2>
          <p className="slip-name">{o.customer.name}</p>
          <address>{o.address.line1}<br />{o.address.city}, {o.address.state}<br /><b>{o.address.pincode}</b></address>
          <p>Phone {slipPhone(o.customer.phone)}</p>
        </div>
        <div className={`slip-pay${collect ? " is-collect" : ""}`}>
          <h2>Payment</h2>
          {collect ? <>
            <p className="slip-pay-big">Collect {inr(o.total)}</p>
            <p>Cash on delivery. Collect this amount when handing over the parcel.</p>
          </> : <>
            <p className="slip-pay-big">Prepaid</p>
            <p>{o.payment.method === "cod" ? "Cash on delivery, already paid." : "Paid online."} Nothing to collect.</p>
          </>}
        </div>
      </section>

      <table className="slip-items">
        <thead>
          <tr>
            <th scope="col" className="slip-n">#</th>
            <th scope="col">Item</th>
            <th scope="col">SKU</th>
            <th scope="col" className="slip-r">Size</th>
            <th scope="col" className="slip-r">Qty</th>
            {!gift && <><th scope="col" className="slip-r">Unit price</th><th scope="col" className="slip-r">Amount</th></>}
            <th scope="col" className="slip-c">Packed</th>
          </tr>
        </thead>
        <tbody>
          {o.items.map((i, n) => (
            <tr key={i.sku}>
              <td className="slip-n">{n + 1}</td>
              <td><b>{i.name}</b></td>
              <td className="slip-sku">{i.sku}</td>
              <td className="slip-r">{i.sizeMl} ml</td>
              <td className="slip-r"><b>{i.qty}</b></td>
              {!gift && <><td className="slip-r">{inr(i.unitPrice)}</td><td className="slip-r">{inr(i.unitPrice * i.qty)}</td></>}
              <td className="slip-c"><span className="slip-box" /></td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr><td colSpan={4} className="slip-r">Total bottles</td><td className="slip-r"><b>{units}</b></td>{!gift && <td colSpan={2} />}<td /></tr>
        </tfoot>
      </table>

      <div className="slip-lower">
        {gift ? (
          <section className="slip-card">
            <h2>Gift wrap and card</h2>
            <p className="slip-quote">{o.giftNote ? `“${o.giftNote}”` : "No message. Wrap with a blank card."}</p>
            <small>This is a gift, so the prices are left off.</small>
          </section>
        ) : <div />}
        {!gift && (
          <dl className="slip-sum">
            <div><dt>Subtotal</dt><dd>{inr(o.subtotal)}</dd></div>
            {o.discount > 0 && <div><dt>Discount{o.couponCode ? ` (${o.couponCode})` : ""}</dt><dd>−{inr(o.discount)}</dd></div>}
            {o.points.used > 0 && <div><dt>{pts(o.points.used)} used</dt><dd>−{inr(o.points.used)}</dd></div>}
            <div><dt>{o.delivery === "express" ? "Express delivery" : "Delivery"}</dt><dd>{o.shippingFee ? inr(o.shippingFee) : "Free"}</dd></div>
            <div className="slip-total"><dt>Total</dt><dd>{inr(o.total)}</dd></div>
          </dl>
        )}
      </div>

      <section className="slip-sign">
        <div><b>{SLIP_PACKED_BY}</b><span>Packed by</span></div>
        <div><b>{SLIP_CHECKED_BY}</b><span>Checked by</span></div>
        <div><b>{slipDate(new Date())}</b><span>Date</span></div>
      </section>

      <footer className="slip-foot">
        <p><b>Thank you for shopping with Pathan Perfumes.</b> Questions about this order? Message us on WhatsApp at {spacedPhone(WHATSAPP_NUMBER)} with your order number, {o.orderNo}.</p>
      </footer>
    </article>,
    document.body,
  );
}

/** What this order does to the customer's points, so the owner can answer when they ask. Nothing for a deleted account, whose points are gone. */
function pointsNote(o) {
  const { used, earn } = o.points;
  if (!o.hasAccount) return "";
  if (o.status === "cancelled" || o.status === "returned") return used > 0 ? `The ${pts(used)} went back to the customer.` : "";
  if (o.status === "awaiting" || !(earn > 0)) return "";
  return o.status === "delivered" ? `Brought the customer ${pts(earn)}.` : `Brings the customer ${pts(earn)} when you mark it delivered.`;
}

/** One order, in a window over the list: everything needed to act on it, and the arrows step through the list. */
function Detail({ id, ids = [], onPick, onClose, onChanged }) {
  const ref = useRef(null);
  const [o, setO] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(null);
  useDialog(ref, onClose);

  useEffect(() => {
    setO(null); setForm(null); setErr("");
    api(`/orders/${id}`).then(setO).catch((e) => setErr(e.message));
    ref.current?.querySelector(".om-scroll")?.scrollTo(0, 0);
  }, [id]);

  const at = ids.indexOf(id);
  const prev = at > 0 ? ids[at - 1] : null, next = at >= 0 && at < ids.length - 1 ? ids[at + 1] : null;
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest("input, textarea, select")) return;
      if (e.key === "ArrowLeft" && prev) onPick(prev);
      if (e.key === "ArrowRight" && next) onPick(next);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [prev, next, onPick]);

  const run = async (path, body) => {
    setBusy(true); setErr("");
    try { setO(await api(path, { method: "PATCH", body })); setForm(null); onChanged(); }
    catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const send = (body) => run(`/orders/${id}/status`, body);
  const choose = (to) => (["shipped", "cancelled", "returned"].includes(to) ? setForm({ to, courier: "", trackingNo: "", expectedDelivery: "", note: "" }) : send({ to }));
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const units = o ? o.items.reduce((n, i) => n + i.qty, 0) : 0;
  const address = o ? `${o.customer.name}\n${o.address.line1}\n${o.address.city}, ${o.address.state} ${o.address.pincode}\n${o.customer.phone}` : "";
  const phoneDigits = o ? o.customer.phone.replace(/\D/g, "") : "";
  const waText = o ? encodeURIComponent(`Hello ${o.customer.name.split(" ")[0]}, this is Pathan Perfumes about your order ${o.orderNo}.`) : "";
  const h = o?.customerHistory;

  return (
    <div className="om-scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="om" ref={ref} role="dialog" aria-modal="true" aria-labelledby="om-title">
        <header className="om-head">
          <div className="om-id">
            <h2 id="om-title">{o ? o.orderNo : "Order"}</h2>
            {o && <Pill s={o.status} />}
            {o && <p>Placed {when(o.createdAt)} · {ago(o.createdAt)}</p>}
          </div>
          <div className="om-tools om-noprint">
            {ids.length > 1 && at >= 0 && <>
              <button type="button" className="om-icon" disabled={!prev} onClick={() => onPick(prev)} aria-label="Previous order" title="Previous order (←)"><Icon name="prev" size={18} /></button>
              <span className="om-pos">{at + 1} of {ids.length}</span>
              <button type="button" className="om-icon" disabled={!next} onClick={() => onPick(next)} aria-label="Next order" title="Next order (→)"><Icon name="next" size={18} /></button>
            </>}
            {o && <button type="button" className="btn btn-outline om-print" onClick={() => printSlip(o.orderNo)} title="Print an A4 packing slip for the box">Print packing slip</button>}
            <button type="button" className="om-icon xbtn" onClick={onClose} aria-label="Close order"><Icon name="close" size={18} /></button>
          </div>
        </header>

        {o && <PackingSlip o={o} />}
        <div className="om-scroll">
          {!o ? <p className="om-wait">{err || "Loading order…"}</p> : (<>
            <section className="om-flow">
              {STEPS.includes(o.status) && <Steps status={o.status} />}
              <p className="om-hint">{o.status === "pending" && o.items.some((i) => i.manualConfirm)
                ? "Waiting for you: this order has a perfume you confirm yourself (marked below). Check it, then confirm. The customer gets an email at every step."
                : NEXT_HINT[o.status]}</p>
              {err && <p className="adm-err" role="alert">{err}</p>}
              {form ? (
                <form className="adm-form om-noprint" onSubmit={(e) => { e.preventDefault(); send(form); }}>
                  <b className="om-form-t">{VERB[form.to]}</b>
                  {form.to === "shipped" && (<div className="om-three">
                    <label>Courier<input required data-autofocus value={form.courier} onChange={set("courier")} placeholder="e.g. Delhivery" /></label>
                    <label>Tracking number<input required value={form.trackingNo} onChange={set("trackingNo")} /></label>
                    <label>Expected delivery<input required type="date" value={form.expectedDelivery} onChange={set("expectedDelivery")} min={indiaDay(0)} max={indiaDay(60)} /></label>
                  </div>)}
                  {form.to === "shipped" && <small className="muted">The customer sees these on the site, in My orders and in the shipped email.</small>}
                  {form.to !== "shipped" && <label>Reason<input required value={form.note} onChange={set("note")} placeholder="Shown in the order history and the customer’s email" /></label>}
                  <div className="adm-row">
                    <button className={`btn ${["cancelled", "returned"].includes(form.to) ? "btn-danger" : "btn-dark"}`} disabled={busy}>{busy ? "Saving…" : VERB[form.to]}</button>
                    <button className="btn btn-outline" type="button" onClick={() => setForm(null)}>Back</button>
                  </div>
                </form>
              ) : o.nextStatuses.length > 0 && (
                <div className="adm-row om-noprint">
                  {o.nextStatuses.map((to) => (
                    <button key={to} disabled={busy} onClick={() => choose(to)}
                      className={`btn ${["cancelled", "returned"].includes(to) ? "btn-outline om-quiet" : "btn-dark"}`}>{VERB[to]}</button>
                  ))}
                </div>
              )}
            </section>

            <div className="om-grid">
              <div className="om-main">
                <section className="om-card">
                  <h3 className="om-k">Items <span>{units} {units === 1 ? "bottle" : "bottles"}</span></h3>
                  <ul className="om-items">
                    {o.items.map((i) => {
                      return (
                        <li key={i.sku}>
                          <span className="om-thumb">{i.image ? <img src={imgUrl(i.image)} alt="" loading="lazy" /> : <Mark className="om-thumb-mark" />}</span>
                          <span className="om-what"><b>{i.name}</b><small>{i.sizeMl} ml · {i.sku}</small>
                            {i.manualConfirm && <span className="pill pill-manual">You confirm this perfume</span>}
                            <small className={i.stockNow === null ? "" : i.stockNow <= 5 ? "om-low" : "om-ok"}>
                              {i.stockNow === null ? "No longer in the catalog" : `${i.stockNow} left on the shelf`}</small></span>
                          <span className="om-qty">{inr(i.unitPrice)} × {i.qty}</span>
                          <b className="om-amt">{inr(i.unitPrice * i.qty)}</b>
                        </li>
                      );
                    })}
                  </ul>
                  <dl className="om-sum">
                    <div><dt>Subtotal</dt><dd>{inr(o.subtotal)}</dd></div>
                    {o.discount > 0 && <div><dt>Discount{o.couponCode && <code>{o.couponCode}</code>}</dt><dd>−{inr(o.discount)}</dd></div>}
                    {o.points.used > 0 && <div><dt>{pts(o.points.used)} used</dt><dd>−{inr(o.points.used)}</dd></div>}
                    <div><dt>{o.delivery === "express" ? "Express delivery" : "Delivery"}</dt><dd>{o.shippingFee ? inr(o.shippingFee) : "Free"}</dd></div>
                    {o.giftWrap && <div><dt>Gift wrapping</dt><dd>{inr(o.giftFee)}</dd></div>}
                    <div className="om-total"><dt>Total</dt><dd>{inr(o.total)}</dd></div>
                  </dl>
                  {pointsNote(o) && <p className="om-pts om-noprint"><Icon name="drop" size={16} />{pointsNote(o)}</p>}
                </section>

                {o.giftWrap && (
                  <section className="om-card om-gift">
                    <h3 className="om-k"><Icon name="gift" size={16} />Gift wrap and card</h3>
                    <p className="adm-quote">{o.giftNote ? `“${o.giftNote}”` : "No message. Wrap it with a blank card."}</p>
                  </section>
                )}

                <section className="om-card om-noprint">
                  <h3 className="om-k">History</h3>
                  <ol className="om-log">
                    {o.events.map((e, i) => (
                      <li key={i}><b>{e.from === e.to ? "Note" : LABEL[e.to]}</b><span>{when(e.at)}{e.by ? ` · ${e.by}` : ""}</span>{e.note && <small>{e.note}</small>}</li>
                    ))}
                  </ol>
                </section>
              </div>

              <aside className="om-side">
                <section className="om-card">
                  <h3 className="om-k">Customer</h3>
                  <p className="om-name">{o.customer.name}</p>
                  <p className="om-contact"><a href={`tel:${o.customer.phone}`}>{o.customer.phone}</a>{o.customer.email && <a href={`mailto:${o.customer.email}`}>{o.customer.email}</a>}</p>
                  <div className="om-acts om-noprint">
                    <a className="btn btn-outline" href={`https://wa.me/${phoneDigits}?text=${waText}`} target="_blank" rel="noreferrer"><Icon name="whatsapp" size={16} />WhatsApp</a>
                    <a className="btn btn-outline" href={`tel:${o.customer.phone}`}>Call</a>
                  </div>
                  {h && (
                    <div className="om-hist om-noprint">
                      <p>{h.orders <= 1 ? <><b>First order</b> from this customer.</> : <><b>{h.orders} orders</b> since {monthYear(h.firstOrderAt)} · {inr(h.spent)} spent</>}
                        {!o.hasAccount && <small>Their account has since been deleted.</small>}</p>
                      {h.recent.length > 0 && (
                        <ul>
                          {h.recent.map((r) => (
                            <li key={r.id}><button type="button" onClick={() => onPick(r.id)}><span>{r.orderNo}<small>{when(r.createdAt)}</small></span><Pill s={r.status} /><b>{inr(r.total)}</b></button></li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </section>

                <section className="om-card">
                  <h3 className="om-k">Deliver to</h3>
                  <address className="om-addr">{o.address.line1}<br />{o.address.city}, {o.address.state}<br /><b>{o.address.pincode}</b></address>
                  <div className="om-acts om-noprint">
                    <CopyBtn text={address} label="Copy address" />
                    <a className="om-link" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${o.address.line1}, ${o.address.city}, ${o.address.state} ${o.address.pincode}`)}`} target="_blank" rel="noreferrer">Open in Maps</a>
                  </div>
                  <div className="adm-flags">
                    <span className={`pill ${o.delivery === "express" ? "pill-express" : "pill-std"}`}>{o.delivery === "express" ? "Express delivery" : "Standard delivery"}</span>
                    {o.giftWrap && <span className="pill pill-gift"><Icon name="gift" size={14} />Gift wrap</span>}
                  </div>
                  {o.courier && (
                    <dl className="om-ship">
                      <div><dt>Courier</dt><dd>{o.courier}</dd></div>
                      <div><dt>Tracking</dt><dd>{o.trackingNo} <CopyBtn text={o.trackingNo} label="Copy" /></dd></div>
                      {o.expectedDelivery && <div><dt>Expected</dt><dd>{shortDay(o.expectedDelivery)}</dd></div>}
                    </dl>
                  )}
                </section>

                <section className="om-card">
                  <h3 className="om-k">Payment</h3>
                  <div className="om-pay"><span>{o.payment.method === "cod" ? "Cash on delivery" : "Paid online (Razorpay)"}</span><Pill s={o.payment.status} /></div>
                  {o.payment.method === "cod" && o.payment.status === "unpaid" && !["cancelled", "returned"].includes(o.status) &&
                    <p className="om-note">Collect <b>{inr(o.total)}</b> on delivery. It is marked paid automatically when you mark the order delivered.</p>}
                  {o.status === "awaiting" && <p className="om-note">Not paid yet. If no payment arrives in time, the order is cancelled and its stock released.</p>}
                  {(o.payment.razorpayPaymentId || o.payment.razorpayOrderId) && (
                    <dl className="om-ship">
                      {o.payment.razorpayPaymentId && <div><dt>Payment ID</dt><dd><code>{o.payment.razorpayPaymentId}</code></dd></div>}
                      {o.payment.razorpayOrderId && <div><dt>Razorpay order</dt><dd><code>{o.payment.razorpayOrderId}</code></dd></div>}
                      {o.payment.paidAt && <div><dt>Paid</dt><dd>{when(o.payment.paidAt)}</dd></div>}
                    </dl>
                  )}
                  <div className="adm-row om-noprint">
                    {o.payment.status === "unpaid" && !["awaiting", "cancelled", "returned"].includes(o.status) &&
                      <button className="btn btn-outline" disabled={busy} onClick={() => run(`/orders/${id}/payment`, { to: "paid" })}>Mark as paid</button>}
                    {o.payment.status === "paid" && ["cancelled", "returned"].includes(o.status) &&
                      <button className="btn btn-outline" disabled={busy} onClick={() => run(`/orders/${id}/payment`, { to: "refunded" })}>Record refund</button>}
                  </div>
                </section>
              </aside>
            </div>
          </>)}
        </div>
      </div>
    </div>
  );
}

function Orders() {
  const [stats, setStats] = useState(null);
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, pages: 1 });
  const [sel, setSel] = useState(null);
  const [err, setErr] = useState("");

  const load = useCallback(() => {
    const p = new URLSearchParams({ page, limit: 15, ...(status && { status }), ...(q && { q }) });
    api(`/orders?${p}`).then((d) => { setData(d); setErr(""); }).catch((e) => setErr(e.message));
    api("/stats").then(setStats).catch(() => {});
  }, [status, q, page]);
  useEffect(() => { const t = setTimeout(load, q ? 250 : 0); return () => clearTimeout(t); }, [load]);

  const queue = [["pending", "To confirm"], ["confirmed", "To pack"], ["packed", "To ship"]];
  const pick = (s) => { setStatus(s); setPage(1); };

  return (
    <>
      <header className="adm-head"><h1>Orders</h1>
        <input type="search" aria-label="Search orders" placeholder="Order number, name, phone or tracking" value={q}
          onChange={(e) => { setQ(e.target.value); setPage(1); }} /></header>

      <div className="queue">
        {queue.map(([s, l]) => (
          <button key={s} type="button" onClick={() => pick(s)} className={status === s ? "on" : ""}>
            <b>{stats ? stats.byStatus[s] : "–"}</b><span>{l}</span></button>
        ))}
        <div><b>{stats ? inr(stats.revenue30d) : "–"}</b><span>Sales, last 30 days{stats ? ` (${stats.orders30d} orders)` : ""}</span></div>
      </div>

      <div className="tabs" role="tablist">
        {TABS.map((s) => (
          <button key={s || "all"} role="tab" aria-selected={status === s} className={status === s ? "on" : ""} onClick={() => pick(s)}>
            {s ? LABEL[s] : "All"}{stats && s ? ` ${stats.byStatus[s]}` : ""}</button>
        ))}
      </div>

      {err && <p className="adm-err" role="alert">{err}</p>}
      <div className="table-wrap">
        <table>
          <thead><tr><th>Order</th><th>Customer</th><th className="hide-sm">Items</th><th>Total</th><th className="hide-sm">Payment</th><th>Status</th><th className="hide-sm">Placed</th></tr></thead>
          <tbody>
            {data.items.map((o) => (
              <tr key={o.id} tabIndex={0} className={sel === o.id ? "on" : ""} onClick={() => setSel(o.id)}
                onKeyDown={(e) => e.key === "Enter" && setSel(o.id)}>
                <td><b>{o.orderNo}</b></td><td>{o.customer.name}<small>{o.address.city}</small></td>
                <td className="hide-sm clip">{o.summary}</td><td>{inr(o.total)}</td>
                <td className="hide-sm"><Pill s={o.payment.status} /></td><td><Pill s={o.status} /></td>
                <td className="hide-sm">{when(o.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!data.items.length && !err && <p className="empty">{status || q ? "No orders match. Clear the search or pick All." : "No orders yet. They appear here as soon as customers check out."}</p>}
      </div>

      <div className="pager">
        <button className="btn btn-outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
        <span>Page {data.page} of {data.pages} · {data.total} orders</span>
        <button className="btn btn-outline" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</button>
      </div>

      {sel && <Detail id={sel} ids={data.items.map((o) => o.id)} onPick={setSel} onClose={() => setSel(null)} onChanged={load} />}
    </>
  );
}

// ---------- sales: a line chart of money taken in or coupon discounts given, per week, month or year ----------
const SALES_RANGES = [["week", "Weeks"], ["month", "Months"], ["year", "Years"]];
const SALES_METRICS = [["sales", "Sales"], ["offers", "Offers"], ["returns", "Returns"]];
/** The figure each view plots: money taken in, coupon discounts given, or the value of orders returned. */
const METRIC_FIELD = { sales: "sales", offers: "discount", returns: "returned" };
const RANGE_WORDS = { week: ["the last 12 weeks", "This week"], month: ["the last 12 months", "This month"], year: ["", "This year"] };
/** Rupees the Indian way for an axis: ₹850, ₹12k, ₹1.5L, ₹2Cr. */
const inrShort = (n) => {
  const t = (v, u) => `₹${Number(v.toFixed(v < 10 ? 1 : 0))}${u}`;
  return n >= 1e7 ? t(n / 1e7, "Cr") : n >= 1e5 ? t(n / 1e5, "L") : n >= 1e3 ? t(n / 1e3, "k") : `₹${Math.round(n)}`;
};
/** A round top for the axis and its step, so the grid lines land on whole numbers. */
const niceScale = (max) => {
  if (max <= 0) return { top: 1000, step: 250 };
  const raw = max / 4, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
  return { top: Math.ceil(max / step) * step, step };
};
const plural = (n, one, many = `${one}s`) => `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;

/** The line, with a light grid, the axis in short rupees, and a crosshair and tooltip on hover or keyboard focus. */
function SalesChart({ buckets, metric, range }) {
  const wrap = useRef(null);
  const [w, setW] = useState(760);
  const [hover, setHover] = useState(null);
  useEffect(() => {
    const el = wrap.current; if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  const value = (b) => b[METRIC_FIELD[metric]];
  const H = 280, padL = 52, padR = 8, padT = 12, padB = 30;
  const { top, step } = niceScale(Math.max(...buckets.map(value)));
  const plotW = w - padL - padR, plotH = H - padT - padB;
  const band = plotW / buckets.length;
  const y = (v) => padT + plotH - (v / top) * plotH;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const pts = buckets.map((b, i) => [padL + band * i + band / 2, y(value(b))]);
  const line = (list) => list.map(([px, py], i) => `${i ? "L" : "M"}${px} ${py}`).join("");
  const running = buckets[buckets.length - 1]?.current && pts.length > 1;
  const done = running ? pts.slice(0, -1) : pts, open = running ? pts.slice(-2) : [];
  // Every label fits on wide screens; on narrow ones every other month or week is left off.
  const every = band < 34 ? 3 : band < 52 ? 2 : 1;
  const now = RANGE_WORDS[range][1];
  const tip = hover !== null && buckets[hover];
  const words = (b) => (metric === "sales" ? `${inr(b.sales)} from ${plural(b.orders, "order")}`
    : metric === "offers" ? `${inr(b.discount)} off on ${plural(b.offerOrders, "order")}`
    : `${plural(b.returns, "order")} returned, worth ${inr(b.returned)}`);
  return (
    <div className="sl-chart" ref={wrap}>
      <svg width={w} height={H} role="img" aria-label={`${{ sales: "Sales", offers: "Coupon discounts", returns: "Returned orders" }[metric]} per ${range}. The table below has the figures.`}>
        {ticks.map((t) => (
          <g key={t} className="sl-grid">
            <line x1={padL} x2={w - padR} y1={y(t)} y2={y(t)} />
            <text x={padL - 10} y={y(t)} dy="0.32em" textAnchor="end">{inrShort(t)}</text>
          </g>
        ))}
        <line className="sl-base" x1={padL} x2={w - padR} y1={padT + plotH} y2={padT + plotH} />
        {/* The area and the line: solid through finished periods, dashed into the one still running. */}
        <path className="sl-area" d={`${line(pts)}L${pts[pts.length - 1][0]} ${padT + plotH}L${pts[0][0]} ${padT + plotH}Z`} />
        <path className="sl-line" d={line(done)} />
        {open.length > 1 && <path className="sl-line is-now" d={line(open)} />}
        {tip && <line className="sl-cross" x1={pts[hover][0]} x2={pts[hover][0]} y1={padT} y2={padT + plotH} />}
        {buckets.map((b, i) => {
          const [cx, cy] = pts[i];
          return (
            <g key={b.key} className={`sl-pt${b.current ? " is-now" : ""}${hover === i ? " is-on" : ""}`} tabIndex={0}
              aria-label={`${b.long}${b.current ? ", so far" : ""}: ${words(b)}`}
              onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}>
              <rect className="sl-hit" x={padL + band * i} y={padT} width={band} height={plotH + padB} />
              <circle cx={cx} cy={cy} r={hover === i ? 5.5 : 4} />
              {(i % every === (buckets.length - 1) % every || b.current) && (
                <text className="sl-x" x={cx} y={H - 8} textAnchor="middle">{b.current && every > 1 ? now : b.label}</text>
              )}
            </g>
          );
        })}
      </svg>
      {tip && (
        <div className="sl-tip" role="presentation" style={{ left: Math.min(Math.max(padL + band * hover + band / 2, 90), w - 90), top: Math.max(0, y(value(tip)) - 10) }}>
          <b>{tip.long}{tip.current ? " (so far)" : ""}</b>
          <span>{words(tip)}</span>
          {metric !== "sales" && tip.sales > 0 && <small>{inr(tip.sales)} in sales that {range}</small>}
        </div>
      )}
    </div>
  );
}

/** A row of joined buttons where one choice is on, like a physical switch. */
function Seg({ label, options, value, onPick }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map(([k, t]) => <button key={k} type="button" role="radio" aria-checked={value === k} className={value === k ? "on" : ""} onClick={() => onPick(k)}>{t}</button>)}
    </div>
  );
}

function Sales() {
  const [range, setRange] = useState("month");
  const [metric, setMetric] = useState("sales");
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    let on = true;
    setErr("");
    api(`/sales?range=${range}`).then((d) => on && setData(d)).catch((e) => on && setErr(e.message));
    return () => { on = false; };
  }, [range]);

  const b = data?.range === range ? data.buckets : null;
  const sum = (k) => (b ? b.reduce((n, x) => n + x[k], 0) : 0);
  const sales = sum("sales"), orders = sum("orders"), discount = sum("discount"), offerOrders = sum("offerOrders"), returned = sum("returned"), returnCount = sum("returns");
  const span = range === "year" && b ? (b.length > 1 ? `${b[0].label} to ${b[b.length - 1].label}` : b[0].label) : RANGE_WORDS[range][0];
  const value = (x) => x[METRIC_FIELD[metric]];
  const best = b && b.reduce((m, x) => (value(x) > value(m) ? x : m), b[0]);
  const coupons = data?.range === range ? data.coupons : [];
  const returnsList = data?.range === range ? data.returns || [] : [];

  return (
    <>
      <header className="adm-head">
        <h1>Sales</h1>
        <div className="sl-ctrl">
          <Seg label="Show" options={SALES_METRICS} value={metric} onPick={setMetric} />
          <Seg label="Group by" options={SALES_RANGES} value={range} onPick={setRange} />
        </div>
      </header>

      {err && <p className="adm-err" role="alert">{err}</p>}
      <section className="sl-card" aria-busy={!b}>
        {!b ? <p className="sl-wait">{err ? "The figures could not be loaded." : "Adding up your orders…"}</p> : (<>
          <div className="sl-sum">
            {metric === "sales" ? (
              <p><b>{inr(sales)}</b> from {plural(orders, "order")}{span ? ` in ${span}` : ""}{orders > 0 && <span>{inr(Math.round(sales / orders))} an order on average</span>}</p>
            ) : metric === "offers" ? (
              <p><b>{inr(discount)}</b> given off with coupons on {plural(offerOrders, "order")}{span ? ` in ${span}` : ""}{sales > 0 && discount > 0 && <span>{(discount / (sales + discount) * 100).toFixed(1)}% of the value before discounts</span>}</p>
            ) : (
              <p><b>{inr(returned)}</b> in {plural(returnCount, "returned order")}{span ? ` in ${span}` : ""}{returnCount > 0 && <span>about {(returnCount / (orders + returnCount) * 100).toFixed(1)}% of orders</span>}</p>
            )}
            {best && value(best) > 0 && b.filter((x) => value(x) > 0).length > 1 && <small>{metric === "returns" ? "Most returned" : "Best"} {range}: {best.long}, {inr(value(best))}</small>}
          </div>
          {sum(METRIC_FIELD[metric]) === 0
            ? <p className="sl-empty">{{
              sales: `No sales ${span ? `in ${span}` : "yet"}. Orders count here once they are placed, and drop out if cancelled or returned.`,
              offers: `No coupon discounts ${span ? `in ${span}` : "yet"}. Create a code under Coupons and share it with customers.`,
              returns: `No returns ${span ? `in ${span}` : "yet"}. An order counts here on the day you mark it returned.`,
            }[metric]}</p>
            : <SalesChart buckets={b} metric={metric} range={range} />}
          <p className="sl-key"><i aria-hidden="true" />Dashed end: the {range} still running. {metric === "returns" ? "A return counts on the day the order was marked returned." : "Sales count orders placed, except cancelled, returned and unpaid online orders."}</p>
          <details className="sl-table">
            <summary>View as table <Icon name="chevron" size={16} /></summary>
            <div className="table-wrap">
              <table>
                <thead><tr><th>{range === "week" ? "Week starting" : range === "month" ? "Month" : "Year"}</th><th className="num">Sales</th><th className="num">Orders</th><th className="num">Coupon discounts</th><th className="num">Orders with a coupon</th><th className="num">Returned</th><th className="num">Returns</th></tr></thead>
                <tbody>
                  {[...b].reverse().map((x) => (
                    <tr key={x.key}><td>{x.long}{x.current && <small>so far</small>}</td><td className="num">{inr(x.sales)}</td><td className="num">{x.orders}</td><td className="num">{x.discount ? `−${inr(x.discount)}` : "–"}</td><td className="num">{x.offerOrders || "–"}</td><td className="num">{x.returned ? inr(x.returned) : "–"}</td><td className="num">{x.returns || "–"}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>)}
      </section>

      {metric === "returns" && b && (
        <section className="sl-card">
          <h3 className="om-k">Returned orders{span ? ` in ${span}` : ""}</h3>
          {returnsList.length === 0 ? <p className="muted">No order was returned in this time.</p> : (
            <ul className="sl-codes sl-returns">
              {returnsList.map((r) => (
                <li key={r.id}>
                  <code>{r.orderNo}</code>
                  <span>{new Date(r.at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}{r.reason ? ` · ${r.reason}` : ""}{r.refunded ? " · Refunded" : ""}</span>
                  <b>{inr(r.total)}</b>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {metric === "offers" && b && (
        <section className="sl-card">
          <h3 className="om-k">Coupons used{span ? ` in ${span}` : ""}</h3>
          {coupons.length === 0 ? <p className="muted">No coupon was used in this time.</p> : (
            <ul className="sl-codes">
              {coupons.map((c) => (
                <li key={c.code}>
                  <code>{c.code}</code>
                  <span>{plural(c.uses, "order")} · {inr(c.sales)} in sales</span>
                  <b>−{inr(c.discount)}</b>
                  <i aria-hidden="true"><em style={{ width: `${(c.discount / coupons[0].discount) * 100}%` }} /></i>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  );
}

// ---------- visitors ----------
const VISIT_RANGES = [[7, "7 days"], [30, "30 days"], [90, "90 days"]];
/** Each step towards an order: its name, and what to look at when most visits end just before it. */
const VISIT_STEPS = {
  visit: ["Came to the store"],
  perfume: ["Looked at a perfume", "They leave before opening a perfume. Look at the top of your homepage: the first banner, and the perfumes shown first."],
  bag: ["Put one in the bag", "They look at a perfume and go no further. Look at its price, its photo, the sizes in stock and its reviews."],
  checkout: ["Opened checkout", "They fill a bag and stop. Look at the delivery charge and how far the bag is from free delivery."],
  details: ["Signed in", "They stop when checkout asks them to sign in. Try it yourself with a new number or email and see that the code arrives quickly."],
  pay: ["Pressed Place order", "They sign in but do not finish the address form. Try it on a phone, and look at the total they see there."],
  order: ["Ordered", "They press Place order but no order is made. Look for payments that failed or were cancelled."],
};
const FEW_VISITS = 20; // below this, one person more or less changes the answer
const VISIT_SOURCES = { direct: "Typed in, or a link that does not say", google: "Google", bing: "Bing", duckduckgo: "DuckDuckGo", instagram: "Instagram", facebook: "Facebook", whatsapp: "WhatsApp", youtube: "YouTube", website: "Another website" };
const sourceName = (k) => VISIT_SOURCES[k] || k.replace(/[-_]+/g, " ").replace(/^./, (c) => c.toUpperCase());
const share = (n, of) => (of ? `${n && n / of < 0.1 ? (n / of * 100).toFixed(1) : Math.round(n / of * 100)}%` : "0%");

/** Names with a count and a bar each, longest first, against the first one. */
function CountBars({ rows }) {
  const top = Math.max(1, ...rows.map((r) => r.n));
  return (
    <ul className="sl-codes vs-list">
      {rows.map((r) => (
        <li key={r.key}>
          <b>{r.name}</b><span>{r.more}</span><b>{r.n.toLocaleString("en-IN")}</b>
          <i aria-hidden="true"><em style={{ width: `${(r.n / top) * 100}%` }} /></i>
        </li>
      ))}
    </ul>
  );
}

function Visitors() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    let on = true;
    setErr("");
    api(`/visits?days=${days}`).then((d) => on && setData(d)).catch((e) => on && setErr(e.message));
    return () => { on = false; };
  }, [days]);

  const d = data?.days === days ? data : null;
  const steps = d ? d.steps.map((s, i) => ({ ...s, name: VISIT_STEPS[s.key][0], lost: i ? d.steps[i - 1].n - s.n : 0, from: i ? d.steps[i - 1].n : 0 })) : [];
  const total = steps[0]?.n || 0, orders = steps[steps.length - 1]?.n || 0;
  // Where the most visits end. It is a count, not a share: that is where there is the most to win back.
  const worst = total >= FEW_VISITS ? steps.reduce((m, s) => (s.lost > (m?.lost || 0) ? s : m), null) : null;
  const ordered = (n) => (n ? plural(n, "order") : "no orders");

  return (
    <>
      <header className="adm-head">
        <h1>Visitors</h1>
        <div className="sl-ctrl"><Seg label="Show the last" options={VISIT_RANGES} value={days} onPick={setDays} /></div>
      </header>

      {err && <p className="adm-err" role="alert">{err}</p>}
      <section className="sl-card" aria-busy={!d}>
        {!d ? <p className="sl-wait">{err ? "The figures could not be loaded." : "Counting your visitors…"}</p>
          : total === 0 ? <p className="sl-empty">{d.since ? `No visits in the last ${days} days.` : "No visits counted yet. They show here as soon as customers open your store. Your own visits are left out."}</p> : (<>
            <div className="sl-sum">
              <p><b>{total.toLocaleString("en-IN")}</b> {total === 1 ? "visit" : "visits"} in the last {days} days<span>{ordered(orders)}{orders ? ` (${share(orders, total)})` : ""}</span></p>
            </div>
            <ol className="vs-steps">
              {steps.map((s) => (
                <li key={s.key} className={s === worst ? "is-worst" : undefined}>
                  <span className="vs-name">{s.name}</span>
                  <span className="vs-bar">{s.n > 0 && <i aria-hidden="true" style={{ width: `${(s.n / total) * 100}%` }} />}<b>{s.n.toLocaleString("en-IN")}</b></span>
                  <span className="vs-lost">{s.lost > 0 ? `${s.lost.toLocaleString("en-IN")} left before this (${share(s.lost, s.from)})` : ""}</span>
                </li>
              ))}
            </ol>
            {worst ? <p className="vs-hint"><b>Most visits end before “{worst.name}”.</b> {VISIT_STEPS[worst.key][1]}</p>
              : total < FEW_VISITS && <p className="vs-hint"><b>Too few visits to judge yet.</b> Once there are {FEW_VISITS} or more, this shows where most of them end.</p>}
          </>)}
      </section>

      {total > 0 && (
        <div className="vs-pair">
          <section className="sl-card">
            <h3 className="om-k">Where they came from</h3>
            <CountBars rows={d.sources.map((s) => ({ key: s.key, name: sourceName(s.key), n: s.visits, more: ordered(s.orders) }))} />
            <p className="vs-note">{d.onPerfume ? `${plural(d.onPerfume, "visit")} began on a perfume’s own page, from a search or a shared link.` : "No visit has begun on a perfume’s own page yet. Google needs some weeks to find them."} Apps such as Instagram often do not say where a visitor came from. End a link you post with <code>?utm_source=instagram</code> and it is counted by that name.</p>
            <h3 className="om-k">What they used</h3>
            <CountBars rows={d.devices.map((x) => ({ key: x.key, name: x.key === "computer" ? "Computer" : "Phone", n: x.visits, more: ordered(x.orders) }))} />
          </section>
          <section className="sl-card">
            <h3 className="om-k">Perfumes they looked at</h3>
            {d.perfumes.length === 0 ? <p className="muted">Nobody has opened a perfume in this time.</p>
              : <CountBars rows={d.perfumes.map((p) => ({ key: p.id, n: p.looked, more: p.added ? `${p.added.toLocaleString("en-IN")} put it in the bag` : "none put it in the bag",
                name: p.live ? <a href={`/perfume/${p.slug}`} target="_blank" rel="noreferrer">{p.name}</a> : `${p.name} (hidden)` }))} />}
          </section>
        </div>
      )}
      {d?.since && <p className="vs-foot">Counting since {new Date(d.since).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "long", year: "numeric" })}. A visit ends after half an hour away. No names or addresses are kept, and any browser an admin has signed in on is left out.</p>}
    </>
  );
}

const CATS = ["men", "women", "unisex", "attar", "gift-set"];
/** Names a size's row while the form is open, so the default size stays on it when its ml is retyped or another row goes. */
let lastKey = 0;
const newKey = () => `new${++lastKey}`;
const blankForm = (sectionId = "") => ({ name: "", brand: "", category: "unisex", sectionId, description: "", image: "", top: "", heart: "", base: "", isActive: true, manualConfirm: false, defaultKey: "",
  variants: [{ key: newKey(), id: null, sizeMl: "50", price: "", stock: "0", sku: "" }] });
const toForm = (p) => ({ name: p.name, brand: p.brand || "", category: p.category, sectionId: p.sectionId || "", description: p.description || "", image: p.image || "",
  top: p.notes.top || "", heart: p.notes.heart || "", base: p.notes.base || "", isActive: p.isActive, manualConfirm: Boolean(p.manualConfirm),
  defaultKey: p.variants.find((v) => v.sizeMl === p.defaultSizeMl)?.id || "",
  variants: p.variants.map((v) => ({ key: v.id, id: v.id, sizeMl: String(v.sizeMl), price: String(v.price), stock: String(v.stock), sku: v.sku })) });
const skuFor = (name, ml) => `${name.toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 16)}-${ml}ML`;

/** The window an editor opens in. Escape or the close button leave it (not while the photo picker is open);
 *  a stray click outside does not, so a half-filled form is never lost. Save sits in the footer, always in reach. */
function EditorModal({ title, sub, formId, saveLabel, busy, wait = false, blocked, onClose, children }) {
  const ref = useRef(null);
  useDialog(ref, () => { if (!blocked.current) onClose(); });
  return (
    <div className="om-scrim">
      <div className="om om--form" ref={ref} role="dialog" aria-modal="true" aria-labelledby="ed-title">
        <header className="om-head">
          <div className="om-id"><h2 id="ed-title">{title}</h2>{sub && <p>{sub}</p>}</div>
          <div className="om-tools"><button type="button" className="om-icon xbtn" onClick={onClose} aria-label="Close"><Icon name="close" size={18} /></button></div>
        </header>
        <div className="om-scroll">{children}</div>
        <footer className="om-foot">
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button type="submit" form={formId} className="btn btn-dark" disabled={busy || wait}>{busy ? "Saving…" : saveLabel}</button>
        </footer>
      </div>
    </div>
  );
}

function ProductForm({ product, sections = [], defaultSectionId = "", onClose, onSaved }) {
  const [f, setF] = useState(product ? toForm(product) : blankForm(defaultSectionId));
  const [picking, setPicking] = useState(false);
  const pickingRef = useRef(false); pickingRef.current = picking;
  const [step, setStep] = useState(""); // what is happening to the photo right now, "" when nothing is
  const [asIs, setAsIs] = useState(null); // the owner's last photo, untouched, in case the new background does not suit it
  const [cropped, setCropped] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const setV = (i, k) => (e) => setF({ ...f, variants: f.variants.map((v, j) => (j === i ? { ...v, [k]: e.target.value } : v)) });
  const addSize = () => setF({ ...f, variants: [...f.variants, { key: newKey(), id: null, sizeMl: "", price: "", stock: "0", sku: "" }] });
  const dropSize = (i) => setF({ ...f, defaultKey: f.variants[i].key === f.defaultKey ? "" : f.defaultKey, variants: f.variants.filter((_, j) => j !== i) });

  /** Puts a photo (a file, or a promise of one) on the shop's backdrop and uses it for this perfume. */
  const takePhoto = async (from) => {
    setStep("Opening the photo…"); setErr(""); setCropped(false); setAsIs(null);
    try {
      const file = await from; checkType(file); setAsIs(file);
      const m = await addPerfumePhoto(file, { onStep: setStep });
      setF((cur) => ({ ...cur, image: m.url })); setCropped(m.cropped);
    } catch (e2) { setErr(e2.message); } finally { setStep(""); }
  };
  const onFile = (e) => {
    const file = e.target.files?.[0]; e.target.value = "";
    if (file) takePhoto(file);
  };
  const keepAsIs = async () => {
    setStep("Saving the photo…"); setErr(""); setCropped(false);
    try { const m = await uploadPhoto(asIs); setF((cur) => ({ ...cur, image: m.url })); setAsIs(null); }
    catch (e2) { setErr(e2.message); } finally { setStep(""); }
  };
  const onPick = (m) => {
    setPicking(false);
    if (m.backdrop) { setF((cur) => ({ ...cur, image: m.url })); setAsIs(null); setCropped(false); setErr(""); }
    else takePhoto(libraryFile(m.url, m.filename));
  };
  const onShop = onShopBackdrop(f.image);

  const defaultRow = f.variants.length > 1 ? f.variants.find((v) => v.key === f.defaultKey) : null;

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr("");
    const body = {
      defaultSizeMl: defaultRow ? Number(defaultRow.sizeMl) : null,
      name: f.name, brand: f.brand, category: f.category, sectionId: f.sectionId || null, description: f.description, image: f.image, isActive: f.isActive, manualConfirm: f.manualConfirm,
      notes: { top: f.top, heart: f.heart, base: f.base },
      variants: f.variants.map((v) => ({ id: v.id, sizeMl: Number(v.sizeMl), price: Number(v.price), stock: Number(v.stock || 0), sku: v.sku.trim() || skuFor(f.name, v.sizeMl) })),
    };
    try { await api(product ? `/products/${product.id}` : "/products", { method: product ? "PUT" : "POST", body }); onSaved(); }
    catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  };

  return (
    <EditorModal title={product ? "Edit perfume" : "Add perfume"} sub={product ? product.name : "Its name, photo, notes, and each size with its price and stock."}
      formId="ed-product" saveLabel={product ? "Save changes" : "Add perfume"} busy={busy} wait={!!step} blocked={pickingRef} onClose={onClose}>
      <form id="ed-product" className="pform ed-form" onSubmit={submit}>
        <label>Name<input required maxLength={160} value={f.name} onChange={set("name")} /><Warn text={textWarn(f.name)} /></label>
        <div className="pform-two">
          <label>Brand<input maxLength={120} value={f.brand} onChange={set("brand")} /></label>
          <label>Category<select value={f.category} onChange={set("category")}>{CATS.map((c) => <option key={c}>{c}</option>)}</select></label>
        </div>
        <label>Description<textarea rows={3} maxLength={4000} value={f.description} onChange={set("description")} /><Warn text={textWarn(f.description, "description")} /></label>
        <label>Section
          <select value={f.sectionId} onChange={set("sectionId")}>
            <option value="">No section (shown under “More Perfumes”)</option>
            {sections.map((sec) => <option key={sec.id} value={sec.id}>{sec.name}</option>)}
          </select>
        </label>
        <div className="photo-field">
          <span>Photo</span>
          <div className="photo-row">
            <div className="photo-prev" aria-busy={!!step}>{f.image ? <img src={imgUrl(f.image)} alt="Selected photo" /> : <small>No photo yet</small>}</div>
            <div className="photo-actions">
              <label className="btn btn-outline" aria-disabled={!!step}>{f.image ? "Upload another" : "Upload photo"}
                <input type="file" accept={PHOTO_TYPES} hidden disabled={!!step} onChange={onFile} /></label>
              <button type="button" className="btn btn-outline" disabled={!!step} onClick={() => setPicking(true)}>Choose from library</button>
              {f.image && <button type="button" className="btn btn-outline" disabled={!!step} onClick={() => { setF({ ...f, image: "" }); setAsIs(null); setCropped(false); }}>Remove photo</button>}
            </div>
          </div>
          <p className="photo-note" role="status">{step
            || (cropped && "Part of the product is cut off at the edge of this photo. One that shows all of it will look better.")
            || (onShop ? "On the shop’s background, like your other perfumes." : f.image ? "This photo still has its own background." : "Any photo works. Its background is changed to the shop’s, so all your perfumes match.")}</p>
          {!step && asIs && (onShop || err) && <button type="button" className="photo-alt" onClick={keepAsIs}>Use my photo with its own background</button>}
          {!step && !asIs && !onShop && inLibrary(f.image) && <button type="button" className="photo-alt" onClick={() => takePhoto(libraryFile(f.image))}>Change it to the shop’s background</button>}
          <details>
            <summary>Use a link to a photo instead</summary>
            <input type="text" inputMode="url" maxLength={1000} aria-label="Photo link" value={f.image} onChange={(e) => { setF({ ...f, image: e.target.value }); setAsIs(null); setCropped(false); }} placeholder="https://" />
          </details>
        </div>
        <div className="pform-three">
          <label>Top notes<input maxLength={300} value={f.top} onChange={set("top")} /></label>
          <label>Heart notes<input maxLength={300} value={f.heart} onChange={set("heart")} /></label>
          <label>Base notes<input maxLength={300} value={f.base} onChange={set("base")} /></label>
        </div>

        <h3>Sizes and stock</h3>
        <div className="vrow head" aria-hidden="true"><span>ml</span><span>Price ₹</span><span>Stock</span><span>SKU</span><span /></div>
        {f.variants.map((v, i) => (
          <div className="vrow" key={v.key}>
            <input required type="number" min="1" aria-label="Size in ml" value={v.sizeMl} onChange={setV(i, "sizeMl")} />
            <input required type="number" min="0" step="any" aria-label="Price in rupees" value={v.price} onChange={setV(i, "price")} />
            <input required type="number" min="0" aria-label="Stock" value={v.stock} onChange={setV(i, "stock")} />
            <input aria-label="SKU" maxLength={64} placeholder="Made for you" value={v.sku} onChange={setV(i, "sku")} />
            <button type="button" className="btn btn-outline" disabled={f.variants.length < 2} onClick={() => dropSize(i)} aria-label="Remove this size">×</button>
          </div>
        ))}
        <button type="button" className="btn btn-outline" onClick={addSize}>Add another size</button>
        {f.variants.length > 1 && (
          <label>Default size
            <select value={defaultRow ? f.defaultKey : ""} onChange={set("defaultKey")}>
              <option value="">Smallest size in stock</option>
              {f.variants.filter((v) => Number(v.sizeMl) > 0).map((v) => <option key={v.key} value={v.key}>{v.sizeMl} ml{v.price !== "" ? `, ${inr(v.price)}` : ""}{Number(v.stock) > 0 ? "" : " (out of stock)"}</option>)}
            </select>
            <small>Already selected when a customer opens this perfume.{defaultRow ? " If it sells out, the smallest size in stock is selected until you restock it." : ""}</small>
          </label>
        )}

        <label className="check"><input type="checkbox" checked={f.isActive} onChange={(e) => setF({ ...f, isActive: e.target.checked })} /> Show in the store</label>
        <label className="check check--hint"><input type="checkbox" checked={f.manualConfirm} onChange={(e) => setF({ ...f, manualConfirm: e.target.checked })} />
          <span>I confirm orders for this perfume myself
            <small>Orders confirm themselves as soon as they are placed, or paid online. Tick this for a perfume you want to check first, such as one made to order or with stock you count by hand. Any order that includes it waits under New until you confirm it.</small></span></label>
        {err && <p className="adm-err" role="alert">{err}</p>}
      </form>
      {picking && <MediaPicker onClose={() => setPicking(false)} onPick={onPick} />}
    </EditorModal>
  );
}

function MediaPicker({ onPick, onClose }) {
  const [items, setItems] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => { api("/media").then((d) => setItems(d.items)).catch((e) => setErr(e.message)); }, []);
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="picker" role="dialog" aria-modal="true" aria-label="Choose a photo">
      <div className="picker-scrim" onClick={onClose} />
      <div className="picker-box">
        <button className="adm-x" type="button" onClick={onClose} aria-label="Close">×</button>
        <h2>Choose a photo</h2>
        {err && <p className="adm-err" role="alert">{err}</p>}
        {!items && !err && <p className="muted">Loading photos…</p>}
        {items && !items.length && <p className="empty">No photos in the library yet. Close this and use Upload photo, or add several at once in the Photos section.</p>}
        {items && items.length > 0 && (
          <ul className="gallery">
            {items.map((m) => (
              <li key={m.id}><button type="button" onClick={() => onPick(m)}><img src={imgUrl(m.url)} alt={m.filename} loading="lazy" /><small>{m.filename}</small></button></li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Products() {
  const [rows, setRows] = useState(null);
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState(null); // null | { product } (product null = adding)
  const [qty, setQty] = useState({});
  const [err, setErr] = useState("");
  const [sections, setSections] = useState([]);
  const [sec, setSec] = useState(""); // "" = all, "none" = not in a section, otherwise a section id
  const [waitOnly, setWaitOnly] = useState(false); // only perfumes someone is waiting for
  const load = () => api("/products").then((d) => setRows(d.items)).catch((e) => setErr(e.message));
  useEffect(() => { load(); api("/sections").then((d) => setSections(d.items)).catch(() => {}); }, []);
  const sectionName = (p) => sections.find((x) => x.id === p.sectionId)?.name;
  const fail = (e) => setErr(e.message);

  const addStock = (v) => {
    const n = Number(qty[v.id]);
    if (!Number.isInteger(n) || n < 1) return setErr("Enter how many bottles you are adding");
    api(`/variants/${v.id}/stock`, { method: "PATCH", body: { delta: n } })
      .then(() => { setErr(""); setQty(({ [v.id]: _, ...rest }) => rest); load(); }).catch(fail);
  };
  const toggle = (p) => api(`/products/${p.id}`, { method: "PUT", body: { isActive: !p.isActive } }).then(() => { setErr(""); load(); }).catch(fail);
  const remove = (p) => window.confirm(`Delete ${p.name} for good? Past orders keep their details.`)
    && api(`/products/${p.id}`, { method: "DELETE" }).then(() => { setErr(""); load(); }).catch(fail);

  const waitingFor = (p) => p.variants.reduce((n, v) => n + v.waiting, 0);
  const waiting = (rows || []).reduce((n, p) => n + waitingFor(p), 0);
  const shown = (rows || []).filter((p) => `${p.name} ${p.brand}`.toLowerCase().includes(q.trim().toLowerCase())
    && (!sec || (sec === "none" ? !p.sectionId : p.sectionId === sec)) && (!waitOnly || !waiting || waitingFor(p) > 0));
  const low = (rows || []).reduce((n, p) => n + p.variants.filter((v) => v.stock <= 5).length, 0);

  return (
    <>
      <header className="adm-head"><h1>Products and stock</h1>
        <div className="adm-row tight">
          <select aria-label="Filter by section" value={sec} onChange={(e) => setSec(e.target.value)}>
            <option value="">All sections</option>
            {sections.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            <option value="none">No section</option>
          </select>
          <input type="search" aria-label="Search perfumes" placeholder="Search perfumes" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn btn-dark" onClick={() => setEdit({ product: null, sectionId: sec && sec !== "none" ? sec : "" })}>Add perfume</button>
        </div></header>
      {rows && rows.length > 0 && <p className="muted">{rows.length} perfumes{low ? ` · ${low} size${low > 1 ? "s" : ""} low on stock` : ""}</p>}
      {waiting > 0 && <p className="adm-waiting"><span><b>{waiting}</b> {waiting === 1 ? "request" : "requests"} for an email when a size is back. Emails go out automatically once you add stock.</span>
        <button type="button" className="btn btn-outline" onClick={() => setWaitOnly(!waitOnly)}>{waitOnly ? "Show all perfumes" : "Show these perfumes"}</button></p>}
      {err && <p className="adm-err" role="alert">{err}</p>}

      {shown.map((p) => (
        <section className="prod" key={p.id}>
          <div className="prod-head">
            <div className="prod-id">
              {p.image && <img className="prod-thumb" src={imgUrl(p.image)} alt="" />}
              <div><b className="prod-name">{p.name}</b><small>{p.brand ? `${p.brand} · ` : ""}{p.category} · {sectionName(p) || "No section"}</small></div>
            </div>
            <span className={`pill pill-${p.isActive ? "delivered" : "cancelled"}`}>{p.isActive ? "Live" : "Hidden"}</span>
            {p.manualConfirm && <span className="pill pill-manual" title="Orders with this perfume wait for you to confirm them">You confirm</span>}
            <div className="adm-row tight">
              <button className="btn btn-outline" onClick={() => setEdit({ product: p })}>Edit</button>
              <button className="btn btn-outline" onClick={() => toggle(p)}>{p.isActive ? "Hide" : "Show"}</button>
              <button className="btn btn-outline" onClick={() => remove(p)}>Delete</button>
            </div>
          </div>
          <div className="table-wrap">
            <table className="stock-table">
              <thead><tr><th>Size</th><th className="hide-sm">SKU</th><th>Price</th><th>In stock</th><th>Add stock</th></tr></thead>
              <tbody>
                {p.variants.map((v) => (
                  <tr key={v.id} className="plain">
                    <td>{v.sizeMl} ml{p.variants.length > 1 && v.sizeMl === p.defaultSizeMl && <small>Default</small>}</td><td className="hide-sm">{v.sku}</td><td>{inr(v.price)}</td>
                    <td><b>{v.stock}</b> {v.stock === 0 ? <span className="pill pill-returned">Sold out</span> : v.stock <= 5 && <span className="pill pill-pending">Low</span>}
                      {v.waiting > 0 && <> <span className="pill pill-manual">{v.stock > 0 && p.isActive ? `Emailing ${v.waiting}` : `${v.waiting} waiting`}</span></>}</td>
                    <td className="adm-row tight">
                      <input type="number" min="1" placeholder="Qty" aria-label={`Bottles to add to ${p.name} ${v.sizeMl} ml`} value={qty[v.id] ?? ""}
                        onChange={(e) => setQty({ ...qty, [v.id]: e.target.value })} onKeyDown={(e) => e.key === "Enter" && addStock(v)} />
                      <button className="btn btn-outline" onClick={() => addStock(v)}>Add</button>
                    </td>
                  </tr>
                ))}
                {!p.variants.length && <tr className="plain"><td colSpan="5" className="muted">No sizes yet. Use Edit to add one.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      ))}
      {rows && !shown.length && <p className="empty">{q || waitOnly ? "No perfume matches that search." : "No perfumes yet. Press Add perfume to create your first one."}</p>}

      {edit && <ProductForm key={edit.product?.id || "new"} product={edit.product} sections={sections} defaultSectionId={edit.sectionId || ""} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); setErr(""); load(); }} />}
    </>
  );
}

// ---------- sections: the groups of perfumes shown on the homepage ----------
// One perfume line inside a section (kept outside Sections so it is not rebuilt on every keystroke or click).
const SRow = ({ p, children }) => (
  <li className="srow">
    {p.image ? <img className="prod-thumb" src={imgUrl(p.image)} alt="" /> : <span className="prod-thumb none" aria-hidden="true" />}
    <span className="srow-name"><b>{p.name}</b><small>{p.variants.length} size{p.variants.length === 1 ? "" : "s"} · {p.variants.reduce((n, v) => n + v.stock, 0)} in stock{p.isActive ? "" : " · Hidden from store"}</small></span>
    {children}
  </li>
);

/** Gentle checks on words the owner types for the store; they warn, never block. */
function textWarn(value, kind) {
  const s = String(value || "").trim(); if (!s) return "";
  if (/['’]S\b/.test(s) && s !== s.toUpperCase()) return "There is a capital S after the apostrophe. Did you mean ’s (as in “Abu’s”)?";
  if (kind === "section") {
    if (/^my\b/i.test(s)) return "Shoppers may read “My …” as their own list. Name it from their side, like “Our picks” or “Attars”.";
    if (s.toLowerCase() === "saved") return "“Saved” is already the shopper’s own list of saved perfumes in the shop. Choose another name.";
  }
  if (kind === "description" && s.length < 12) return "Too short to show: the store leaves out descriptions under 12 characters. Write a sentence about how it smells, or leave it empty.";
  return "";
}
const Warn = ({ text }) => (text ? <small className="adm-warn" role="status">{text}</small> : null);

function Sections() {
  const [secs, setSecs] = useState(null);
  const [prods, setProds] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [rename, setRename] = useState(null); // { id, name }
  const [form, setForm] = useState(null);     // { sectionId } while the Add perfume panel is open
  const [pick, setPick] = useState({});       // sectionId -> perfume chosen in "move a perfume here"
  const fail = (e) => setErr(e.message);
  const load = useCallback(() => Promise.all([api("/sections"), api("/products")])
    .then(([a, b]) => { setSecs(a.items); setProds(b.items); }).catch(fail), []);
  useEffect(() => { load(); }, [load]);

  const run = async (fn) => { setBusy(true); setErr(""); try { await fn(); await load(); } catch (e) { fail(e); } finally { setBusy(false); } };
  const add = (e) => { e.preventDefault(); if (name.trim()) run(async () => { await api("/sections", { method: "POST", body: { name } }); setName(""); }); };
  const saveName = (e) => { e.preventDefault(); run(async () => { await api(`/sections/${rename.id}`, { method: "PATCH", body: { name: rename.name } }); setRename(null); }); };
  const move = (i, d) => {
    const ids = secs.map((x) => x.id); [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    run(() => api("/sections/order", { method: "PUT", body: { ids } }));
  };
  const del = (sec) => window.confirm(`Delete the section “${sec.name}”?${sec.productCount ? ` Its ${sec.productCount} perfume${sec.productCount > 1 ? "s" : ""} stay in the store, under “More Perfumes”.` : ""}`)
    && run(() => api(`/sections/${sec.id}`, { method: "DELETE" }));
  const assign = (productId, sectionId) => run(() => api(`/products/${productId}`, { method: "PUT", body: { sectionId } }));

  const inSec = (id) => (prods || []).filter((p) => p.sectionId === id);
  const loose = (prods || []).filter((p) => !p.sectionId);
  return (
    <>
      <header className="adm-head"><h1>Sections</h1></header>
      <p className="muted">Sections are the collections visitors filter the shop by (for example “Best Sellers” or “Attars”), in the order shown here. “All” always comes first. Each section has its own link (shown under its name) that opens the shop on that collection, handy for banners and Instagram.</p>
      <form className="adm-row" onSubmit={add}>
        <input aria-label="New section name" maxLength={80} placeholder="New section name, e.g. Attars" value={name} onChange={(e) => setName(e.target.value)} style={{ maxWidth: 320 }} />
        <button className="btn btn-dark" disabled={busy || !name.trim()}>Add section</button>
      </form>
      <Warn text={textWarn(name, "section")} />
      {err && <p className="adm-err" role="alert">{err}</p>}

      {(secs || []).map((sec, i) => (
        <section className="prod" key={sec.id}>
          <div className="prod-head">
            {rename?.id === sec.id ? (
              <form className="adm-row tight" style={{ flex: 1 }} onSubmit={saveName}>
                <input autoFocus aria-label="Section name" maxLength={80} value={rename.name} onChange={(e) => setRename({ ...rename, name: e.target.value })} style={{ maxWidth: 300 }} />
                <button className="btn btn-dark" disabled={busy}>Save</button>
                <button type="button" className="btn btn-outline" onClick={() => setRename(null)}>Cancel</button>
                <Warn text={textWarn(rename.name, "section")} />
              </form>
            ) : (
              <div style={{ flex: 1, minWidth: 180 }}><b className="prod-name">{sec.name}</b><small>{sec.productCount} perfume{sec.productCount === 1 ? "" : "s"}{sec.productCount === 0 ? " · not shown in the store until it has one" : ""} · link <code>#shop-{sec.slug}</code></small></div>
            )}
            <div className="adm-row tight">
              <button className="btn btn-outline" disabled={busy || i === 0} onClick={() => move(i, -1)} aria-label={`Move ${sec.name} up`}>↑</button>
              <button className="btn btn-outline" disabled={busy || i === secs.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${sec.name} down`}>↓</button>
              <button className="btn btn-outline" onClick={() => setRename({ id: sec.id, name: sec.name })}>Rename</button>
              <button className="btn btn-outline" disabled={busy} onClick={() => del(sec)}>Delete</button>
            </div>
          </div>

          <ul className="slist">
            {inSec(sec.id).map((p) => <SRow key={p.id} p={p}><button className="btn btn-outline" disabled={busy} onClick={() => assign(p.id, null)}>Remove from section</button></SRow>)}
            {!inSec(sec.id).length && <li className="muted srow">No perfumes in this section yet.</li>}
          </ul>
          <div className="adm-row">
            <button className="btn btn-dark" onClick={() => setForm({ sectionId: sec.id })}>Add new perfume here</button>
            <select aria-label={`Move an existing perfume into ${sec.name}`} value={pick[sec.id] || ""} onChange={(e) => setPick({ ...pick, [sec.id]: e.target.value })} style={{ maxWidth: 260 }}>
              <option value="">Move an existing perfume here…</option>
              {(prods || []).filter((p) => p.sectionId !== sec.id).map((p) => <option key={p.id} value={p.id}>{p.name}{p.sectionId ? ` (now in ${secs.find((x) => x.id === p.sectionId)?.name})` : ""}</option>)}
            </select>
            <button className="btn btn-outline" disabled={busy || !pick[sec.id]} onClick={() => { assign(pick[sec.id], sec.id); setPick({ ...pick, [sec.id]: "" }); }}>Move</button>
          </div>
        </section>
      ))}

      {loose.length > 0 && (
        <section className="prod">
          <div className="prod-head"><div><b className="prod-name">Not in a section</b><small>These are still shown in the store, under “More Perfumes”. Move them into a section above.</small></div></div>
          <ul className="slist">
            {loose.map((p) => (
              <SRow key={p.id} p={p}>
                <select aria-label={`Move ${p.name} into a section`} value="" disabled={busy} onChange={(e) => e.target.value && assign(p.id, e.target.value)} style={{ maxWidth: 220 }}>
                  <option value="">Move to section…</option>
                  {(secs || []).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
              </SRow>
            ))}
          </ul>
        </section>
      )}
      {secs && !secs.length && <p className="empty">No sections yet. Add your first one above.</p>}

      {form && <ProductForm key="new-in-section" product={null} sections={secs || []} defaultSectionId={form.sectionId} onClose={() => setForm(null)} onSaved={() => { setForm(null); setErr(""); load(); }} />}
    </>
  );
}

// ---------- photos: the library of perfume bottle pictures ----------
function Photos() {
  const [items, setItems] = useState(null);
  const [err, setErr] = useState("");
  const [status, setStatus] = useState("");
  const load = useCallback(() => api("/media").then((d) => setItems(d.items)).catch((e) => setErr(e.message)), []);
  useEffect(() => { load(); }, [load]);

  /** Works through a list one at a time, so one bad photo never stops the rest. */
  const each = async (list, nameOf, doing, job) => {
    const problems = [];
    setErr("");
    for (let i = 0; i < list.length; i++) {
      const count = list.length > 1 ? `${doing} ${i + 1} of ${list.length}. ` : "";
      setStatus(`${count}Opening the photo…`);
      try { await job(list[i], (s) => setStatus(count + s)); } catch (e2) { problems.push(e2.message.startsWith(nameOf(list[i])) ? e2.message : `${nameOf(list[i])}: ${e2.message}`); }
    }
    setStatus(""); setErr(problems.join(" · ")); load();
  };
  const onFiles = (e) => {
    const files = [...(e.target.files || [])]; e.target.value = "";
    if (files.length) each(files, (f) => f.name, "Photo", (f, onStep) => addPerfumePhoto(f, { onStep }));
  };
  const old = (items || []).filter((m) => m.usedBy && !m.backdrop); // on a perfume, still with its own background
  const matchOld = () => each(old, (m) => m.filename, "Photo", async (m, onStep) => addPerfumePhoto(await libraryFile(m.url, m.filename), { onStep, replaces: m.id }));
  const del = (m) => window.confirm(m.usedBy ? `${m.filename} is used by ${m.usedBy} perfume${m.usedBy > 1 ? "s" : ""}. If you delete it they go back to the drawn bottle. Delete it?` : `Delete ${m.filename}?`)
    && api(`/media/${m.id}`, { method: "DELETE" }).then(() => { setErr(""); load(); }).catch((e) => setErr(e.message));

  return (
    <>
      <header className="adm-head"><h1>Photos</h1>
        <label className="btn btn-dark" aria-disabled={!!status}>Upload photos<input type="file" accept={PHOTO_TYPES} multiple hidden disabled={!!status} onChange={onFiles} /></label>
      </header>
      <p className="muted">Upload pictures of your perfume bottles here, then pick them when you add or edit a perfume. Each one is put on the shop&rsquo;s background, so they all match. JPG, PNG, WebP or GIF.</p>
      <p className="photo-note" role="status">{status}</p>
      {!status && old.length > 0 && (
        <div className="photo-match">
          <p>{old.length === 1 ? "1 photo in your store still has its own background." : `${old.length} photos in your store still have their own backgrounds.`} <small>Your originals stay in this library.</small></p>
          <button type="button" className="btn btn-outline" onClick={matchOld}>Change {old.length === 1 ? "it" : "them"} to the shop&rsquo;s background</button>
        </div>
      )}
      {err && <p className="adm-err" role="alert">{err}</p>}
      {items && !items.length && <p className="empty">No photos yet. Press Upload photos and choose one or more pictures.</p>}
      <ul className="gallery big">
        {(items || []).map((m) => (
          <li key={m.id}>
            <img src={imgUrl(m.url)} alt={m.filename} loading="lazy" />
            <b title={m.filename}>{m.filename}</b>
            <small>{kb(m.size)} · {m.usedBy ? `Used by ${m.usedBy} perfume${m.usedBy > 1 ? "s" : ""}` : "Not used yet"}</small>
            <button className="btn btn-outline" disabled={!!status} onClick={() => del(m)}>Delete</button>
          </li>
        ))}
      </ul>
    </>
  );
}

const EMPTY = { code: "", description: "", type: "percent", value: "", maxDiscount: "", minOrder: "", usageLimit: "", startsAt: "", expiresAt: "" };
const day = (d) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : null);
const offer = (c) => (c.type === "percent" ? `${c.value}% off${c.maxDiscount ? `, up to ${inr(c.maxDiscount)}` : ""}` : `${inr(c.value)} off`);
const randomCode = () => Array.from({ length: 8 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]).join("");
const PILL = { active: "delivered", off: "cancelled", expired: "returned", scheduled: "confirmed", exhausted: "pending" };

function Coupons() {
  const [rows, setRows] = useState(null);
  const [f, setF] = useState(EMPTY);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const load = () => api("/coupons").then((d) => setRows(d.items)).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const iso = (v) => (v ? new Date(v).toISOString() : "");

  const create = async (e) => {
    e.preventDefault(); setBusy(true); setErr("");
    try { await api("/coupons", { method: "POST", body: { ...f, startsAt: iso(f.startsAt), expiresAt: iso(f.expiresAt) } }); setF(EMPTY); load(); }
    catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  };
  const toggle = (c) => api(`/coupons/${c.id}`, { method: "PATCH", body: { isActive: !c.isActive } }).then(load).catch((e) => setErr(e.message));
  const remove = (c) => window.confirm(`Delete coupon ${c.code}?`) && api(`/coupons/${c.id}`, { method: "DELETE" }).then(load).catch((e) => setErr(e.message));

  return (
    <>
      <header className="adm-head"><h1>Coupons</h1></header>
      <form className="adm-form" onSubmit={create}>
        <h3>New coupon</h3>
        <div className="cform">
          <label>Code<span className="adm-row tight"><input required value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") })} maxLength={20} placeholder="EID15" />
            <button type="button" className="btn btn-outline" onClick={() => setF({ ...f, code: randomCode() })}>Generate</button></span></label>
          <label>Discount type<select value={f.type} onChange={set("type")}><option value="percent">Percentage off</option><option value="flat">Flat amount off</option></select></label>
          <label>{f.type === "percent" ? "Percent (1 to 100)" : "Amount off (₹)"}<input required type="number" min="1" max={f.type === "percent" ? 100 : undefined} step="any" value={f.value} onChange={set("value")} /></label>
          {f.type === "percent" && <label>Maximum discount (₹)<input type="number" min="1" value={f.maxDiscount} onChange={set("maxDiscount")} placeholder="No cap" /></label>}
          <label>Minimum order (₹)<input type="number" min="0" value={f.minOrder} onChange={set("minOrder")} placeholder="None" /></label>
          <label>Total uses allowed<input type="number" min="1" value={f.usageLimit} onChange={set("usageLimit")} placeholder="Unlimited" /></label>
          <label>Starts<input type="datetime-local" value={f.startsAt} onChange={set("startsAt")} /></label>
          <label>Expires<input type="datetime-local" value={f.expiresAt} onChange={set("expiresAt")} /></label>
        </div>
        <label>Note for your team<input value={f.description} onChange={set("description")} maxLength={200} placeholder="e.g. Eid campaign, Instagram only" /></label>
        {err && <p className="adm-err" role="alert">{err}</p>}
        <div className="adm-row"><button className="btn btn-dark" disabled={busy}>Create coupon</button></div>
      </form>

      <div className="table-wrap">
        <table>
          <thead><tr><th>Code</th><th>Offer</th><th className="hide-sm">Minimum order</th><th>Used</th><th className="hide-sm">Valid</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {(rows || []).map((c) => (
              <tr key={c.id} className="plain">
                <td><b>{c.code}</b>{c.description && <small>{c.description}</small>}</td><td>{offer(c)}</td>
                <td className="hide-sm">{c.minOrder ? inr(c.minOrder) : "None"}</td>
                <td>{c.usedCount}{c.usageLimit ? ` of ${c.usageLimit}` : ""}</td>
                <td className="hide-sm">{c.startsAt || c.expiresAt ? `${day(c.startsAt) || "Now"} to ${day(c.expiresAt) || "no end"}` : "Always"}</td>
                <td><span className={`pill pill-${PILL[c.state]}`}>{LABEL[c.state]}</span></td>
                <td className="adm-row tight"><button className="btn btn-outline" onClick={() => toggle(c)}>{c.isActive ? "Turn off" : "Turn on"}</button>
                  {c.usedCount === 0 && <button className="btn btn-outline" onClick={() => remove(c)}>Delete</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows && !rows.length && <p className="empty">No coupons yet. Create your first one above.</p>}
      </div>
    </>
  );
}

// ---------- hero banner: the rotating slides at the top of the homepage ----------
const KIND = { offer: "Discount offer", premium: "Premium perfume", custom: "Custom" };
const SLIDE_STATE = { live: ["delivered", "Showing"], off: ["cancelled", "Switched off"], scheduled: ["confirmed", "Scheduled"], expired: ["returned", "Ended"] };
const HINT = {
  offer: { eyebrow: "Limited time offer", title: "Flat 20% off on attars", badge: "20% OFF", subtitle: "Use code EID20 at checkout." },
  premium: { eyebrow: "Premium collection", title: "Oud Honour", badge: "BEST PREMIUM", subtitle: "A rich, long-lasting oud for special evenings." },
  custom: { eyebrow: "New arrival", title: "Fragrance that stays with you", badge: "", subtitle: "" },
};
const BLANK_SLIDE = { kind: "offer", eyebrow: "", title: "", subtitle: "", badge: "", image: "", productId: "", ctaLabel: "", ctaLink: "", startsAt: "", endsAt: "", isActive: true };
// <input type="datetime-local"> wants local time without a zone.
const localInput = (d) => (d ? new Date(new Date(d).getTime() - new Date(d).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");
const slideToForm = (s) => ({ kind: s.kind, eyebrow: s.eyebrow, title: s.title, subtitle: s.subtitle, badge: s.badge, image: s.image, productId: s.productId || "",
  ctaLabel: s.ctaLabel, ctaLink: s.ctaLink, startsAt: localInput(s.startsAt), endsAt: localInput(s.endsAt), isActive: s.isActive });

function SlideForm({ slide, products, onClose, onSaved }) {
  const [f, setF] = useState(slide ? slideToForm(slide) : BLANK_SLIDE);
  const [picking, setPicking] = useState(false);
  const pickingRef = useRef(false); pickingRef.current = picking;
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const hint = HINT[f.kind];
  const linked = products.find((p) => p.id === f.productId);

  const onFile = async (e) => {
    const file = e.target.files?.[0]; e.target.value = "";
    if (!file) return;
    setUploading(true); setErr("");
    try { const m = await uploadPhoto(file); setF((cur) => ({ ...cur, image: m.url })); }
    catch (e2) { setErr(e2.message); } finally { setUploading(false); }
  };

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr("");
    const iso = (v) => (v ? new Date(v).toISOString() : "");
    const body = { ...f, productId: f.productId || null, startsAt: iso(f.startsAt), endsAt: iso(f.endsAt) };
    try { await api(slide ? `/hero-slides/${slide.id}` : "/hero-slides", { method: slide ? "PATCH" : "POST", body }); onSaved(); }
    catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  };

  return (
    <EditorModal title={slide ? "Edit slide" : "Add slide"} sub={slide ? slide.title : "A slide in the rotating banner at the top of the homepage."}
      formId="ed-slide" saveLabel={slide ? "Save changes" : "Add slide"} busy={busy} blocked={pickingRef} onClose={onClose}>
      <form id="ed-slide" className="pform ed-form" onSubmit={submit}>
        <label>What is this slide for?
          <select value={f.kind} onChange={set("kind")}>{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </label>
        <label>Headline
          <input required maxLength={120} value={f.title} onChange={set("title")} placeholder={`e.g. ${hint.title}`} />
          <Warn text={textWarn(f.title)} />
        </label>
        <div className="pform-two">
          <label>Small heading<input maxLength={60} value={f.eyebrow} onChange={set("eyebrow")} placeholder={`e.g. ${hint.eyebrow}`} />
            <small>The small line that starts the headline, e.g. &ldquo;Limited time offer&rdquo; then &ldquo;Flat 20% off on attars&rdquo;.</small></label>
          <label>Badge<input maxLength={40} value={f.badge} onChange={set("badge")} placeholder={`e.g. ${hint.badge || "NEW"}`} />
            <small>A short tag on the picture, like &ldquo;20% OFF&rdquo;. It is not repeated in the headline.</small></label>
        </div>
        <label>Description<input maxLength={200} value={f.subtitle} onChange={set("subtitle")} placeholder={hint.subtitle ? `e.g. ${hint.subtitle}` : ""} /></label>

        <label>Feature a perfume (optional)
          <select value={f.productId} onChange={set("productId")}>
            <option value="">None</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.name}{p.isActive ? "" : " (hidden from store)"}</option>)}
          </select>
          <small>The slide then shows the perfume’s current price. If you hide that perfume from the store, this slide is hidden too.</small>
        </label>

        <div className="photo-field">
          <span>Slide photo</span>
          <div className="photo-row">
            <div className="photo-prev">{f.image ? <img src={imgUrl(f.image)} alt="Selected photo" /> : linked?.image ? <img src={imgUrl(linked.image)} alt="Perfume photo" /> : <small>No photo</small>}</div>
            <div className="photo-actions">
              <label className="btn btn-outline">{uploading ? "Uploading…" : "Upload photo"}
                <input type="file" accept={PHOTO_TYPES} hidden disabled={uploading} onChange={onFile} /></label>
              <button type="button" className="btn btn-outline" onClick={() => setPicking(true)}>Choose from library</button>
              {f.image && <button type="button" className="btn btn-outline" onClick={() => setF({ ...f, image: "" })}>Remove photo</button>}
            </div>
          </div>
          <small>{f.image ? "" : linked?.image ? "No photo chosen, so the featured perfume’s photo is used. " : ""}A bottle on a plain background looks best. Without any photo, the slide is text only.</small>
        </div>

        <div className="pform-two">
          <label>Button text<input maxLength={40} value={f.ctaLabel} onChange={set("ctaLabel")} placeholder={linked ? "Shop now" : "Explore collection"} /></label>
          <label>Button link<input maxLength={300} value={f.ctaLink} onChange={set("ctaLink")} placeholder="#shop" /></label>
        </div>
        <small className="muted">Link to a part of the store with <b>#shop</b>, or to any page with https://…. Leave empty to go to the shop.</small>

        <div className="pform-two">
          <label>Show from<input type="datetime-local" value={f.startsAt} onChange={set("startsAt")} /></label>
          <label>Show until<input type="datetime-local" value={f.endsAt} onChange={set("endsAt")} /></label>
        </div>
        <small className="muted">Optional. Leave both empty to show the slide until you switch it off. Handy for sale dates: it appears and disappears by itself.</small>

        <label className="check"><input type="checkbox" checked={f.isActive} onChange={(e) => setF({ ...f, isActive: e.target.checked })} /> Show on the homepage</label>
        {err && <p className="adm-err" role="alert">{err}</p>}
      </form>
      {picking && <MediaPicker onClose={() => setPicking(false)} onPick={(m) => { setF({ ...f, image: m.url }); setPicking(false); }} />}
    </EditorModal>
  );
}

function HeroSlides() {
  const [slides, setSlides] = useState(null);
  const [products, setProducts] = useState([]);
  const [edit, setEdit] = useState(null); // null | { slide } (slide null = adding)
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const fail = (e) => setErr(e.message);
  const load = useCallback(() => api("/hero-slides").then((d) => { setSlides(d.items); setErr(""); }).catch(fail), []);
  useEffect(() => { load(); api("/products").then((d) => setProducts(d.items)).catch(() => {}); }, [load]);

  const run = async (fn) => { setBusy(true); setErr(""); try { await fn(); await load(); } catch (e) { fail(e); } finally { setBusy(false); } };
  const move = (i, d) => {
    const ids = slides.map((x) => x.id); [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    run(() => api("/hero-slides/order", { method: "PUT", body: { ids } }));
  };
  const toggle = (s) => run(() => api(`/hero-slides/${s.id}`, { method: "PATCH", body: { isActive: !s.isActive } }));
  const del = (s) => window.confirm(`Delete the slide “${s.title}”?`) && run(() => api(`/hero-slides/${s.id}`, { method: "DELETE" }));
  const showing = (slides || []).filter((s) => s.state === "live").length;

  return (
    <>
      <header className="adm-head"><h1>Hero banner</h1>
        <button className="btn btn-dark" onClick={() => setEdit({ slide: null })} disabled={slides && slides.length >= 12}>Add slide</button>
      </header>
      <p className="muted">The big banner at the top of your homepage. It always starts with the Pathan Perfumes slide; your slides follow it, in the order below, and turn by themselves. Add one for each offer or premium perfume you want to show off. A sale countdown slide can be added under Store design.</p>
      {slides && <p className="muted">{showing ? `${showing} slide${showing > 1 ? "s" : ""} showing on the website now, after the Pathan Perfumes slide.` : "None of your slides are showing now, so visitors see only the Pathan Perfumes slide."}</p>}
      {err && <p className="adm-err" role="alert">{err}</p>}

      <ul className="slist">
        {(slides || []).map((s, i) => (
          <li className="srow hrow" key={s.id}>
            {s.image ? <img className="hrow-thumb" src={imgUrl(s.image)} alt="" /> : <span className="hrow-thumb none" aria-hidden="true" />}
            <span className="srow-name">
              <b>{s.title}</b>
              <small>{KIND[s.kind]}{s.badge ? ` · ${s.badge}` : ""}{s.productName ? ` · ${s.productName}` : ""}</small>
              <small>{s.startsAt || s.endsAt ? `${day(s.startsAt) || "Now"} to ${day(s.endsAt) || "no end"}` : "No dates, shows until switched off"}</small>
            </span>
            <span className={`pill pill-${SLIDE_STATE[s.state][0]}`}>{SLIDE_STATE[s.state][1]}</span>
            <div className="adm-row tight">
              <button className="btn btn-outline" disabled={busy || i === 0} onClick={() => move(i, -1)} aria-label={`Move ${s.title} earlier`}>↑</button>
              <button className="btn btn-outline" disabled={busy || i === slides.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${s.title} later`}>↓</button>
              <button className="btn btn-outline" onClick={() => setEdit({ slide: s })}>Edit</button>
              <button className="btn btn-outline" disabled={busy} onClick={() => toggle(s)}>{s.isActive ? "Switch off" : "Switch on"}</button>
              <button className="btn btn-outline" disabled={busy} onClick={() => del(s)}>Delete</button>
            </div>
          </li>
        ))}
      </ul>
      {slides && !slides.length && <p className="empty">No slides yet. Press Add slide to create your first offer or premium perfume banner.</p>}

      {edit && <SlideForm key={edit.slide?.id || "new"} slide={edit.slide} products={products} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
    </>
  );
}

const joined = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

async function downloadSubscribers() {
  let res;
  try { res = await authFetch("/api/admin/subscribers.csv"); }
  catch { throw new Error("Cannot reach the server. Check your connection and try again."); }
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "The download failed. Please try again.");
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = `pathan-perfumes-subscribers-${new Date().toLocaleDateString("en-CA")}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Subscribers() {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");

  const load = useCallback(() => {
    const p = new URLSearchParams({ page, ...(q && { q }) });
    return api(`/subscribers?${p}`).then((d) => {
      if (page > d.pages) return setPage(d.pages); // the last address on this page was just removed
      setData(d); setErr("");
    }).catch((e) => setErr(e.message));
  }, [q, page]);
  useEffect(() => { const t = setTimeout(load, q ? 250 : 0); return () => clearTimeout(t); }, [load]);

  const run = async (name, fn) => { setBusy(name); setErr(""); try { await fn(); } catch (e) { setErr(e.message); } finally { setBusy(""); } };
  const remove = (s) => window.confirm(`Remove ${s.email} from the newsletter list?`) &&
    run(s.id, async () => { await api(`/subscribers/${s.id}`, { method: "DELETE" }); await load(); });
  const none = !data || (!data.total && !q);

  return (
    <>
      <header className="adm-head"><h1>Subscribers</h1>
        <button className="btn btn-dark" disabled={none || Boolean(busy)} onClick={() => run("csv", downloadSubscribers)}>{busy === "csv" ? "Preparing…" : "Download all (CSV)"}</button>
      </header>
      <p className="muted">People who joined your newsletter from the homepage. The website does not send newsletters itself: download the list and use it in your email tool. If someone asks to stop hearing from you, remove them here and in that tool.</p>
      <div className="sub-search"><input type="search" aria-label="Search subscribers" placeholder="Search by email" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></div>
      {err && <p className="adm-err" role="alert">{err}</p>}
      {!data && !err && <p className="empty">Loading subscribers…</p>}
      {data && data.items.length > 0 && (
        <table className="sub-table">
          <thead><tr><th>Email</th><th>Joined</th><th><span className="sr">Actions</span></th></tr></thead>
          <tbody>
            {data.items.map((s) => (
              <tr key={s.id} className="plain">
                <td>{s.email}</td><td>{joined(s.createdAt)}</td>
                <td><button className="btn btn-outline" disabled={Boolean(busy)} onClick={() => remove(s)} aria-label={`Remove ${s.email}`}>Remove</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {data && !data.items.length && <p className="empty">{q ? "No email matches. Clear the search to see everyone." : "No subscribers yet. Addresses appear here when people fill in “Stay in touch” on the homepage."}</p>}
      {data && data.total > 0 && (
        <div className="pager">
          <button className="btn btn-outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {data.page} of {data.pages} · {data.total} {data.total === 1 ? "subscriber" : "subscribers"}</span>
          <button className="btn btn-outline" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
    </>
  );
}

// ---------- reviews: customers' reviews wait here until the owner approves them ----------
const RV_TABS = [["pending", "Waiting"], ["approved", "On the store"], ["hidden", "Hidden"]];
const RV_EMPTY = {
  pending: "No reviews waiting. Customers can review a perfume once its order is marked delivered.",
  approved: "No reviews on the store yet. Approve one from Waiting and it shows on the perfume.",
  hidden: "No hidden reviews.",
};

function Reviews() {
  const [status, setStatus] = useState("pending");
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const load = useCallback(() => api(`/reviews?status=${status}`).then((d) => { setData(d); setErr(""); }).catch((e) => setErr(e.message)), [status]);
  useEffect(() => { setData(null); load(); }, [load]);

  const act = async (r, to) => {
    setBusy(r.id); setErr("");
    try { await api(`/reviews/${r.id}`, { method: "PATCH", body: { status: to } }); await load(); }
    catch (e) { setErr(e.message); } finally { setBusy(""); }
  };

  return (
    <>
      <header className="adm-head"><h1>Reviews</h1></header>
      <p className="muted">Only customers whose order was delivered can review a perfume, once each. A review shows on the store after you approve it, with the customer's first name and last initial. Hide ones that are abusive, off-topic or share personal details, not ones that are simply critical.</p>
      <div className="tabs" role="tablist">
        {RV_TABS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={status === k} className={status === k ? "on" : ""} onClick={() => setStatus(k)}>
            {label}{data ? ` ${data.counts[k]}` : ""}</button>
        ))}
      </div>
      {err && <p className="adm-err" role="alert">{err}</p>}
      {!data && !err && <p className="empty">Loading reviews…</p>}
      {data && !data.items.length && <p className="empty">{RV_EMPTY[status]}</p>}
      {data && data.items.length > 0 && (
        <ul className="rv-list">
          {data.items.map((r) => (
            <li key={r.id} className="rv-card">
              <div className="rv-head">
                <span className="rv-stars" aria-label={`${r.rating} out of 5 stars`}>{"★".repeat(r.rating)}<i aria-hidden="true">{"★".repeat(5 - r.rating)}</i></span>
                <b>{r.productName}</b>
              </div>
              {r.body ? <p className="rv-body">{r.body}</p> : <p className="rv-body muted">Stars only, no words.</p>}
              <p className="rv-meta">{r.customer}{r.author !== r.customer ? ` (shown as ${r.author})` : ""} · order {r.orderNo} · {joined(r.createdAt)}</p>
              <div className="adm-row">
                {r.status !== "approved" && <button className="btn btn-dark" disabled={busy === r.id} onClick={() => act(r, "approved")}><Icon name="check" size={16} />{r.status === "hidden" ? "Show on store" : "Approve"}</button>}
                {r.status !== "hidden" && <button className="btn btn-outline" disabled={busy === r.id} onClick={() => act(r, "hidden")}>{r.status === "approved" ? "Take down" : "Hide"}</button>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

// ---------- store design: what the storefront shows and offers, one switch per feature ----------
const MOTION = [
  ["full", "Full", "Headlines rise in, perfumes slide into place as visitors scroll and glide when a filter is chosen."],
  ["gentle", "Gentle", "Things fade in where they are. Nothing slides or tilts."],
  ["off", "Off", "The store stays still. Buttons still change colour on hover."],
];
const SECTION_LABEL = [
  ["trust", "Our promises", "The row under the banner: authentic, returns, delivery."],
  ["notes", "Three moments", "How a fragrance opens, settles and stays. Also removes “Notes” from the menu when hidden."],
  ["house", "The house", "The photo and story about Pathan Perfumes. Also removes “The House” from the menu when hidden."],
  ["newsletter", "Newsletter", "The email sign-up for new arrivals and offers."],
];
const SD_TABS = [
  ["promo", "Promotions", "Messages and offers you switch on for a festival or a sale."],
  ["checkout", "Checkout", "Who hears about new orders, cash on delivery limits, loyalty points, delivery and extras."],
  ["look", "Look and feel", "How the store moves and which homepage sections show."],
  ["business", "Business & policies", "Your business details and rules. They fill in the privacy, terms and returns pages, which appear in the footer once the name, address and email are set."],
];
const TAB_KEYS = { promo: ["announce", "sale", "popup"], checkout: ["checkout", "alerts", "points"], look: ["motion", "hover", "sections"], business: ["business"] };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const liveList = (s) => [
  s.announce.enabled && ["promo", "Announcement bar"], s.sale.enabled && ["promo", "Sale countdown"], s.popup.enabled && ["promo", "Offer popup"],
  s.points.enabled && ["checkout", "Loyalty points"], s.checkout.giftWrap.enabled && ["checkout", "Gift wrapping"], s.checkout.express.enabled && ["checkout", "Express delivery"],
].filter(Boolean);
const timeUntil = (local) => {
  const ms = new Date(local) - Date.now();
  if (!(ms > 0)) return null;
  const d = Math.floor(ms / 864e5), h = Math.floor((ms % 864e5) / 36e5), m = Math.floor((ms % 36e5) / 6e4);
  return d ? `${d} day${d === 1 ? "" : "s"} ${h} hr` : `${h} hr ${m} min`;
};

function Switch({ checked, onChange, label }) {
  return (
    <label className="sd-switch">
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-label={label} />
      <span className="sd-track" aria-hidden="true" />
      <span className="sd-state" aria-hidden="true">{checked ? "On" : "Off"}</span>
    </label>
  );
}

/** One feature: its name, what it does, its switch; the settings open only while it is on. */
function Feature({ id, title, children, desc, on, onToggle }) {
  const toggled = typeof onToggle === "function";
  return (
    <section className={`sd-card${toggled && on ? " on" : ""}`} aria-labelledby={`sd-${id}`}>
      <div className="sd-top">
        <div><h2 id={`sd-${id}`} className="sd-title">{title}</h2><p className="sd-desc">{desc}</p></div>
        {toggled && <Switch checked={on} onChange={onToggle} label={title} />}
      </div>
      {(!toggled || on) && children && <div className="sd-body">{children}</div>}
    </section>
  );
}

/** Where alerts go, with a test: the quickest way to find out that the server cannot send email. */
function AlertAddress({ value, fallback, onChange }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null); // { ok, text }
  const test = async () => {
    setBusy(true); setResult(null);
    try { const r = await api("/alerts/test", { method: "POST", body: { email: value.trim() || fallback } }); setResult({ ok: true, text: `Sent to ${r.sentTo.join(", ")}. If it is not there in a few minutes, look in spam.` }); }
    catch (e) { setResult({ ok: false, text: e.message }); } finally { setBusy(false); }
  };
  return (
    <>
      <label className="sd-narrow">Send them to<input type="email" maxLength={254} value={value} onChange={(e) => { onChange(e.target.value); setResult(null); }} placeholder={fallback || "you@example.com"} />
        <small>{value ? "One address." : fallback ? "Empty: they go to your business email." : "Empty: they go to the email you sign in with."}</small></label>
      <div className="adm-row">
        <button type="button" className="btn btn-outline" disabled={busy} onClick={test}><Icon name="mail" size={16} />{busy ? "Sending…" : "Send a test email"}</button>
      </div>
      {result && <p className={result.ok ? "sd-ok" : "adm-err"} role={result.ok ? "status" : "alert"}>{result.text}</p>}
    </>
  );
}

/** Loyalty points: the two numbers that decide what they cost, spelled out in rupees, and what customers hold already. */
function Points({ p, was, set }) {
  const [sum, setSum] = useState(null);
  useEffect(() => { api("/points").then(setSum).catch(() => {}); }, []);
  const earn = Math.round(Number(p.earn) || 0), share = Math.round(Number(p.share) || 0);
  const n = (x) => x.toLocaleString("en-IN");
  return (
    <Feature id="points" title="Loyalty points" on={p.enabled} onToggle={(v) => set("enabled", v)}
      desc={<>Customers earn points when an order is delivered and use them on a later one. One point is always worth ₹1.
        {!p.enabled && sum?.held > 0 && ` Customers still hold ${pts(sum.held)}. Nobody can see or use them while this is off; they are kept for when you switch it on.`}</>}>
      <div className="pform-two">
        <label>Points for every ₹100<input type="number" inputMode="numeric" min={1} max={50} step={1} value={p.earn} onChange={(e) => set("earn", e.target.value)} />
          <small>{earn > 0 ? `An order of ₹2,000 brings ${n(earn * 20)} points, so you give back ${earn}%.` : "Enter 1 to 50."}{earn > 10 && " That is a lot: compare it with what you make on a bottle."}</small></label>
        <label>Most of an order points can pay<span className="sd-pct"><input type="number" inputMode="numeric" min={5} max={90} step={5} value={p.share} onChange={(e) => set("share", e.target.value)} aria-label="Most of an order points can pay, in percent" /><i aria-hidden="true">%</i></span>
          <small>{share > 0 ? `On an order of ₹2,000, up to ₹${n(share * 20)}. The rest is paid as usual.` : "Enter 5 to 90."}</small></label>
      </div>
      <p className="sd-desc">Points count on what is paid for perfumes, after coupons, without delivery or gift wrapping. A cancelled or returned order puts everything back by itself. {was.enabled ? "A new rate applies to orders placed from now on." : "Orders placed before you switch this on bring none."}</p>
      {sum && (sum.held > 0 || sum.coming > 0 || sum.used > 0) && (
        <p className="sd-held"><b>{pts(sum.held)}</b> held by {plural(sum.customers, "customer")}, worth {inr(sum.held)} off their later orders.
          {sum.coming > 0 && ` ${n(sum.coming)} more on the way with open orders.`}{sum.used > 0 && ` ${inr(sum.used)} used so far on ${plural(sum.usedOrders, "order")}.`}</p>
      )}
    </Feature>
  );
}

function StoreDesign() {
  const [saved, setSaved] = useState(null);
  const [f, setF] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [tab, setTab] = useState("promo");
  const [picking, setPicking] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState(false);
  const [products, setProducts] = useState([]);

  const take = (d) => { const s = { motion: d.motion, hover: d.hover, sections: d.sections, popup: d.popup, announce: d.announce, checkout: d.checkout, alerts: d.alerts, points: d.points, sale: { ...d.sale, startsAt: localInput(d.sale?.startsAt) }, business: d.business }; setSaved(s); setF(s); };
  useEffect(() => { api("/products").then((d) => setProducts(d.items)).catch(() => {}); }, []);
  useEffect(() => { api("/settings").then(take).catch((e) => setErr(e.message)); }, []);
  useEffect(() => { if (!note) return undefined; const t = setTimeout(() => setNote(""), 5000); return () => clearTimeout(t); }, [note]);
  if (!f) return <><header className="adm-head"><h1>Store design</h1></header>{err ? <p className="adm-err" role="alert">{err}</p> : <p className="empty">Loading…</p>}</>;

  const dirty = !same(f, saved);
  const tabDirty = (k) => TAB_KEYS[k].some((key) => !same(f[key], saved[key]));
  const changed = Object.keys(TAB_KEYS).flatMap((k) => TAB_KEYS[k]).filter((key) => !same(f[key], saved[key])).length;
  const set = (group, k, v) => setF((cur) => ({ ...cur, [group]: { ...cur[group], [k]: v } }));
  const field = (group, k) => (e) => set(group, k, e.target.value);
  const ck = (sub, k, v) => setF((cur) => ({ ...cur, checkout: { ...cur.checkout, [sub]: { ...cur.checkout[sub], [k]: v } } }));
  const live = liveList(saved);

  const onFile = async (e) => {
    const file = e.target.files?.[0]; e.target.value = "";
    if (!file) return;
    setUploading(true); setErr("");
    try { const m = await uploadPhoto(file); set("popup", "image", m.url); }
    catch (e2) { setErr(e2.message); } finally { setUploading(false); }
  };

  // Things a switched-on feature cannot do without. Checked here because the field may sit on another tab.
  const missing = () => {
    if (f.announce.enabled && !f.announce.text.trim()) return ["promo", "The announcement bar is on but has no message. Write one, or switch the bar off."];
    if (f.sale.enabled && !f.sale.name.trim()) return ["promo", "The sale countdown is on but has no name. Name the sale, or switch the countdown off."];
    if (f.sale.enabled && !f.sale.startsAt) return ["promo", "The sale countdown is on but has no start time. Pick when the sale starts."];
    if (f.popup.enabled && !f.popup.title.trim()) return ["promo", "The offer popup is on but has no headline. Write one, or switch the popup off."];
    return null;
  };
  const save = async (e) => {
    e?.preventDefault(); setErr(""); setNote("");
    const gap = missing();
    if (gap) { setTab(gap[0]); setErr(gap[1]); return; }
    setBusy(true);
    const rupees = (v) => Math.round(Number(v) || 0);
    const body = {
      ...f, popup: { ...f.popup, delay: Number(f.popup.delay) || 0 },
      checkout: { ...f.checkout, giftWrap: { ...f.checkout.giftWrap, price: rupees(f.checkout.giftWrap.price) }, express: { ...f.checkout.express, price: rupees(f.checkout.express.price) },
        cod: { maxOpen: rupees(f.checkout.cod.maxOpen), confirmOver: rupees(f.checkout.cod.confirmOver) } },
      points: { ...f.points, earn: rupees(f.points.earn), share: rupees(f.points.share) },
      sale: { ...f.sale, startsAt: f.sale.startsAt ? new Date(f.sale.startsAt).toISOString() : "" },
      business: { ...f.business, ...Object.fromEntries(["returnDays", "refundDays", "damageReportDays", "minAge"].map((k) => [k, Math.round(Number(f.business[k]) || 0)])) },
    };
    try { take(await api("/settings", { method: "PUT", body })); setNote("Saved. Visitors see it the next time they open or refresh the store."); }
    catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  };

  const countdown = f.sale.startsAt ? timeUntil(f.sale.startsAt) : null;
  const linkHint = <small>Use <code>#shop</code> for the shop, or a full address starting with https://. Leave empty for none.</small>;

  return (
    <>
      <header className="adm-head"><h1>Store design</h1></header>
      <div className="sd-live" aria-live="polite">
        <span className="sd-live-k">On your store now</span>
        {live.length
          ? live.map(([t, name]) => <button key={name} type="button" className="sd-chip" onClick={() => setTab(t)}><i aria-hidden="true" />{name}</button>)
          : <span className="sd-none">No promotions or checkout extras are switched on.</span>}
      </div>

      <div className="sd-tabs" role="tablist" aria-label="Store design">
        {SD_TABS.map(([k, label]) => {
          const on = TAB_KEYS[k].length && k !== "look" ? liveList(f).filter(([t]) => t === k).length : null;
          return (
            <button key={k} type="button" role="tab" id={`sdt-${k}`} aria-selected={tab === k} aria-controls="sd-panel" className={tab === k ? "on" : undefined} onClick={() => setTab(k)}>
              {label}
              {on ? <em>{on} on</em> : null}
              {tabDirty(k) && <span className="sd-dot" title="Unsaved changes"><span className="sr-only">, unsaved changes</span></span>}
            </button>
          );
        })}
      </div>

      <form id="sd-panel" role="tabpanel" aria-labelledby={`sdt-${tab}`} className="sd" onSubmit={save} noValidate>
        <p className="sd-intro">{SD_TABS.find(([k]) => k === tab)[2]}</p>

        {tab === "promo" && <>
          <Feature id="announce" title="Announcement bar" desc="A thin line above the header on every page, such as free delivery or a festival greeting."
            on={f.announce.enabled} onToggle={(v) => set("announce", "enabled", v)}>
            <div className="sd-prev" aria-hidden="true"><span className="sd-prev-k">Preview</span>
              <div className="sd-prev-bar"><span className={f.announce.link ? "u" : undefined}>{f.announce.text || "Your message appears here"}</span></div></div>
            <label>Message<input maxLength={140} value={f.announce.text} onChange={field("announce", "text")} placeholder="Free delivery on orders of ₹1,000 or more" required /></label>
            <label><span>Link<span className="sd-opt">optional</span></span><input maxLength={300} value={f.announce.link} onChange={field("announce", "link")} placeholder="#shop" />{linkHint}</label>
          </Feature>

          <Feature id="sale" title="Sale countdown" desc="A banner slide that counts down to your sale, with an “Add to my calendar” button. It goes away by itself when the sale starts."
            on={f.sale.enabled} onToggle={(v) => set("sale", "enabled", v)}>
            <div className="sd-prev" aria-hidden="true"><span className="sd-prev-k">Preview</span>
              <div className="sd-prev-sale"><b>{f.sale.name || "Your sale"}</b><span>{countdown ? `starts in ${countdown}` : "pick a start time"}</span>{f.sale.line && <small>{f.sale.line}</small>}</div></div>
            <div className="pform-two">
              <label>Sale name<input maxLength={60} value={f.sale.name} onChange={field("sale", "name")} placeholder="Eid Sale" required /></label>
              <label>Starts<input type="datetime-local" value={f.sale.startsAt} onChange={field("sale", "startsAt")} required />
                {f.sale.startsAt && !countdown && <small className="sd-warn">This time has passed, so the slide will not show. Pick a future time.</small>}</label>
            </div>
            <label><span>Small line<span className="sd-opt">optional</span></span><input maxLength={80} value={f.sale.line} onChange={field("sale", "line")} placeholder="Up to 30% off every attar" /></label>
            <label><span>Perfume to show<span className="sd-opt">optional</span></span>
              <select value={f.sale.productId} onChange={field("sale", "productId")}>
                <option value="">None, show the Pathan mark</option>
                {products.filter((p) => p.isActive).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <small>This slide only counts down. Change prices under Products, or make a code under Coupons.</small></label>
          </Feature>

          <Feature id="popup" title="Offer popup" desc="A small window that opens once for each visitor after a few seconds. Change the words or photo and everyone sees it once more."
            on={f.popup.enabled} onToggle={(v) => set("popup", "enabled", v)}>
            <div className="pform-two">
              <label><span>Small line<span className="sd-opt">optional</span></span><input maxLength={60} value={f.popup.lead} onChange={field("popup", "lead")} placeholder="This week only" /></label>
              <label>Headline<input maxLength={80} value={f.popup.title} onChange={field("popup", "title")} placeholder="20% off every attar" required /></label>
            </div>
            <label><span>Message<span className="sd-opt">optional</span></span><textarea rows={3} maxLength={240} value={f.popup.text} onChange={field("popup", "text")} placeholder="Every attar and oud, in every size. Ends Sunday night." /></label>
            <div className="pform-two">
              <label><span>Coupon code<span className="sd-opt">optional</span></span><input maxLength={30} value={f.popup.code} onChange={field("popup", "code")} placeholder="ATTAR20" /><small>Create the same code under Coupons. Visitors copy it with one tap.</small></label>
              <label>Opens after (seconds)<input type="number" inputMode="numeric" min={0} max={120} step={1} value={f.popup.delay} onChange={field("popup", "delay")} /></label>
            </div>
            <div className="photo-field">
              <span><span>Photo<span className="sd-opt">optional</span></span></span>
              <div className="photo-row">
                <div className="photo-prev">{f.popup.image ? <img src={imgUrl(f.popup.image)} alt="Selected photo" /> : <small>No photo</small>}</div>
                <div className="photo-actions">
                  <label className="btn btn-outline">{uploading ? "Uploading…" : "Upload photo"}
                    <input type="file" accept={PHOTO_TYPES} hidden disabled={uploading} onChange={onFile} /></label>
                  <button type="button" className="btn btn-outline" onClick={() => setPicking(true)}>Choose from library</button>
                  {f.popup.image && <button type="button" className="btn btn-outline" onClick={() => set("popup", "image", "")}>Remove</button>}
                </div>
              </div>
              <small>A bottle on a plain background looks best. Without a photo the popup is a smaller card with words only.</small>
            </div>
            <div className="pform-two">
              <label>Button text<input maxLength={40} value={f.popup.ctaLabel} onChange={field("popup", "ctaLabel")} placeholder="Shop now" /></label>
              <label>Button link<input maxLength={300} value={f.popup.ctaLink} onChange={field("popup", "ctaLink")} placeholder="#shop" /></label>
            </div>
            <div className="adm-row">
              <button type="button" className="btn btn-outline" disabled={!f.popup.title} onClick={() => setPreview(true)}><Icon name="eye" size={16} />Preview popup</button>
              {!f.popup.title && <small>Write a headline to preview it.</small>}
            </div>
          </Feature>
        </>}

        {tab === "checkout" && <>
          <Feature id="alerts" title="New order alerts" desc="An email to you for every new order: what to pack, who to call, and whether it needs you to confirm it."
            on={f.alerts.enabled} onToggle={(v) => set("alerts", "enabled", v)}>
            <AlertAddress value={f.alerts.email} fallback={f.business.email} onChange={(v) => set("alerts", "email", v)} />
          </Feature>
          <Feature id="cod" title="Cash on delivery limits" desc="Cash orders cost nothing to place, so these stop one person holding all your stock. Enter 0 for no limit.">
            <div className="pform-two">
              <label>Open cash orders per customer<input type="number" inputMode="numeric" min={0} max={50} step={1} value={f.checkout.cod.maxOpen} onChange={(e) => ck("cod", "maxOpen", e.target.value)} />
                <small>{Number(f.checkout.cod.maxOpen) > 0 ? "Counted until they are delivered. After that many, the customer has to wait or pay online." : "No limit: a customer can place any number of cash orders."}</small></label>
              <label>Confirm cash orders over<span className="sd-money"><i aria-hidden="true">₹</i><input type="number" inputMode="numeric" min={0} max={1000000} step={1} value={f.checkout.cod.confirmOver} onChange={(e) => ck("cod", "confirmOver", e.target.value)} aria-label="Confirm cash orders over this many rupees" /></span>
                <small>{Number(f.checkout.cod.confirmOver) > 0 ? "Larger ones wait under New until you have spoken to the customer." : "No limit: large cash orders confirm themselves."}</small></label>
            </div>
          </Feature>
          <Points p={f.points} was={saved.points} set={(k, v) => set("points", k, v)} />
          <Feature id="gift" title="Gift wrapping" desc="Customers add it in the bag or at checkout and can write a message for the card. It shows on the order."
            on={f.checkout.giftWrap.enabled} onToggle={(v) => ck("giftWrap", "enabled", v)}>
            <label className="sd-narrow">Price<span className="sd-money"><i aria-hidden="true">₹</i><input type="number" inputMode="numeric" min={0} max={5000} step={1} value={f.checkout.giftWrap.price} onChange={(e) => ck("giftWrap", "price", e.target.value)} aria-label="Gift wrap price in rupees" /></span></label>
          </Feature>
          <Feature id="express" title="Express delivery" desc="A faster option at checkout. Its price replaces the standard delivery fee, even on orders that would ship free."
            on={f.checkout.express.enabled} onToggle={(v) => ck("express", "enabled", v)}>
            <div className="pform-two">
              <label>Price<span className="sd-money"><i aria-hidden="true">₹</i><input type="number" inputMode="numeric" min={0} max={5000} step={1} value={f.checkout.express.price} onChange={(e) => ck("express", "price", e.target.value)} aria-label="Express delivery price in rupees" /></span></label>
              <label>Delivery time<input maxLength={40} value={f.checkout.express.days} onChange={(e) => ck("express", "days", e.target.value)} placeholder="1–2 working days" /></label>
            </div>
          </Feature>
          <Feature id="standard" title="Standard delivery" desc="Always offered. The time below is shown at checkout and on the order.">
            <label className="sd-narrow">Delivery time<input maxLength={40} value={f.checkout.standardDays} onChange={(e) => setF({ ...f, checkout: { ...f.checkout, standardDays: e.target.value } })} placeholder="3–5 working days" />
              <small>The delivery fee and the free-delivery amount are set on the server.</small></label>
          </Feature>
        </>}

        {tab === "look" && <>
          <Feature id="motion" title="Motion" desc="How much the store moves. Visitors who have asked their device for less motion always get Gentle.">
            <div className="design-opts" role="radiogroup" aria-labelledby="sd-motion">
              {MOTION.map(([k, label, hint]) => (
                <label key={k} className={`design-opt${f.motion === k ? " on" : ""}`}>
                  <input type="radio" name="motion" value={k} checked={f.motion === k} onChange={() => setF({ ...f, motion: k })} />
                  <b>{label}</b><small>{hint}</small>
                </label>
              ))}
            </div>
          </Feature>
          <Feature id="hover" title="Hover effects" desc="Perfume cards lean toward the mouse and their bottles lift. Computers only; phones are not affected."
            on={f.hover} onToggle={(v) => setF({ ...f, hover: v })} />
          <Feature id="sections" title="Homepage sections" desc="The banner, the shop and the footer always show. Switch the rest on or off.">
            <ul className="sd-rows">
              {SECTION_LABEL.map(([k, label, hint]) => (
                <li key={k}><div><b>{label}</b><small>{hint}</small></div>
                  <Switch checked={f.sections[k]} label={label} onChange={(v) => setF({ ...f, sections: { ...f.sections, [k]: v } })} /></li>
              ))}
            </ul>
          </Feature>
        </>}

        {tab === "business" && (() => {
          const bz = f.business;
          const num = (k) => (e) => set("business", k, e.target.value);
          const ready = bz.legalName.trim() && bz.address.trim() && bz.email.trim();
          return <>
            {!ready && <p className="sd-warn" role="note">The policy pages stay hidden until the registered name, address and email are filled in and saved.</p>}
            <Feature id="biz" title="Who runs the store" desc="Shown on the privacy policy and terms, and used as the grievance officer contact.">
              <label>Registered business name<input maxLength={160} value={bz.legalName} onChange={field("business", "legalName")} placeholder="Pathan Perfumes (prop. …)" required /></label>
              <label>Registered address<textarea rows={2} maxLength={400} value={bz.address} onChange={field("business", "address")} placeholder="Shop no., street, city, state, pincode" required /></label>
              <div className="pform-two">
                <label>Email<input type="email" maxLength={254} value={bz.email} onChange={field("business", "email")} placeholder="hello@pathanperfumes.com" required /></label>
                <label><span>Phone<span className="sd-opt">optional</span></span><input maxLength={30} value={bz.phone} onChange={field("business", "phone")} placeholder="+91 95385 45667" /><small>Leave empty to show the WhatsApp number.</small></label>
              </div>
              <label><span>When you reply<span className="sd-opt">optional</span></span><input maxLength={80} value={bz.hours || ""} onChange={field("business", "hours")} placeholder="Mon–Sat, 10 am – 8 pm" /><small>Shown in the footer beside your number. Leave empty to show no hours.</small></label>
              <div className="pform-two">
                <label><span>GSTIN<span className="sd-opt">optional</span></span><input maxLength={20} value={bz.gstin} onChange={field("business", "gstin")} /></label>
                <label>Minimum age to order<input type="number" inputMode="numeric" min={13} max={21} step={1} value={bz.minAge} onChange={num("minAge")} /></label>
              </div>
            </Feature>
            <Feature id="rules" title="Delivery and returns" desc="Shown on the shipping and returns page. Delivery fees and times come from the Checkout tab and the server.">
              <label><span>Where you deliver<span className="sd-opt">optional</span></span><input maxLength={200} value={bz.deliveryAreas} onChange={field("business", "deliveryAreas")} placeholder="all serviceable pincodes" /><small>Leave empty to say “within India”.</small></label>
              <div className="pform-two">
                <label>Return window (days)<input type="number" inputMode="numeric" min={0} max={90} step={1} value={bz.returnDays} onChange={num("returnDays")} /><small>0 means no returns, except damaged or wrong items.</small></label>
                <label>Report damage within (days)<input type="number" inputMode="numeric" min={1} max={30} step={1} value={bz.damageReportDays} onChange={num("damageReportDays")} /></label>
              </div>
              <label><span>Condition for returns<span className="sd-opt">optional</span></span><textarea rows={2} maxLength={400} value={bz.returnCondition} onChange={field("business", "returnCondition")} placeholder="Sealed, unused bottles in their original box." /></label>
              <label><span>Items that cannot be returned<span className="sd-opt">optional</span></span><input maxLength={300} value={bz.nonReturnable} onChange={field("business", "nonReturnable")} placeholder="Opened attars and samples" /><small>Leave empty to say “None”.</small></label>
              <label><span>Return delivery<span className="sd-opt">optional</span></span><input maxLength={300} value={bz.returnShipping} onChange={field("business", "returnShipping")} placeholder="We arrange the pickup at no cost to you." /></label>
              <div className="pform-two">
                <label><span>Refunds for cash on delivery<span className="sd-opt">optional</span></span><input maxLength={80} value={bz.refundMethod} onChange={field("business", "refundMethod")} placeholder="UPI or bank transfer" /></label>
                <label>Refund within (days)<input type="number" inputMode="numeric" min={1} max={60} step={1} value={bz.refundDays} onChange={num("refundDays")} /></label>
              </div>
            </Feature>
            <Feature id="pages" title="The pages" desc="Set the date whenever you change your rules, so customers can see the policy is current.">
              <label className="sd-narrow"><span>Last updated<span className="sd-opt">optional</span></span><input type="date" value={bz.updatedOn} onChange={field("business", "updatedOn")} /></label>
              <div className="adm-row">
                {[["privacy", "Privacy policy"], ["terms", "Terms of service"], ["returns", "Shipping and returns"]].map(([k, t]) => (
                  <a key={k} className="btn btn-outline" href={`#${k}`} target="_blank" rel="noopener noreferrer"><Icon name="eye" size={16} />{t}</a>
                ))}
              </div>
              <small>Pages show what is saved. Have the wording checked by someone who knows Indian consumer and data law.</small>
            </Feature>
          </>;
        })()}

        {err && <p className="adm-err" role="alert">{err}</p>}
        <div className={`sd-save${dirty ? " show" : note ? " show done" : ""}`} role="status">
          {dirty ? <>
            <span>{changed === 1 ? "1 part changed" : `${changed} parts changed`}, not saved yet</span>
            <button type="button" className="btn sd-undo" onClick={() => { setF(saved); setErr(""); }}>Undo</button>
            <button className="btn sd-go" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
          </> : note ? <span><Icon name="check" size={16} /> {note}</span> : null}
        </div>
      </form>
      {picking && <MediaPicker onClose={() => setPicking(false)} onPick={(m) => { set("popup", "image", m.url); setPicking(false); }} />}
      <OfferPopup popup={preview ? f.popup : null} open={preview} onClose={() => setPreview(false)} />
    </>
  );
}

const NAV = [
  ["orders", "Orders", "bag", "Everything customers have ordered, and what to do next."],
  ["sales", "Sales", "chart", "What you have sold, week by week, month by month or year by year, and what coupons gave away."],
  ["visitors", "Visitors", "eye", "How many people came, what they looked at and where they gave up."],
  ["stock", "Products", "box", "Perfumes, sizes, prices and stock."],
  ["hero", "Hero banner", "slides", "The rotating slides at the top of the homepage."],
  ["design", "Store design", "store", "What your store shows and offers. Switch features on and off."],
  ["sections", "Sections", "layers", "The collections shown as filters in the shop."],
  ["photos", "Photos", "image", "Your library of bottle pictures."],
  ["coupons", "Coupons", "ticket", "Discount codes for checkout."],
  ["subscribers", "Subscribers", "mail", "People who joined the newsletter."],
  ["reviews", "Reviews", "star", "What customers say about their perfumes. Approve before they show."],
];
const PAGES = { orders: Orders, sales: Sales, visitors: Visitors, stock: Products, hero: HeroSlides, design: StoreDesign, sections: Sections, photos: Photos, coupons: Coupons, subscribers: Subscribers, reviews: Reviews };

/** Goes to the home page, then signs out: done while the panel still shows, it would lead to the sign-in form instead. */
const leaveAndSignOut = () => { window.addEventListener("hashchange", () => signOut(), { once: true }); window.location.hash = ""; };

export default function AdminPanel({ user }) {
  const [tab, setTab] = useState("orders");
  const [toConfirm, setToConfirm] = useState(0);
  const [toReview, setToReview] = useState(0);
  // The count of new orders beside "Orders", checked every minute and when the tab comes back.
  useEffect(() => {
    const load = () => api("/stats").then((d) => { setToConfirm(d.byStatus?.pending || 0); setToReview(d.reviewsPending || 0); }).catch(() => {});
    load();
    const t = setInterval(load, 60_000);
    const onShow = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onShow);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", onShow); };
  }, [tab]);
  useEffect(() => { document.title = `${NAV.find((n) => n[0] === tab)[1]} · Admin · Pathan Perfumes`; window.scrollTo(0, 0); }, [tab]);
  const Page = PAGES[tab];
  const note = NAV.find((n) => n[0] === tab)[3];
  return (
    <div className="adm">
      <aside className="adm-side">
        <a className="adm-brand" href="#" aria-label="Pathan Perfumes, back to the store">
          <Mark className="adm-mark" />
          <span><b>Pathan Perfumes</b><span>Store admin</span></span>
        </a>
        <nav className="adm-nav" aria-label="Admin sections">
          {NAV.map(([k, label, icon]) => (
            <button key={k} type="button" className={tab === k ? "on" : ""} aria-current={tab === k ? "page" : undefined} onClick={() => setTab(k)}>
              <Icon name={icon} size={20} /><span>{label}</span>
              {k === "orders" && toConfirm > 0 && <i className="adm-badge" aria-label={`${toConfirm} to confirm`}>{toConfirm}</i>}
              {k === "reviews" && toReview > 0 && <i className="adm-badge" aria-label={`${toReview} waiting`}>{toReview}</i>}
            </button>
          ))}
        </nav>
        <div className="adm-me">
          <span className="adm-who"><span className="adm-av" aria-hidden="true">{(user.name || "A").trim()[0].toUpperCase()}</span>{user.name}</span>
          <a className="adm-back" href="#" aria-label="Back to store"><Icon name="store" size={18} /><span>Back to store</span></a>
          <button type="button" className="adm-back adm-out" onClick={leaveAndSignOut}><Icon name="exit" size={18} /><span>Sign out</span></button>
        </div>
      </aside>
      <main className="adm-main">
        <p className="adm-eye">{note}</p>
        <div className="adm-view" key={tab}><Page /></div>
      </main>
    </div>
  );
}
