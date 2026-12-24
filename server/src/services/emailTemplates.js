import { fileURLToPath } from "url";

/**
 * The look of every email, to customers and to the owner. Pure functions: facts in, { subject, text, html, attachments } out, nothing is sent here.
 * Built from tables with inline styles because Gmail and Outlook ignore flexbox, grid, SVG and most <style> rules.
 * The logo travels inside the email (cid:), so it shows even before the store has a public address.
 */

const C = { ink: "#1F1A17", muted: "#66594F", copper: "#9A5428", night: "#151210", silk: "#F6F1EC", line: "#E8E0D8", page: "#EDE7E1", tile: "#EADFD5", rail: "#D6C9BD" };
const SERIF = "'Cormorant Garamond',Georgia,'Times New Roman',serif";
const SANS = "'Hanken Grotesk',-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

const asset = (name) => fileURLToPath(new URL(`../assets/${name}`, import.meta.url));
const LOGO = { filename: "pathan-perfumes.png", path: asset("email-logo.png"), cid: "logo@pathanperfumes", contentDisposition: "inline" };
const MARK = { filename: "pathan-mark.png", path: asset("email-mark.png"), cid: "mark@pathanperfumes", contentDisposition: "inline" };

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const inr = (n) => `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const indiaDate = (d) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "long", year: "numeric" }).format(new Date(d));
/** A "YYYY-MM-DD" day as "Wednesday, 24 December": a calendar day, so no time zone moves it. */
const dayName = (ymd) => new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(`${ymd}T00:00:00Z`));
const firstName = (name) => String(name || "").trim().split(/\s+/)[0] || "there";
const phoneText = (digits) => (/^91\d{10}$/.test(digits) ? `+91 ${digits.slice(2, 7)} ${digits.slice(7)}` : `+${digits}`);
const waUrl = (ctx, message) => `https://wa.me/${ctx.whatsapp}?text=${encodeURIComponent(message)}`;

