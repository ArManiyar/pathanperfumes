import { useEffect, useState } from "react";
import { Icon } from "../components/Icons.jsx";
import { Picture } from "../components/Bottle.jsx";
import { useAuth } from "../auth/AuthContext.jsx";
import { useStore } from "../store/Store.jsx";
import MyOrders from "../auth/MyOrders.jsx";
import MyPoints from "../components/Points.jsx";
import { CodeBoxes, firstName } from "./Auth.jsx";
import { useSignOut } from "../components/Chrome.jsx";
import { askUrl, inr, kindOf, panelOf } from "../lib/catalog.js";

/** The signed-in customer's page: a side list (who they are, Orders / Points / Saved / Details, help, sign out) beside the chosen panel. Orders and their progress, loyalty points while the owner has them on, saved perfumes, details, the admin way in, sign out and delete account. `back` is where signing in returns to. */
export default function Account({ back = "#account", openTab = "orders" }) {
  const { user, checked, open } = useAuth();
  const signOut = useSignOut();
  const [chosen, setTab] = useState(openTab);
  useEffect(() => setTab(openTab), [openTab]);
  const { saved, byId, settings } = useStore();
  const tab = chosen === "points" && !settings.points ? "orders" : chosen; // an old link, after the owner switched points off
  const [deleting, setDeleting] = useState(false);
  const [counts, setCounts] = useState({ orders: 0 });
  const savedCount = saved.filter(byId).length;
  useEffect(() => { if (checked && !user && !deleting) open("signin", back); }, [checked, user]); // eslint-disable-line react-hooks/exhaustive-deps
  if (deleting === "done") {
    return (
      <section className="page"><div className="narrow">
        <h1 className="ph"><span className="it">You are welcome back any time</span><span className="big2">Account deleted</span></h1>
        <p>Your account and sign-in details have been removed.</p>
        <a className="cbtn" href="#">Back to the shop</a>
      </div></section>
    );
  }
  if (!user && deleting) return <section className="page"><div className="narrow"><p className="hint" role="status">Deleting your account…</p></div></section>;
  if (!user) return <section className="page"><div className="narrow"><p className="hint" role="status">Checking your account…</p></div></section>;

  const panels = [
    ["orders", "Orders", "bag", counts.orders],
    ...(settings.points ? [["points", "Points", "drop", 0]] : []),
    ["saved", "Saved", "heart", savedCount],
    ["details", "Details", "user", 0],
  ];
  const title = { orders: "Orders", points: "Your points", saved: "Saved perfumes", details: "Your details" }[tab];
  const onKey = (e) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const i = (panels.findIndex(([k]) => k === tab) + step + panels.length) % panels.length;
    setTab(panels[i][0]);
    document.getElementById(`acc-t-${panels[i][0]}`)?.focus();
  };

  return (
    <section className="page account">
      <div className="acc">
        <aside className="acc-side">
          <div className="acc-who">
            <span className="avatar" aria-hidden="true">{firstName(user.name).slice(0, 1).toUpperCase() || "P"}</span>
            <div><b>{user.name || "Signed in"}</b>{(user.email || user.phone) && <span>{user.email || user.phone}</span>}</div>
          </div>
          <div className="acc-nav" role="tablist" aria-label="Your account" aria-orientation="vertical" onKeyDown={onKey} style={{ "--n": panels.length }}>
            {panels.map(([k, t, icon, n]) => (
              <button key={k} type="button" role="tab" id={`acc-t-${k}`} aria-controls={`acc-p-${k}`} aria-selected={tab === k} tabIndex={tab === k ? 0 : -1} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>
                <Icon name={icon} size={18} /><span>{t}</span>{n > 0 && <small>{n}</small>}
              </button>
            ))}
          </div>
          <div className="acc-foot">
            {user.role === "admin" && <a href="#admin"><Icon name="grid" size={18} />Admin panel</a>}
            <a href={askUrl("Hello Pathan Perfumes, I need help with my order.")} target="_blank" rel="noopener noreferrer"><Icon name="whatsapp" size={18} />Help on WhatsApp</a>
            <button type="button" onClick={signOut}><Icon name="exit" size={18} />Sign out</button>
          </div>
        </aside>
        <div className="acc-main" role="tabpanel" id={`acc-p-${tab}`} aria-labelledby={`acc-t-${tab}`}>
          <h1 className="acc-title">{title}</h1>
          {tab === "orders" && <MyOrders onCount={(n) => setCounts((c) => (c.orders === n ? c : { ...c, orders: n }))} />}
          {tab === "points" && <MyPoints />}
          {tab === "saved" && <Saved />}
          {tab === "details" && (deleting ? <DeleteAccount onCancel={() => setDeleting(false)} onDone={() => setDeleting("done")} /> : <Details user={user} onDelete={() => setDeleting(true)} />)}
        </div>
      </div>
    </section>
  );
}

