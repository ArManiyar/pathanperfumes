import { useCallback, useEffect, useState } from "react";
import "./admin.css";
import { imgUrl } from "../lib/media.js";
import { authFetch } from "../auth/session.js";
import { OfferPopup } from "../components/OfferPopup.jsx";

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

async function uploadPhoto(file) {
  if (!PHOTO_TYPES.split(",").includes(file.type)) throw new Error(`${file.name}: use a JPG, PNG, WebP or GIF photo`);
  const body = await shrink(file);
  let res;
  try {
    res = await authFetch(`/api/admin/media?name=${encodeURIComponent(file.name)}`, {
      method: "POST", headers: { "Content-Type": body.type || file.type }, body,
    });
  } catch { throw new Error("Cannot reach the server. Check your connection and try again."); }
  const data = await res.json().catch(() => ({}));
  if (res.status === 413) throw new Error(`${file.name} is too large (6 MB at most)`);
  if (!res.ok) throw new Error(data.error || "Upload failed");
  return data;
}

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

function Detail({ id, onClose, onChanged }) {
  const [o, setO] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(null);

  useEffect(() => {
    setO(null); setForm(null); setErr("");
    api(`/orders/${id}`).then(setO).catch((e) => setErr(e.message));
  }, [id]);

  const run = async (path, body) => {
    setBusy(true); setErr("");
    try { setO(await api(path, { method: "PATCH", body })); setForm(null); onChanged(); }
    catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const send = (body) => run(`/orders/${id}/status`, body);
  const choose = (to) => (["shipped", "cancelled", "returned"].includes(to) ? setForm({ to, courier: "", trackingNo: "", expectedDelivery: "", note: "" }) : send({ to }));
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <aside className="adm-detail" role="dialog" aria-label="Order details">
      <button className="adm-x" type="button" onClick={onClose} aria-label="Close order">×</button>
      {!o ? <p className="muted">{err || "Loading order…"}</p> : (
        <>
          <h2>{o.orderNo}</h2>
          <p className="muted">Placed {when(o.createdAt)}</p>
          <Steps status={o.status} />
          {err && <p className="adm-err" role="alert">{err}</p>}

          {form ? (
            <form className="adm-form" onSubmit={(e) => { e.preventDefault(); send(form); }}>
              <h3>{VERB[form.to]}</h3>
              {form.to === "shipped" && (<>
                <label>Courier<input required value={form.courier} onChange={set("courier")} placeholder="e.g. Delhivery" /></label>
                <label>Tracking number<input required value={form.trackingNo} onChange={set("trackingNo")} /></label>
                <label>Expected delivery<input required type="date" value={form.expectedDelivery} onChange={set("expectedDelivery")} min={indiaDay(0)} max={indiaDay(60)} />
                  <small className="muted">The customer sees this on the site, in My orders and in the shipped email.</small></label>
              </>)}
              {form.to !== "shipped" && <label>Reason<input required value={form.note} onChange={set("note")} placeholder="Shown in the order history" /></label>}
              <div className="adm-row">
                <button className="btn btn-dark" disabled={busy}>{VERB[form.to]}</button>
                <button className="btn btn-outline" type="button" onClick={() => setForm(null)}>Back</button>
              </div>
            </form>
          ) : o.nextStatuses.length > 0 && (
            <div className="adm-row">
              {o.nextStatuses.map((to) => (
                <button key={to} disabled={busy} onClick={() => choose(to)}
                  className={`btn ${["cancelled", "returned"].includes(to) ? "btn-outline" : "btn-dark"}`}>{VERB[to]}</button>
              ))}
            </div>
          )}

          <h3>Customer</h3>
          <p>{o.customer.name}<br />
            <a href={`tel:${o.customer.phone}`}>{o.customer.phone}</a> · <a href={`https://wa.me/${o.customer.phone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer">WhatsApp</a>
            {o.customer.email && <><br />{o.customer.email}</>}</p>
          <p className="muted">{o.address.line1}, {o.address.city}, {o.address.state} {o.address.pincode}</p>

          <h3>Items</h3>
          <ul className="lines">
            {o.items.map((i) => (
              <li key={i.sku}><span>{i.name}, {i.sizeMl} ml<small>{i.sku} · {inr(i.unitPrice)} × {i.qty}</small></span><b>{inr(i.unitPrice * i.qty)}</b></li>
            ))}
            {o.discount > 0 && <li className="sum"><span>Discount{o.couponCode ? ` (${o.couponCode})` : ""}</span><b>−{inr(o.discount)}</b></li>}
            <li className="sum"><span>Shipping</span><b>{o.shippingFee ? inr(o.shippingFee) : "Free"}</b></li>
            <li className="sum total"><span>Total</span><b>{inr(o.total)}</b></li>
          </ul>

          <h3>Payment</h3>
          <div className="adm-row">
            <span>{o.payment.method === "cod" ? "Cash on delivery" : "Online (Razorpay)"}</span><Pill s={o.payment.status} />
            {o.payment.status === "unpaid" && !["awaiting", "cancelled", "returned"].includes(o.status) &&
              <button className="btn btn-outline" disabled={busy} onClick={() => run(`/orders/${id}/payment`, { to: "paid" })}>Mark as paid</button>}
            {o.payment.status === "paid" && ["cancelled", "returned"].includes(o.status) &&
              <button className="btn btn-outline" disabled={busy} onClick={() => run(`/orders/${id}/payment`, { to: "refunded" })}>Record refund</button>}
          </div>

          {o.payment.razorpayPaymentId && <p className="muted">Razorpay payment {o.payment.razorpayPaymentId}{o.payment.paidAt ? `, ${when(o.payment.paidAt)}` : ""}</p>}
          {o.status === "awaiting" && <p className="muted">The customer has not paid yet. The order is cancelled and its stock released if no payment arrives in time.</p>}

          {o.courier && <><h3>Shipment</h3><p>{o.courier}, tracking {o.trackingNo}{o.expectedDelivery && <><br />Expected delivery {shortDay(o.expectedDelivery)}</>}</p></>}

          <h3>History</h3>
          <ul className="log">
            {o.events.map((e, i) => (
              <li key={i}><b>{LABEL[e.to]}</b> <span className="muted">{when(e.at)}{e.by ? ` · ${e.by}` : ""}</span>{e.note && <small>{e.note}</small>}</li>
            ))}
          </ul>
        </>
      )}
    </aside>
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

      {sel && <Detail id={sel} onClose={() => setSel(null)} onChanged={load} />}
    </>
  );
}

const CATS = ["men", "women", "unisex", "attar", "gift-set"];
const blankForm = (sectionId = "") => ({ name: "", brand: "", category: "unisex", sectionId, description: "", image: "", top: "", heart: "", base: "", isActive: true,
  variants: [{ id: null, sizeMl: "50", price: "", stock: "0", sku: "" }] });
const toForm = (p) => ({ name: p.name, brand: p.brand || "", category: p.category, sectionId: p.sectionId || "", description: p.description || "", image: p.image || "",
  top: p.notes.top || "", heart: p.notes.heart || "", base: p.notes.base || "", isActive: p.isActive,
  variants: p.variants.map((v) => ({ id: v.id, sizeMl: String(v.sizeMl), price: String(v.price), stock: String(v.stock), sku: v.sku })) });
const skuFor = (name, ml) => `${name.toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 16)}-${ml}ML`;

function ProductForm({ product, sections = [], defaultSectionId = "", onClose, onSaved }) {
  const [f, setF] = useState(product ? toForm(product) : blankForm(defaultSectionId));
  const [picking, setPicking] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const setV = (i, k) => (e) => setF({ ...f, variants: f.variants.map((v, j) => (j === i ? { ...v, [k]: e.target.value } : v)) });
  const addSize = () => setF({ ...f, variants: [...f.variants, { id: null, sizeMl: "", price: "", stock: "0", sku: "" }] });
  const dropSize = (i) => setF({ ...f, variants: f.variants.filter((_, j) => j !== i) });

  const onFile = async (e) => {
    const file = e.target.files?.[0]; e.target.value = "";
    if (!file) return;
    setUploading(true); setErr("");
    try { const m = await uploadPhoto(file); setF((cur) => ({ ...cur, image: m.url })); }
    catch (e2) { setErr(e2.message); } finally { setUploading(false); }
  };

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr("");
    const body = {
      name: f.name, brand: f.brand, category: f.category, sectionId: f.sectionId || null, description: f.description, image: f.image, isActive: f.isActive,
      notes: { top: f.top, heart: f.heart, base: f.base },
      variants: f.variants.map((v) => ({ id: v.id, sizeMl: Number(v.sizeMl), price: Number(v.price), stock: Number(v.stock || 0), sku: v.sku.trim() || skuFor(f.name, v.sizeMl) })),
    };
    try { await api(product ? `/products/${product.id}` : "/products", { method: product ? "PUT" : "POST", body }); onSaved(); }
    catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  };

  return (
    <aside className="adm-detail" role="dialog" aria-label={product ? "Edit perfume" : "Add perfume"}>
      <button className="adm-x" type="button" onClick={onClose} aria-label="Close">×</button>
      <h2>{product ? "Edit perfume" : "Add perfume"}</h2>
      <form className="pform" onSubmit={submit}>
        <label>Name<input required maxLength={160} value={f.name} onChange={set("name")} /></label>
        <div className="pform-two">
          <label>Brand<input maxLength={120} value={f.brand} onChange={set("brand")} /></label>
          <label>Category<select value={f.category} onChange={set("category")}>{CATS.map((c) => <option key={c}>{c}</option>)}</select></label>
        </div>
        <label>Description<textarea rows={3} maxLength={4000} value={f.description} onChange={set("description")} /></label>
        <label>Section
          <select value={f.sectionId} onChange={set("sectionId")}>
            <option value="">No section (shown under “More Perfumes”)</option>
            {sections.map((sec) => <option key={sec.id} value={sec.id}>{sec.name}</option>)}
          </select>
        </label>
        <div className="photo-field">
          <span>Photo</span>
          <div className="photo-row">
            <div className="photo-prev">{f.image ? <img src={imgUrl(f.image)} alt="Selected photo" /> : <small>No photo yet</small>}</div>
            <div className="photo-actions">
              <label className="btn btn-outline">{uploading ? "Uploading…" : "Upload photo"}
                <input type="file" accept={PHOTO_TYPES} hidden disabled={uploading} onChange={onFile} /></label>
              <button type="button" className="btn btn-outline" onClick={() => setPicking(true)}>Choose from library</button>
              {f.image && <button type="button" className="btn btn-outline" onClick={() => setF({ ...f, image: "" })}>Remove photo</button>}
            </div>
          </div>
          <details>
            <summary>Use a link to a photo instead</summary>
            <input type="text" inputMode="url" maxLength={1000} aria-label="Photo link" value={f.image} onChange={set("image")} placeholder="https://" />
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
          <div className="vrow" key={v.id || `new${i}`}>
            <input required type="number" min="1" aria-label="Size in ml" value={v.sizeMl} onChange={setV(i, "sizeMl")} />
            <input required type="number" min="0" step="any" aria-label="Price in rupees" value={v.price} onChange={setV(i, "price")} />
            <input required type="number" min="0" aria-label="Stock" value={v.stock} onChange={setV(i, "stock")} />
            <input aria-label="SKU" maxLength={64} placeholder="Made for you" value={v.sku} onChange={setV(i, "sku")} />
            <button type="button" className="btn btn-outline" disabled={f.variants.length < 2} onClick={() => dropSize(i)} aria-label="Remove this size">×</button>
          </div>
        ))}
        <button type="button" className="btn btn-outline" onClick={addSize}>Add another size</button>

        <label className="check"><input type="checkbox" checked={f.isActive} onChange={(e) => setF({ ...f, isActive: e.target.checked })} /> Show in the store</label>
        {err && <p className="adm-err" role="alert">{err}</p>}
        <div className="adm-row">
          <button className="btn btn-dark" disabled={busy}>{busy ? "Saving…" : product ? "Save changes" : "Add perfume"}</button>
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
        </div>
      </form>
      {picking && <MediaPicker onClose={() => setPicking(false)} onPick={(m) => { setF({ ...f, image: m.url }); setPicking(false); }} />}
    </aside>
  );
}

function MediaPicker({ onPick, onClose }) {
  const [items, setItems] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => { api("/media").then((d) => setItems(d.items)).catch((e) => setErr(e.message)); }, []);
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

  const shown = (rows || []).filter((p) => `${p.name} ${p.brand}`.toLowerCase().includes(q.trim().toLowerCase())
    && (!sec || (sec === "none" ? !p.sectionId : p.sectionId === sec)));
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
      {err && <p className="adm-err" role="alert">{err}</p>}

      {shown.map((p) => (
        <section className="prod" key={p.id}>
          <div className="prod-head">
            <div className="prod-id">
              {p.image && <img className="prod-thumb" src={imgUrl(p.image)} alt="" />}
              <div><b className="prod-name">{p.name}</b><small>{p.brand ? `${p.brand} · ` : ""}{p.category} · {sectionName(p) || "No section"}</small></div>
            </div>
            <span className={`pill pill-${p.isActive ? "delivered" : "cancelled"}`}>{p.isActive ? "Live" : "Hidden"}</span>
            <div className="adm-row tight">
              <button className="btn btn-outline" onClick={() => setEdit({ product: p })}>Edit</button>
              <button className="btn btn-outline" onClick={() => toggle(p)}>{p.isActive ? "Hide" : "Show"}</button>
              <button className="btn btn-outline" onClick={() => remove(p)}>Delete</button>
            </div>
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Size</th><th className="hide-sm">SKU</th><th>Price</th><th>In stock</th><th>Add stock</th></tr></thead>
              <tbody>
                {p.variants.map((v) => (
                  <tr key={v.id} className="plain">
                    <td>{v.sizeMl} ml</td><td className="hide-sm">{v.sku}</td><td>{inr(v.price)}</td>
                    <td><b>{v.stock}</b> {v.stock === 0 ? <span className="pill pill-returned">Sold out</span> : v.stock <= 5 && <span className="pill pill-pending">Low</span>}</td>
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
      {rows && !shown.length && <p className="empty">{q ? "No perfume matches that search." : "No perfumes yet. Press Add perfume to create your first one."}</p>}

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
      <p className="muted">Sections are the headings on your homepage (for example “Best Sellers” or “Attars”). Put each perfume in one and it appears under that heading, in the order shown here.</p>
      <form className="adm-row" onSubmit={add}>
        <input aria-label="New section name" maxLength={80} placeholder="New section name, e.g. Attars" value={name} onChange={(e) => setName(e.target.value)} style={{ maxWidth: 320 }} />
        <button className="btn btn-dark" disabled={busy || !name.trim()}>Add section</button>
      </form>
      {err && <p className="adm-err" role="alert">{err}</p>}

      {(secs || []).map((sec, i) => (
        <section className="prod" key={sec.id}>
          <div className="prod-head">
            {rename?.id === sec.id ? (
              <form className="adm-row tight" style={{ flex: 1 }} onSubmit={saveName}>
                <input autoFocus aria-label="Section name" maxLength={80} value={rename.name} onChange={(e) => setRename({ ...rename, name: e.target.value })} style={{ maxWidth: 300 }} />
                <button className="btn btn-dark" disabled={busy}>Save</button>
                <button type="button" className="btn btn-outline" onClick={() => setRename(null)}>Cancel</button>
              </form>
            ) : (
              <div style={{ flex: 1, minWidth: 180 }}><b className="prod-name">{sec.name}</b><small>{sec.productCount} perfume{sec.productCount === 1 ? "" : "s"}{sec.productCount === 0 ? " · not shown in the store until it has one" : ""}</small></div>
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

  const onFiles = async (e) => {
    const files = [...(e.target.files || [])]; e.target.value = "";
    if (!files.length) return;
    const problems = [];
    for (let i = 0; i < files.length; i++) {
      setStatus(`Uploading ${i + 1} of ${files.length}…`);
      try { await uploadPhoto(files[i]); } catch (e2) { problems.push(e2.message); }
    }
    setStatus(""); setErr(problems.join(" · ")); load();
  };
  const del = (m) => window.confirm(m.usedBy ? `${m.filename} is used by ${m.usedBy} perfume${m.usedBy > 1 ? "s" : ""}. If you delete it they go back to the drawn bottle. Delete it?` : `Delete ${m.filename}?`)
    && api(`/media/${m.id}`, { method: "DELETE" }).then(() => { setErr(""); load(); }).catch((e) => setErr(e.message));

  return (
    <>
      <header className="adm-head"><h1>Photos</h1>
        <label className="btn btn-dark">{status || "Upload photos"}<input type="file" accept={PHOTO_TYPES} multiple hidden disabled={!!status} onChange={onFiles} /></label>
      </header>
      <p className="muted">Upload pictures of your perfume bottles here, then pick them when you add or edit a perfume. Large photos are shrunk automatically. JPG, PNG, WebP or GIF.</p>
      {err && <p className="adm-err" role="alert">{err}</p>}
      {items && !items.length && <p className="empty">No photos yet. Press Upload photos and choose one or more pictures.</p>}
      <ul className="gallery big">
        {(items || []).map((m) => (
          <li key={m.id}>
            <img src={imgUrl(m.url)} alt={m.filename} loading="lazy" />
            <b title={m.filename}>{m.filename}</b>
            <small>{kb(m.size)} · {m.usedBy ? `Used by ${m.usedBy} perfume${m.usedBy > 1 ? "s" : ""}` : "Not used yet"}</small>
            <button className="btn btn-outline" onClick={() => del(m)}>Delete</button>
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
    <aside className="adm-detail" role="dialog" aria-label={slide ? "Edit slide" : "Add slide"}>
      <button className="adm-x" type="button" onClick={onClose} aria-label="Close">×</button>
      <h2>{slide ? "Edit slide" : "Add slide"}</h2>
      <form className="pform" onSubmit={submit}>
        <label>What is this slide for?
          <select value={f.kind} onChange={set("kind")}>{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </label>
        <label>Headline
          <input required maxLength={120} value={f.title} onChange={set("title")} placeholder={`e.g. ${hint.title}`} />
        </label>
        <div className="pform-two">
          <label>Badge<input maxLength={40} value={f.badge} onChange={set("badge")} placeholder={`e.g. ${hint.badge || "NEW"}`} /></label>
          <label>Small heading<input maxLength={60} value={f.eyebrow} onChange={set("eyebrow")} placeholder={`e.g. ${hint.eyebrow}`} /></label>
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
        <div className="adm-row">
          <button className="btn btn-dark" disabled={busy}>{busy ? "Saving…" : slide ? "Save changes" : "Add slide"}</button>
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
        </div>
      </form>
      {picking && <MediaPicker onClose={() => setPicking(false)} onPick={(m) => { setF({ ...f, image: m.url }); setPicking(false); }} />}
    </aside>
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
      <p className="muted">The big banner at the top of your homepage. Add a slide for each discount offer or premium perfume you want to show off; they rotate automatically, in the order below. With no slides showing, the website shows the first five perfumes in your shop.</p>
      {slides && <p className="muted">{showing ? `${showing} slide${showing > 1 ? "s" : ""} showing on the website now.` : "No slides are showing now, so visitors see the first five perfumes in your shop."}</p>}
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

// ---------- store design: how the storefront moves, which sections show, and the offer popup ----------
const MOTION = [
  ["full", "Full", "Pictures rise into place as visitors scroll, product photos lean toward the mouse, the offer photo closes in like the hero picture."],
  ["gentle", "Gentle", "Things fade in where they are. Nothing slides or tilts. A good choice if the store feels busy."],
  ["off", "Off", "The store stays still. Hover colours still change so buttons feel alive."],
];
const SECTION_LABEL = [
  ["trust", "Our promises", "The row under the banner: authentic, returns, delivery and so on."],
  ["notes", "Three moments", "How a fragrance opens, settles and stays. Hiding it also removes “Notes” from the menu."],
  ["house", "The house", "The photo and the story about Pathan Perfumes. Hiding it also removes “The House” from the menu."],
  ["newsletter", "Newsletter", "The email sign-up for new arrivals and offers."],
];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function StoreDesign() {
  const [saved, setSaved] = useState(null);
  const [f, setF] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [picking, setPicking] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState(false);

  const take = (d) => { const s = { motion: d.motion, hover: d.hover, sections: d.sections, popup: d.popup }; setSaved(s); setF(s); };
  useEffect(() => { api("/settings").then(take).catch((e) => setErr(e.message)); }, []);
  if (!f) return <><header className="adm-head"><h1>Store design</h1></header>{err ? <p className="adm-err" role="alert">{err}</p> : <p className="empty">Loading…</p>}</>;

  const dirty = !same(f, saved);
  const pop = (k) => (e) => setF({ ...f, popup: { ...f.popup, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value } });
  const onFile = async (e) => {
    const file = e.target.files?.[0]; e.target.value = "";
    if (!file) return;
    setUploading(true); setErr("");
    try { const m = await uploadPhoto(file); setF((cur) => ({ ...cur, popup: { ...cur.popup, image: m.url } })); }
    catch (e2) { setErr(e2.message); } finally { setUploading(false); }
  };
  const save = async (e) => {
    e.preventDefault(); setBusy(true); setErr(""); setNote("");
    try { take(await api("/settings", { method: "PUT", body: { ...f, popup: { ...f.popup, delay: Number(f.popup.delay) || 0 } } })); setNote("Saved. Visitors see the changes the next time they open or refresh the store."); }
    catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  };

  return (
    <>
      <header className="adm-head"><h1>Store design</h1></header>
      <p className="muted">Choose how your store moves and what it shows. Colours, fonts and layout stay as designed.</p>
      <form className="pform design" onSubmit={save}>
        <fieldset className="design-group">
          <legend>Motion</legend>
          <div className="design-opts">
            {MOTION.map(([k, label, hint]) => (
              <label key={k} className={`design-opt${f.motion === k ? " on" : ""}`}>
                <input type="radio" name="motion" value={k} checked={f.motion === k} onChange={() => setF({ ...f, motion: k })} />
                <b>{label}</b><small>{hint}</small>
              </label>
            ))}
          </div>
          <small>Visitors who have asked their phone or computer for less motion always get the gentle version.</small>
        </fieldset>

        <fieldset className="design-group">
          <legend>Hover effects</legend>
          <label className="check"><input type="checkbox" checked={f.hover} onChange={(e) => setF({ ...f, hover: e.target.checked })} /> Animate on mouse hover</label>
          <small>Product pictures lift and lean toward the mouse, and copper and white buttons catch the light. Only on computers with a mouse; phones are not affected.</small>
        </fieldset>

        <fieldset className="design-group">
          <legend>Homepage sections</legend>
          {SECTION_LABEL.map(([k, label, hint]) => (
            <label key={k} className="check check--hint">
              <input type="checkbox" checked={f.sections[k]} onChange={(e) => setF({ ...f, sections: { ...f.sections, [k]: e.target.checked } })} />
              <span>{label}<small>{hint}</small></span>
            </label>
          ))}
          <small>The banner, the shop and the footer always show.</small>
        </fieldset>

        <fieldset className="design-group">
          <legend>Offer popup</legend>
          <label className="check"><input type="checkbox" checked={f.popup.enabled} onChange={pop("enabled")} /> Show a popup to visitors</label>
          <small>It opens once per visitor, after the delay below, and never while their bag or the sign-in window is open. When you change the words or photo, everyone sees it once more.</small>
          <div className="pform-two">
            <label>Small line<input maxLength={60} value={f.popup.lead} onChange={pop("lead")} placeholder="e.g. This week only" /></label>
            <label>Headline<input maxLength={80} value={f.popup.title} onChange={pop("title")} placeholder="e.g. 20% off every attar" required={f.popup.enabled} /></label>
          </div>
          <small className="muted">The small line starts the sentence and the headline finishes it, like “This week only / 20% off every attar”.</small>
          <label>Message<textarea rows={3} maxLength={240} value={f.popup.text} onChange={pop("text")} placeholder="e.g. Every attar and oud, in every size. Ends Sunday night." /></label>
          <div className="pform-two">
            <label>Coupon code (optional)<input maxLength={30} value={f.popup.code} onChange={pop("code")} placeholder="e.g. ATTAR20" /></label>
            <label>Delay (seconds)<input type="number" min={0} max={120} step={1} value={f.popup.delay} onChange={pop("delay")} /></label>
          </div>
          <small className="muted">The code must also exist under Coupons. Visitors can copy it with one tap.</small>
          <div className="photo-field">
            <span>Popup photo (optional)</span>
            <div className="photo-row">
              <div className="photo-prev">{f.popup.image ? <img src={imgUrl(f.popup.image)} alt="Selected photo" /> : <small>No photo</small>}</div>
              <div className="photo-actions">
                <label className="btn btn-outline">{uploading ? "Uploading…" : "Upload photo"}
                  <input type="file" accept={PHOTO_TYPES} hidden disabled={uploading} onChange={onFile} /></label>
                <button type="button" className="btn btn-outline" onClick={() => setPicking(true)}>Choose from library</button>
                {f.popup.image && <button type="button" className="btn btn-outline" onClick={() => setF({ ...f, popup: { ...f.popup, image: "" } })}>Remove photo</button>}
              </div>
            </div>
            <small>A bottle on a plain background looks best. Without a photo, the popup is a smaller card with words only.</small>
          </div>
          <div className="pform-two">
            <label>Button text<input maxLength={40} value={f.popup.ctaLabel} onChange={pop("ctaLabel")} placeholder="Shop now" /></label>
            <label>Button link<input maxLength={300} value={f.popup.ctaLink} onChange={pop("ctaLink")} placeholder="#shop" /></label>
          </div>
          <small className="muted">Link to a part of the store with <b>#shop</b>, or to any page with https://…. Leave empty to go to the shop.</small>
          <div className="adm-row"><button type="button" className="btn btn-outline" disabled={!f.popup.title} onClick={() => setPreview(true)}>Preview popup</button>
            {!f.popup.title && <small>Write a headline to preview.</small>}</div>
        </fieldset>

        {err && <p className="adm-err" role="alert">{err}</p>}
        <div className="adm-row design-save">
          <button className="btn btn-dark" disabled={busy || !dirty}>{busy ? "Saving…" : "Save changes"}</button>
          {dirty && <button type="button" className="btn btn-outline" onClick={() => { setF(saved); setNote(""); }}>Undo changes</button>}
          <span className="muted" role="status">{dirty ? "You have unsaved changes." : note}</span>
        </div>
      </form>
      {picking && <MediaPicker onClose={() => setPicking(false)} onPick={(m) => { setF({ ...f, popup: { ...f.popup, image: m.url } }); setPicking(false); }} />}
      <OfferPopup popup={preview ? f.popup : null} open={preview} onClose={() => setPreview(false)} />
    </>
  );
}

export default function AdminPanel({ user }) {
  const [tab, setTab] = useState("orders");
  return (
    <div className="adm">
      <aside className="adm-side">
        <p className="adm-brand">Pathan Perfumes<small>Store admin</small></p>
        <nav aria-label="Admin sections">
          <button className={tab === "orders" ? "on" : ""} onClick={() => setTab("orders")}>Orders</button>
          <button className={tab === "stock" ? "on" : ""} onClick={() => setTab("stock")}>Products</button>
          <button className={tab === "hero" ? "on" : ""} onClick={() => setTab("hero")}>Hero banner</button>
          <button className={tab === "design" ? "on" : ""} onClick={() => setTab("design")}>Store design</button>
          <button className={tab === "sections" ? "on" : ""} onClick={() => setTab("sections")}>Sections</button>
          <button className={tab === "photos" ? "on" : ""} onClick={() => setTab("photos")}>Photos</button>
          <button className={tab === "coupons" ? "on" : ""} onClick={() => setTab("coupons")}>Coupons</button>
          <button className={tab === "subscribers" ? "on" : ""} onClick={() => setTab("subscribers")}>Subscribers</button>
        </nav>
        <div className="adm-me">{user.name}<a href="#">Back to store</a></div>
      </aside>
      <main className="adm-main">{tab === "orders" ? <Orders /> : tab === "stock" ? <Products /> : tab === "hero" ? <HeroSlides /> : tab === "design" ? <StoreDesign /> : tab === "sections" ? <Sections /> : tab === "photos" ? <Photos /> : tab === "coupons" ? <Coupons /> : <Subscribers />}</main>
    </div>
  );
}