// ---------- building blocks ----------
const table = (inner, { style = "", width = "100%", attrs = "" } = {}) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="${width}" ${attrs} style="border-collapse:separate;${style}">${inner}</table>`;
const row = (inner, style = "") => `<tr><td style="${style}">${inner}</td></tr>`;
const p = (html, color = C.ink) => `<p style="margin:0;font:400 16px/1.6 ${SANS};color:${color}">${html}</p>`;
const label = (t, color = C.muted) => `<div style="font:600 12px/1.4 ${SANS};letter-spacing:.12em;text-transform:uppercase;color:${color}">${esc(t)}</div>`;
const h1 = (t) => `<h1 class="h1" style="margin:12px 0;font:600 38px/1.1 ${SERIF};color:${C.ink}">${esc(t)}</h1>`;
const link = (href, t, style = "") => `<a href="${esc(href)}" style="color:${C.copper};${style}">${esc(t)}</a>`;
const button = (href, t) =>
  table(`<tr><td bgcolor="${C.copper}" style="border-radius:999px;background:${C.copper}"><a href="${esc(href)}" style="display:inline-block;padding:14px 28px;font:600 16px/1.2 ${SANS};color:#ffffff;text-decoration:none;border-radius:999px">${esc(t)}</a></td></tr>`, { width: "auto" });
const box = (inner, { fill = C.silk, border = "", pad = "18px 20px", radius = 14, width } = {}) =>
  table(`<tr><td ${fill ? `bgcolor="${fill}"` : ""} style="${fill ? `background:${fill};` : ""}${border ? `border:1px solid ${border};` : ""}border-radius:${radius}px;padding:${pad}">${inner}</td></tr>`, { width });
const stack = (parts) => parts.filter(Boolean).map((x, i) => `<div style="${i ? "padding-top:24px" : ""}">${x}</div>`).join("");
const facts = (rows) => table(rows.map(([k, v, strong]) =>
  `<tr><td style="padding:4px 12px 4px 0;font:${strong ? 700 : 400} ${strong ? 16 : 15}px/1.5 ${SANS};color:${strong ? C.ink : C.muted}">${esc(k)}</td><td align="right" style="padding:4px 0;font:${strong ? 700 : 400} ${strong ? 16 : 15}px/1.5 ${SANS};color:${C.ink}">${esc(v)}</td></tr>`).join(""));

/** Two or three tiles side by side; they stack on phones that honour the media query. */
const columns = (cells) => table(`<tr>${cells.map((c, i) =>
  `<td class="col" valign="top" width="${Math.floor(100 / cells.length)}%" style="padding-left:${i ? 12 : 0}px">${c}</td>`).join("")}</tr>`);

/** `staff`: an email to the owner, whose foot leaves out the customer's help and shop links. */
function shell({ title, preview, body, why, ctx, staff = false }) {
  const nav = [...ctx.collections, ...(ctx.collections.length ? [] : [{ name: "Shop", url: `${ctx.storeUrl}/#shop` }]), { name: "My orders", url: `${ctx.storeUrl}/#orders` }];
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(title)}</title>
<!--[if !mso]><!--><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600&amp;family=Hanken+Grotesk:wght@400;500;600;700&amp;display=swap"><!--<![endif]-->
<style>@media (max-width:620px){.outer{padding:0!important}.card{border-radius:0!important}.pad{padding-left:22px!important;padding-right:22px!important}.h1{font-size:32px!important}.col{display:block!important;width:100%!important;box-sizing:border-box;padding:0 0 12px!important}.step{font-size:11px!important}}</style>
</head><body style="margin:0;padding:0;background:${C.page}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preview)}</div>
${table(`<tr><td class="outer" align="center" style="padding:40px 16px">
${table(`
${`<tr><td align="center" bgcolor="${C.night}" style="background:${C.night};padding:30px 24px 22px;border-radius:20px 20px 0 0" class="card"><a href="${esc(ctx.storeUrl)}" style="text-decoration:none;color:#ffffff;font:600 28px/1.2 ${SERIF}"><img src="cid:${LOGO.cid}" width="264" height="100" alt="Pathan Perfumes" style="display:block;border:0;width:264px;height:auto"></a></td></tr>`}
<tr><td class="pad" bgcolor="#ffffff" style="background:#ffffff;padding:40px 40px 36px">${body}</td></tr>
<tr><td align="center" bgcolor="${C.silk}" style="background:${C.silk};padding:28px 32px 32px;border-radius:0 0 20px 20px" class="card pad">
${staff ? "" : `<p style="margin:0;font:400 14px/1.5 ${SANS};color:${C.ink}">Questions? Reply to this email or WhatsApp us at ${link(waUrl(ctx, "Hello Pathan Perfumes"), phoneText(ctx.whatsapp), "white-space:nowrap")}.</p>
<p style="margin:14px 0 0;font:400 14px/1.8 ${SANS}">${nav.map((n) => link(n.url, n.name, "margin:0 10px;white-space:nowrap")).join(" ")}</p>
<div style="width:48px;height:1px;line-height:1px;font-size:1px;background:${C.line};margin:14px auto">&nbsp;</div>
`}<p style="margin:0;font:400 12px/1.6 ${SANS};color:${C.muted}">${esc(["Pathan Perfumes", ctx.address].filter(Boolean).join(" · "))}<br>${esc(why)}</p>
</td></tr>`, { width: 600, style: "width:100%;max-width:600px" })}
</td></tr>`, { attrs: `bgcolor="${C.page}"`, style: `background:${C.page}` })}
</body></html>`;
}

const footerText = (ctx, why) => ["", `Questions? Reply to this email or WhatsApp us at ${phoneText(ctx.whatsapp)}.`, "", ["Pathan Perfumes", ctx.address].filter(Boolean).join(" · "), why];

// ---------- one-time codes ----------
const codeBox = (code) => box(
  `${label("Your code")}<div style="padding-top:6px;font:700 34px/1.1 ${SANS};letter-spacing:.2em;color:${C.copper}">${esc(code)}</div>`,
  { pad: "18px 28px", radius: 16, width: "auto" });

/** Sign-up: the welcome email carries the code that confirms the address. */
export function welcomeEmail({ name, code, ttlMinutes, ctx }) {
  const title = "Welcome to Pathan Perfumes";
  const why = "You are getting this email because this address was used to create an account.";
  const lead = `Hi ${firstName(name)}, your account is ready. Enter this code on the sign-up screen to confirm your email, so we can send you order updates.`;
  const small = `This code expires in ${ttlMinutes} minutes. Do not share it with anyone. If you did not sign up, you can ignore this email.`;
  const ask = waUrl(ctx, "Hello Pathan Perfumes, please help me choose a scent. I like ");
  const tiles = ctx.collections.length ? ctx.collections : [{ name: "All perfumes", url: `${ctx.storeUrl}/#shop` }];
  const body = stack([
    `${label("Welcome", C.copper)}${h1(title)}${p(esc(lead))}`,
    codeBox(code),
    p(esc(small), C.muted),
    `<div style="border-top:1px solid ${C.line};padding-top:24px">${label("Start exploring")}<div style="padding-top:14px">${columns(tiles.map((t) =>
      box(`<a href="${esc(t.url)}" style="text-decoration:none;display:block"><span style="display:block;font:600 24px/1.1 ${SERIF};color:${C.ink}">${esc(t.name)}</span><span style="display:block;padding-top:6px;font:500 14px/1.4 ${SANS};color:${C.copper}">Browse</span></a>`, { pad: "18px" })))}</div></div>`,
    box(table(`<tr><td width="52" valign="middle"><img src="cid:${MARK.cid}" width="34" height="52" alt="" style="display:block;border:0"></td><td valign="middle"><div style="font:400 16px/1.5 ${SANS};color:#ffffff">Tell us what you like to wear and we will suggest an attar.</div><div style="padding-top:8px"><a href="${esc(ask)}" style="font:600 15px/1.4 ${SANS};color:#E3A77A">Chat with us on WhatsApp</a></div></td></tr>`), { fill: C.night, pad: "24px", radius: 16 }),
  ]);
  return {
    subject: "Welcome to Pathan Perfumes: confirm your email",
    text: [lead, "", `Your code: ${code}`, "", small, "", `Start exploring: ${ctx.storeUrl}/#shop`, ...footerText(ctx, why)].join("\n"),
    html: shell({ title, preview: `Your code is inside. It expires in ${ttlMinutes} minutes.`, body, why, ctx }),
    attachments: [LOGO, MARK],
  };
}