function Saved() {
  const { saved, byId, openProduct, toggleSaved, add } = useStore();
  const list = saved.map(byId).filter(Boolean);
  if (!list.length) return <p className="hint">Nothing saved yet. Tap the heart on any perfume to keep it here. <a href="#shop">See all perfumes</a>.</p>;
  return (
    <ul className="saved">
      {list.map((p) => {
        const v = p.variants.find((x) => x.stock > 0);
        return (
          <li key={p.id}>
            <button type="button" className="sv-pic" data-panel={panelOf(p)} onClick={() => openProduct(p.id)} aria-label={`View ${p.name}`}><Picture p={p} /></button>
            <div className="sv-info"><span className="kicker">{kindOf(p)}</span><b>{p.name}</b><span>{p.variants.length > 1 ? "from " : ""}{inr(p.price)}</span></div>
            <div className="sv-act">
              {v ? (p.variants.length > 1
                ? <button type="button" className="ghost" onClick={() => openProduct(p.id)}>Choose size</button>
                : <button type="button" className="ghost" onClick={(e) => add(p, v, 1, { from: e.currentTarget })}>Add to bag</button>)
                : <span className="hint">Sold out</span>}
              <button type="button" className="linkbtn" onClick={() => toggleSaved(p)}>Remove</button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function Details({ user, onDelete }) {
  return (
    <div className="details">
      <dl>
        <div><dt>Name</dt><dd>{user.name}</dd></div>
        {user.email && <div><dt>Email</dt><dd>{user.email}</dd></div>}
        {user.phone && <div><dt>Phone</dt><dd>{user.phone}</dd></div>}
      </dl>
      <div className="row">
        <a className="ghost" href="#forgot">Change password</a>
      </div>
      <p className="danger-row"><button type="button" className="linkbtn danger" onClick={onDelete}>Delete my account</button></p>
    </div>
  );
}

function DeleteAccount({ onCancel, onDone }) {
  const auth = useAuth();
  const { settings } = useStore();
  const [step, setStep] = useState("password");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [code, setCode] = useState("");
  const run = (fn) => async (e) => { e.preventDefault(); setBusy(true); setError(""); try { await fn(new FormData(e.currentTarget)); } catch (err) { setError(err.message); } finally { setBusy(false); } };
  const onPassword = run(async (f) => {
    const info = await auth.requestDelete(f.get("password"));
    setNotice(`For your safety we sent a code${info.via === "whatsapp" ? " on WhatsApp" : ""} to ${info.destination}. Enter it to delete your account.`);
    setCode(""); setStep("code");
  });
  const onCode = run(async () => {
    if (code.length !== 6) throw new Error("Enter all 6 digits of the code.");
    await auth.confirmDelete(code); // while deleting, the signed-out page waits for this goodbye instead of sending them to sign in
    onDone();
  });
  return step === "password" ? (
    <form className="aform del" onSubmit={onPassword}>
      <h2>Delete account</h2>
      <p className="lede">Your account and sign-in details{settings.points ? ", and any points you have," : ""} will be permanently removed. Confirm your password and we will send you a code.</p>
      <div className="fld"><label htmlFor="del-pw">Password</label><span className="box"><input id="del-pw" name="password" type="password" autoComplete="current-password" required autoFocus /></span></div>
      {error && <p className="err" role="alert">{error}</p>}
      <button className="goldbuy goldbuy--wide danger" type="submit" disabled={busy}>{busy ? "Please wait…" : "Send confirmation code"}</button>
      <p className="switch"><button type="button" className="linkbtn" onClick={onCancel}>Keep my account</button></p>
    </form>
  ) : (
    <form className="aform del" onSubmit={onCode}>
      <h2>To confirm, enter the code</h2>
      {notice && <p className="okmsg" role="status">{notice}</p>}
      <CodeBoxes value={code} onChange={setCode} />
      {error && <p className="err" role="alert">{error}</p>}
      <button className="goldbuy goldbuy--wide danger" type="submit" disabled={busy}>{busy ? "Please wait…" : "Delete my account forever"}</button>
      <p className="switch"><button type="button" className="linkbtn" onClick={() => setStep("password")}>Send a new code</button> · <button type="button" className="linkbtn" onClick={onCancel}>Cancel</button></p>
    </form>
  );
}
