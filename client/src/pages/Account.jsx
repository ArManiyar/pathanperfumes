import { useEffect, useState } from "react";
import { Icon } from "../components/Icons.jsx";
import { Picture } from "../components/Bottle.jsx";
import { useAuth } from "../auth/AuthContext.jsx";
import { useStore } from "../store/Store.jsx";
import MyOrders from "../auth/MyOrders.jsx";
import { CodeBoxes, firstName } from "./Auth.jsx";
import { inr, kindOf, panelOf } from "../lib/catalog.js";

/** Your account: orders and their progress, saved perfumes, details, the admin way in, sign out and delete account. */
export default function Account({ focusOrders }) {
  const { user, checked, open } = useAuth();
  const [tab, setTab] = useState("orders");
  const [deleting, setDeleting] = useState(false);
  useEffect(() => { if (checked && !user && !deleting) open("signin", focusOrders ? "#orders" : "#account"); }, [checked, user]); // eslint-disable-line react-hooks/exhaustive-deps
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

  return (
    <section className="page account">
      <div className="acc-wrap">
        <header className="acc-head">
          <span className="avatar" aria-hidden="true">{firstName(user.name).slice(0, 1).toUpperCase() || "P"}</span>
          <h1 className="ph"><span className="it">Hello, {firstName(user.name) || "friend"}</span><span className="big2">Your account</span></h1>
          {user.role === "admin" && <a className="cbtn acc-admin" href="#admin"><Icon name="grid" size={18} />Admin panel</a>}
        </header>
        <div className="acc-tabs" role="tablist" aria-label="Your account">
          {[["orders", "Orders"], ["saved", "Saved"], ["details", "Details"]].map(([k, t]) => (
            <button key={k} type="button" role="tab" id={`acc-t-${k}`} aria-controls={`acc-p-${k}`} aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{t}</button>
          ))}
        </div>
        <div className="acc-panel" role="tabpanel" id={`acc-p-${tab}`} aria-labelledby={`acc-t-${tab}`}>
          {tab === "orders" && <MyOrders />}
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
                : <button type="button" className="ghost" onClick={() => add(p, v)}>Add to bag</button>)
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
  const { signOut } = useAuth();
  return (
    <div className="details">
      <dl>
        <div><dt>Name</dt><dd>{user.name}</dd></div>
        {user.email && <div><dt>Email</dt><dd>{user.email}</dd></div>}
        {user.phone && <div><dt>Phone</dt><dd>{user.phone}</dd></div>}
      </dl>
      <div className="row">
        <a className="ghost" href="#forgot">Change password</a>
        <button type="button" className="ghost" onClick={() => { signOut(); window.location.hash = ""; }}><Icon name="exit" size={18} />Sign out</button>
      </div>
      <p className="danger-row"><button type="button" className="linkbtn danger" onClick={onDelete}>Delete my account</button></p>
    </div>
  );
}

function DeleteAccount({ onCancel, onDone }) {
  const auth = useAuth();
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
      <p className="lede">Your account and sign-in details will be permanently removed. Confirm your password and we will send you a code.</p>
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