export function deleteCodeEmail({ name, code, ttlMinutes, ctx }) {
  const title = "Confirm deleting your account";
  const why = "You are getting this email because someone signed in to your account asked to delete it.";
  const lead = `Hi ${firstName(name)}, enter this code to confirm. Your account will then be deleted for good.`;
  const small = `This code expires in ${ttlMinutes} minutes. If you did not ask for this, do not share the code and change your password.`;
  return {
    subject: "Confirm deleting your Pathan Perfumes account",
    text: [lead, "", `Your code: ${code}`, "", small, ...footerText(ctx, why)].join("\n"),
    html: shell({ title, preview: `Your code is inside. It expires in ${ttlMinutes} minutes.`, why, ctx,
      body: stack([`${label("Your account", C.copper)}${h1(title)}${p(esc(lead))}`, codeBox(code), p(esc(small), C.muted)]) }),
    attachments: [LOGO],
  };
}

export function resetCodeEmail({ name, code, ttlMinutes, ctx }) {
  const title = "Reset your password";
  const why = "You are getting this email because someone asked to reset the password of the account that uses this address.";
  const lead = `Hi ${firstName(name)}, enter this code on the website to choose a new password.`;
  const small = `This code expires in ${ttlMinutes} minutes. If you did not ask for this, you can ignore this email: your password stays the same. Do not share the code with anyone.`;
  return {
    subject: "Your Pathan Perfumes password reset code",
    text: [lead, "", `Your code: ${code}`, "", small, ...footerText(ctx, why)].join("\n"),
    html: shell({ title, preview: `Your code is inside. It expires in ${ttlMinutes} minutes.`, why, ctx,
      body: stack([`${label("Your account", C.copper)}${h1(title)}${p(esc(lead))}`, codeBox(code), p(esc(small), C.muted)]) }),
    attachments: [LOGO],
  };
}

// ---------- orders ----------
const itemRows = (items, struck) => table(items.map((i) => {
  const photo = i.photo
    ? `<img src="${esc(i.photo)}" width="64" height="64" alt="" style="display:block;border:0;width:64px;height:64px;border-radius:12px;object-fit:contain;background:${C.tile}">`
    : `<div style="width:64px;height:64px;border-radius:12px;background:${C.tile};text-align:center;font:600 28px/64px ${SERIF};color:${C.copper}">${esc(String(i.name).trim().charAt(0).toUpperCase())}</div>`;
  const cell = `border-top:1px solid ${C.line};padding:14px 0`;
  return `<tr><td width="80" valign="middle" style="${cell}">${photo}</td><td valign="middle" style="${cell}"><div style="font:600 16px/1.4 ${SANS};color:${C.ink};${struck ? "text-decoration:line-through" : ""}">${esc(i.name)}</div><div style="font:400 14px/1.5 ${SANS};color:${C.muted}">${esc(i.sizeMl)} ml${i.qty ? ` · Qty ${esc(i.qty)}` : ""}</div></td><td align="right" valign="middle" style="${cell};padding-left:12px;white-space:nowrap;font:400 16px/1.4 ${SANS};color:${C.ink}">${esc(inr(i.unitPrice * (i.qty || 1)))}</td></tr>`;
}).join(""));

/** The one email a person asked for with "Email me when it is back". */
export function backInStockEmail({ name, brand, slug, sizeMl, price, photo, ctx }) {
  const title = `${name} is back`;
  const why = `You are getting this because you asked us to tell you when ${name} (${sizeMl} ml) is back in stock. This is the only email we will send you about it.`;
  const lead = `You asked us to tell you when ${name}${brand && brand !== "Pathan Perfumes" ? ` by ${brand}` : ""} in ${sizeMl} ml is back in stock. You can order it again now.`;
  const small = "We have not kept one aside for you, so it may sell out again.";
  const url = `${ctx.storeUrl}/perfume/${encodeURIComponent(slug)}?size=${sizeMl}`;
  return {
    subject: `Back in stock: ${name}, ${sizeMl} ml`,
    text: [lead, "", `${name} ${sizeMl} ml: ${inr(price)}`, url, "", small, ...footerText(ctx, why)].join("\n"),
    html: shell({ title, preview: `${sizeMl} ml, ${inr(price)}. You can order it again now.`, why, ctx,
      body: stack([`${label("Back in stock", C.copper)}${h1(title)}${p(esc(lead))}`, itemRows([{ name, sizeMl, unitPrice: price, photo }]), button(url, "See the perfume"), p(esc(small), C.muted)]) }),
    attachments: [LOGO],
  };
}

const STEPS = [["confirmed", "Confirmed"], ["packed", "Packed"], ["shipped", "Shipped"], ["delivered", "Delivered"]];
function progress(status) {
  const at = STEPS.findIndex(([s]) => s === status);
  const last = STEPS.length - 1;
  const rail = (show, done) => `<td valign="middle"><div style="height:3px;line-height:3px;font-size:1px;background:${show ? (done ? C.copper : C.rail) : C.silk}">&nbsp;</div></td>`;
  const cells = STEPS.map(([, name], i) => {
    const done = i < at || at === last, now = i === at && !done;
    const dot = `<td width="32"><div style="width:32px;height:32px;box-sizing:border-box;border-radius:32px;text-align:center;${done
      ? `background:${C.copper};color:#ffffff;font:700 16px/32px ${SANS}">&#10003;`
      : now ? `background:#ffffff;border:3px solid ${C.copper};color:${C.copper};font:700 20px/25px ${SANS}">&#9679;`
      : `background:#ffffff;border:2px solid ${C.rail};font-size:1px">&nbsp;`}</div></td>`;
    return `<td width="25%" valign="top">${table(`<tr>${rail(i > 0, i <= at)}${dot}${rail(i < last, i < at)}</tr>`)}<div class="step" style="padding-top:8px;text-align:center;font:${now ? 700 : 500} 13px/1.3 ${SANS};color:${i <= at ? C.ink : C.muted}">${name}</div></td>`;
  });
  return box(table(`<tr>${cells.join("")}</tr>`), { pad: "22px 8px 18px", radius: 16 });
}

const ORDER = {
  pending: { subject: "We have your order", title: "Thank you, we have your order", lead: "we have your order. We will check it and call or WhatsApp you to confirm it.", cta: "View your order" },
  confirmed: { subject: "Your order is confirmed", title: "Thank you, your order is confirmed", lead: "we have your order and are getting it ready. We will call or WhatsApp you to confirm delivery.", cta: "View your order" },
  packed: { subject: "Your order is packed", title: "Your order is packed", lead: "your order is packed and will be handed to the courier soon.", cta: "View your order", list: "In this parcel" },
  shipped: { subject: "Your order is on its way", title: "Your order is on its way", lead: "your parcel has left us and is with the courier.", cta: "Track your order", list: "In this parcel" },
  delivered: { subject: "Your order has been delivered", title: "Your order has been delivered", lead: "your parcel has arrived. We hope you enjoy your fragrance.", cta: "View your order", list: "In this parcel" },
  cancelled: { subject: "Your order has been cancelled", title: "Your order has been cancelled", list: "Cancelled items" },
  returned: { subject: "Your return has been received", title: "We have received your return", lead: "your returned order has reached us.", cta: "View your order", list: "Returned items" },
};

/**
 * "Kindly record a video when you open the parcel", in the confirmed and shipped emails: the same note as checkout and
 * the order-placed page, with the days from the owner's return rules. Returns [html, plain-text lines].
 */
function unboxNote(ctx, orderNo) {
  const r = ctx.returns || {};
  const d = (n) => `${n} ${n === 1 ? "day" : "days"}`;
  const body = `Start filming before you break the seal and keep going until every bottle is checked. If anything is damaged, leaking or not what you ordered, WhatsApp us the video${r.damageReportDays ? ` within ${d(r.damageReportDays)} of delivery` : ""} for a replacement or a full refund.`;
  const ret = r.returnDays > 0 ? `Easy returns within ${d(r.returnDays)} of delivery.` : "Damaged, leaking or wrong items are always covered.";
  const wa = waUrl(ctx, `Hello Pathan Perfumes, about order ${orderNo}: I have a problem with my parcel and have a video of opening it.`);
  const html = box(
    `<div style="font:600 17px/1.35 ${SANS};color:${C.ink}">Kindly record a video when you open the parcel</div>`
    + `<div style="padding-top:8px">${p(esc(body), C.muted)}</div>`
    + `<div style="margin-top:12px;padding-top:12px;border-top:1px solid ${C.line};font:600 15px/1.5 ${SANS};color:${C.ink}">${esc(ret)}`
    + `${r.returnsPage ? ` ${link(`${ctx.storeUrl}/#returns`, "How returns work", "font-weight:600")}` : ""}</div>`
    + `<div style="padding-top:10px">${link(wa, "Send us your video on WhatsApp", `font:600 15px/1.4 ${SANS}`)}</div>`,
    { fill: "#FBF5EF", border: "#EBD9C6", pad: "18px 20px", radius: 14 });
  const text = ["", "Kindly record a video when you open the parcel.", body, ret + (r.returnsPage ? ` How returns work: ${ctx.storeUrl}/#returns` : "")];
  return [html, text];
}

/** An order's totals as [name, amount, strong] rows, the same in the customer's email and the owner's. */
const totalRows = (order, payText) => [["Subtotal", inr(order.subtotal)],
  ...(Number(order.discount) > 0 ? [[`Discount${order.couponCode ? ` (${order.couponCode})` : ""}`, `-${inr(order.discount)}`]] : []),
  ...(order.points?.used > 0 ? [[`${pointsText(order.points.used)} used`, `-${inr(order.points.used)}`]] : []),
  ...(order.giftWrap ? [["Gift wrapping", inr(order.giftFee)]] : []),
  [order.delivery === "express" ? "Express delivery" : "Delivery", Number(order.shippingFee) > 0 ? inr(order.shippingFee) : "Free"], ["Total", inr(order.total), true], ["Payment", payText]];

const pointsText = (n) => `${Number(n).toLocaleString("en-IN")} ${Number(n) === 1 ? "point" : "points"}`;
/**
 * What this email's change did to the customer's points, or "" when it did nothing. Points that come back are always mentioned; earned ones only
 * while the owner has points switched on, because otherwise the customer has nowhere to see or use them.
 */
function pointsLine(order, ctx) {
  const { used = 0, earn = 0 } = order.points || {};
  if (!order.hasAccount) return ""; // the account was deleted, and its points with it
  const back = used > 0 ? `The ${pointsText(used)} you used ${used === 1 ? "is" : "are"} back in your account.` : "";
  switch (order.status) {
    case "pending": case "confirmed": return ctx.points && earn > 0 ? `This order brings you ${pointsText(earn)} once it is delivered. Each point takes ₹1 off a later order.` : "";
    case "delivered": return ctx.points && earn > 0 ? `${pointsText(earn)} from this order ${earn === 1 ? "is" : "are"} now in your account. Each point takes ₹1 off your next order.` : "";
    case "cancelled": return back;
    // An order can come back without ever having been delivered; then it never brought any points.
    case "returned": return [back, ctx.points && earn > 0 && order.events?.some((e) => e.to === "delivered") ? `The ${pointsText(earn)} this order brought ${earn === 1 ? "has" : "have"} been taken back.` : ""].filter(Boolean).join(" ");
    default: return "";
  }
}

/** `order` is the admin view of the order, its items carrying `photo`. Null when a status has no email. */
export function orderEmail({ order, note, ctx }) {
  const m = ORDER[order.status];
  if (!m) return null;
  const { status, orderNo, address: a, payment } = order;
  const hi = `Hi ${firstName(order.customer.name)}, `;
  const reason = String(note || "").trim().replace(/[.\s]+$/, "");
  const ordersUrl = `${ctx.storeUrl}/#orders`;
  const why = "You are getting this email about your order with Pathan Perfumes.";
  const paid = payment.status === "paid";
  const payText = payment.method === "cod" ? "Cash on delivery" : "Paid online";
  const totals = totalRows(order, payText);
  const pts = pointsLine(order, ctx);
  const ptsBox = pts && box(p(esc(pts)), { fill: "#FBF5EF", border: "#EBD9C6" });
  const itemsText = order.items.map((i) => `${i.name} ${i.sizeMl} ml x ${i.qty}: ${inr(i.unitPrice * i.qty)}`);
  const list = (name, extra = "", struck = false) => `${label(name)}<div style="padding-top:6px">${itemRows(order.items, struck)}${extra}</div>`;
  let lead, body, extraText = [];
  const unbox = unboxNote(ctx, orderNo);

  if (status === "cancelled") {
    lead = `${hi}order ${orderNo} has been cancelled.${reason ? ` Reason: ${reason}.` : ""}`;
    const refund = paid
      ? `<div style="padding:10px 0;font:600 28px/1.1 ${SERIF};color:${C.ink}">${esc(inr(order.total))}</div>${p("As you paid online, this will go back to the account you paid from.")}`
      : `<div style="padding-top:10px">${p("Nothing was charged for this order, so there is nothing to refund.")}</div>`;
    extraText = [paid ? `Your refund: ${inr(order.total)}. As you paid online, this will go back to the account you paid from.` : "Nothing was charged for this order, so there is nothing to refund."];
    const help = waUrl(ctx, `Hello Pathan Perfumes, I did not cancel order ${orderNo}. `);
    body = stack([
      `<span style="display:inline-block;background:#F3E4E1;color:#8A2E22;font:600 13px/1.3 ${SANS};padding:6px 12px;border-radius:999px">Cancelled</span>${h1(m.title)}${p(esc(lead))}`,
      box(`${label("Your refund")}${refund}${pts ? `<div style="padding-top:10px">${p(esc(pts))}</div>` : ""}`, { fill: "", border: C.line, pad: "20px 22px", radius: 16 }),
      list(m.list, "", true),
      table(`<tr><td class="col">${button(`${ctx.storeUrl}/#shop`, "Shop again")}</td><td class="col" style="padding-left:20px">${link(help, "Did not cancel this? Contact us", `font:500 15px/1.4 ${SANS}`)}</td></tr>`, { width: "auto" }),
    ]);
  } else if (status === "confirmed" || status === "pending") {
    lead = hi + m.lead;
    extraText = totals.map(([k, v]) => `${k}: ${v}`);
    const lines = (parts) => `<div style="padding-top:6px;font:400 15px/1.5 ${SANS};color:${C.ink}">${parts.map(esc).join("<br>")}</div>`;
    body = stack([
      `${label(`Order ${orderNo}`, C.copper)}${h1(m.title)}${p(esc(lead))}`,
      button(ordersUrl, m.cta),
      list("Your order", `<div style="border-top:1px solid ${C.line};padding-top:10px">${facts(totals)}</div>`),
      columns([
        box(`${label("Delivering to")}${lines([order.customer.name, a.line1, `${a.city}, ${a.state} ${a.pincode}`, order.customer.phone])}`),
        box(`${label("Ordered on")}${lines([indiaDate(order.createdAt)])}`),
      ]),
      ptsBox,
      status === "confirmed" && unbox[0],
    ]);
    if (status === "confirmed") extraText = [...extraText, ...unbox[1]];
  } else {
    lead = hi + m.lead + (status === "returned" && reason ? ` Reason: ${reason}.` : "");
    const expected = status === "shipped" && order.expectedDelivery ? [["Expected delivery", dayName(order.expectedDelivery)]] : [];
    const parcel = [...expected, ...(order.courier ? [["Courier", order.courier], ["Tracking number", order.trackingNo]] : []), ["Delivering to", a.city]];
    const showParcel = status === "shipped" || status === "packed";
    extraText = [...(showParcel ? parcel.map(([k, v]) => `${k}: ${v}`) : []), ...(status === "shipped" ? unbox[1] : [])];
    body = stack([
      `${label(`Order ${orderNo} · update`, C.copper)}${h1(m.title)}${p(esc(lead))}`,
      status !== "returned" && progress(status),
      showParcel && box(facts(parcel), { fill: "", border: C.line, pad: "14px 22px", radius: 16 }),
      button(ordersUrl, m.cta),
      ptsBox,
      status === "shipped" && unbox[0],
      list(m.list),
    ]);
  }

  return {
    subject: `${m.subject} (${orderNo})`,
    text: [lead, "", `Order ${orderNo}`, ...itemsText, ...(extraText.length ? ["", ...extraText] : []), ...(pts ? ["", pts] : []), "", `See your order any time in My orders: ${ordersUrl}`, ...footerText(ctx, why)].join("\n"),
    html: shell({ title: m.title, preview: lead, body, why, ctx }),
    attachments: [LOGO],
  };
}

// ---------- to the owner ----------
const ALERT_WHY = "You are getting this because new order alerts are on in Store design > Checkout.";

/**
 * A new order, for the owner: what to pack, who to call and whether anything is needed. Replying goes to the customer when they gave an email.
 * An order that is already cancelled here was paid too late, so the money has to go back.
 */
export function ownerOrderEmail({ order, ctx }) {
  const { orderNo, status, customer, address: a, payment } = order;
  const refund = status === "cancelled";
  const cod = payment.method === "cod";
  const total = inr(order.total);
  const title = refund ? `Refund ${total}` : `New order, ${total}`;
  const pay = cod ? "Cash on delivery" : "Paid online";
  const todo = refund ? `This payment arrived after order ${orderNo} was cancelled. Refund it in the Razorpay dashboard, then press "Record refund" on the order.`
    : status === "pending" ? "This order is waiting for you to confirm it. Speak to the customer first, then confirm it in the admin panel."
    : "This order is confirmed and ready to pack.";
  const digits = String(customer.phone || "").replace(/\D/g, "");
  const wa = `https://wa.me/${digits}?text=${encodeURIComponent(`Hello ${firstName(customer.name)}, this is Pathan Perfumes about your order ${orderNo}.`)}`;
  const past = Number(order.customerHistory?.orders || 1) - 1;
  const totals = totalRows(order, pay);
  const extras = [order.delivery === "express" && "Express delivery", order.giftWrap && `Gift wrap${order.giftNote ? `, card says: "${order.giftNote}"` : ""}`].filter(Boolean);
  const where = [customer.name, a.line1, `${a.city}, ${a.state} ${a.pincode}`];
  const known = past > 0 ? `${past} earlier ${past === 1 ? "order" : "orders"}` : "First order";
  const admin = `${ctx.storeUrl}/#admin`;
  const lines = (parts) => `<div style="padding-top:6px;font:400 15px/1.5 ${SANS};color:${C.ink}">${parts.map(esc).join("<br>")}</div>`;
  const body = stack([
    `${label(`Order ${orderNo} · ${pay}`, C.copper)}${h1(title)}${p(esc(todo))}`,
    button(admin, "Open the admin panel"),
    extras.length > 0 && box(extras.map((x) => `<div style="font:600 15px/1.6 ${SANS};color:${C.ink}">${esc(x)}</div>`).join(""), { fill: "#FBF5EF", border: "#EBD9C6" }),
    `${label(refund ? "Was ordered" : "To pack")}<div style="padding-top:6px">${itemRows(order.items)}<div style="border-top:1px solid ${C.line};padding-top:10px">${facts(totals)}</div></div>`,
    columns([
      box(`${label("Deliver to")}${lines(where)}`),
      box(`${label("Customer")}${lines([customer.name, known])}<div style="padding-top:4px;font:600 15px/1.8 ${SANS}">${link(`tel:+${digits}`, phoneText(digits), "white-space:nowrap")}<br>${link(wa, "Message on WhatsApp")}</div>`),
    ]),
  ]);
  return {
    subject: refund ? `Refund needed: ${orderNo}, ${total}` : `New order ${orderNo}: ${total}, ${cod ? "cash on delivery" : "paid online"}${status === "pending" ? " (confirm it)" : ""}`,
    text: [title, todo, "", `Order ${orderNo}`, ...order.items.map((i) => `${i.name} ${i.sizeMl} ml x ${i.qty}: ${inr(i.unitPrice * i.qty)}`), ...totals.map(([k, v]) => `${k}: ${v}`),
      ...(extras.length ? ["", ...extras] : []), "", ...where, `Phone: ${phoneText(digits)} (${known})`, "", `Admin panel: ${admin}`, "", ALERT_WHY].join("\n"),
    html: shell({ title, preview: `${customer.name}, ${a.city}: ${order.items.map((i) => `${i.name} ${i.sizeMl} ml x ${i.qty}`).join(", ")}`, body, why: ALERT_WHY, ctx, staff: true }),
    attachments: [LOGO],
  };
}

export function alertTestEmail({ ctx }) {
  const title = "Order alerts are working";
  const lead = "This is a test. When a customer places an order, an email like this one tells you what to pack and who to call.";
  return {
    subject: "Test: Pathan Perfumes order alerts",
    text: [title, lead, "", ALERT_WHY].join("\n"),
    html: shell({ title, preview: lead, why: ALERT_WHY, ctx, staff: true, body: stack([`${label("Test", C.copper)}${h1(title)}${p(esc(lead))}`, button(`${ctx.storeUrl}/#admin`, "Open the admin panel")]) }),
    attachments: [LOGO],
  };
}
