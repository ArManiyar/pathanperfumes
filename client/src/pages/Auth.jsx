import { useEffect, useRef, useState } from "react";
import { Icon } from "../components/Icons.jsx";
import { Mark, UrduName } from "../components/Logo.jsx";
import { useAuth, takeReturn, peekReturn } from "../auth/AuthContext.jsx";
import { inr } from "../lib/catalog.js";
import { useStore } from "../store/Store.jsx";
import { address, goToPage } from "../lib/address.js";

export const firstName = (name) => (name || "").trim().split(/\s+/)[0];

/* ---------- state carried between the auth pages (this tab only) ---------- */
const ss = {
  get: (k) => { try { return JSON.parse(sessionStorage.getItem(k)); } catch { return null; } },
  set: (k, v) => { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } },
};
const DRAFT = "pp_auth_draft"; // the email or phone typed last
const PENDING = "pp_auth_pending"; // { identifier, destination, notice, until } while waiting for a sign-up code

/** Counts down to a moment in time (ms); `start(seconds)` restarts it. */
function useCountdown(until0 = 0) {
  const [until, setUntil] = useState(until0);
  const [, tick] = useState(0);
  const left = Math.max(0, Math.ceil((until - Date.now()) / 1000));
  useEffect(() => { if (left <= 0) return; const t = setTimeout(() => tick((n) => n + 1), 1000); return () => clearTimeout(t); }, [left, until]);
  return [left, (s) => setUntil(Date.now() + s * 1000)];
}
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** After signing in: greet them, then go back to where they were (checkout, admin, …) or the shop. */
function useArrive() {
  const { toast } = useStore();
  return (who, isNew) => {
    const name = firstName(who?.name);
    toast(isNew ? `Welcome to Pathan Perfumes${name ? `, ${name}` : ""}. Your account is ready.` : `Welcome back${name ? `, ${name}` : ""}.`);
    const back = takeReturn() || (lastPage === "checkout" ? "#checkout" : ""); // signed in from the menu half way through an order
    if (!back && lastPerfume) return goToPage(lastPerfume);
    window.location.hash = back && back !== "#" ? back.slice(1) : "";
    if (!back) window.scrollTo(0, 0);
  };
}

/* ---------- leaving: the close button goes back to the last page that was not a sign-in step ---------- */
const AUTH_PAGES = ["signin", "signup", "verify", "forgot"];
const pageOf = (h) => h.replace(/^#/, "").split(/[?&]/)[0];
let lastPage = "", lastPerfume = ""; // a "#" page, or the address of the perfume page they were reading
const remember = () => {
  if (AUTH_PAGES.includes(pageOf(window.location.hash))) return;
  lastPage = window.location.hash.slice(1);
  lastPerfume = address().perfume && !address().inWindow ? window.location.pathname + window.location.search : "";
};
remember();
window.addEventListener("hashchange", remember);
window.addEventListener("popstate", remember);
document.addEventListener("click", remember, true); // pages opened inside the app raise neither event
function leave() {
  takeReturn(); // they chose not to sign in, so forget where sign-in would have led
  if (lastPerfume) return goToPage(lastPerfume);
  // Account pages need a sign-in and would only send them straight back here.
  const to = ["account", "orders"].includes(pageOf(lastPage)) ? "" : lastPage;
  window.location.hash = to;
  if (!to) window.scrollTo(0, 0);
}

/* ---------- pieces ---------- */
const SIDE = {
  signin: ["Your orders", "in one place", ["Follow each order from packed to delivered", "Your saved perfumes on any device", "Your name and number filled in at checkout"]],
  signup: ["Order again", "in a few taps", ["Follow every order from your account", "Save perfumes for later on any device", "Checkout that remembers your address"]],
  verify: ["One small step", "and you are in"],
  forgot: ["Locked out?", "We will get you back in", ["A code to your email or phone", "Takes under a minute", "Your bag and orders stay safe"]],
};
/** On the way from checkout: the order stays in view, so signing in feels like a step of buying, not a detour. */
function OrderWaiting() {
  const { cart, count } = useStore();
  if (peekReturn() !== "#checkout" || !cart.length) return null;
  const sum = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const names = cart.map((i) => i.name);
  return (
    <p className="auth-order">
      <Icon name="bag" size={20} />
      <span><b>Your order is waiting</b>{names.slice(0, 2).join(", ")}{names.length > 2 ? ` and ${names.length - 2} more` : ""} · {count} {count === 1 ? "item" : "items"} · {inr(sum)}. You go straight back to checkout after this.</span>
    </p>
  );
}

function Shell({ side, children }) {
  const [lead, rest, points] = SIDE[side];
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape" && !document.getElementById("splash") && !document.querySelector("[aria-modal='true']")) leave(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  return (
    <section className="page authpage">
      <div className="authcard">
        <button type="button" className="auth-x" onClick={leave}><Icon name="prev" size={18} />Back</button>
        <aside className="authside" aria-hidden="true">
          <Mark className="as-mark" />
          <p className="as-head"><span className="it">{lead}</span><span className="big2">{rest}</span></p>
          <UrduName className="as-urdu" />
          {points && <ul>{points.map((t) => <li key={t}><Icon name="check" size={16} />{t}</li>)}</ul>}
          <p className="as-foot">Perfume, attar and oud</p>
        </aside>
        <div className="authmain"><OrderWaiting />{children}</div>
      </div>
    </section>
  );
}

function Field({ label, hint, prefix, id, ...input }) {
  return (
    <div className="fld">
      <label htmlFor={id}>{label}</label>
      <span className={`box${prefix ? " has-pfx" : ""}`}>{prefix && <i aria-hidden="true">{prefix}</i>}<input id={id} aria-describedby={hint ? `${id}-hint` : undefined} {...input} /></span>
      {hint && <small id={`${id}-hint`}>{hint}</small>}
    </div>
  );
}
function PasswordField({ label, hint, id, ...input }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="fld">
      <label htmlFor={id}>{label}</label>
      <span className="box">
        <input id={id} {...input} type={shown ? "text" : "password"} aria-describedby={hint ? `${id}-hint` : undefined} />
        <button type="button" className="eye" aria-label={shown ? "Hide password" : "Show password"} aria-pressed={shown} onClick={() => setShown((v) => !v)}><Icon name={shown ? "eye-off" : "eye"} size={19} /></button>
      </span>
      {hint && <small id={`${id}-hint`}>{hint}</small>}
    </div>
  );
}

/** Six boxes for a 6-digit code. Typing moves on, Backspace moves back, and a pasted or autofilled code fills them all. */
export function CodeBoxes({ value, onChange, label = "6-digit code" }) {
  const boxes = useRef([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || "");
  const focus = (i) => boxes.current[Math.max(0, Math.min(5, i))]?.focus();
  const fill = (i, typed) => {
    const got = typed.replace(/\D/g, ""); if (!got) return;
    const next = [...digits];
    got.slice(0, 6 - i).split("").forEach((d, k) => { next[i + k] = d; });
    onChange(next.join("")); focus(i + got.length);
  };
  const onKey = (i) => (e) => {
    if (e.key === "Backspace" && !digits[i]) { e.preventDefault(); const next = [...digits]; next[i - 1] = ""; onChange(next.join("")); focus(i - 1); }
    else if (e.key === "ArrowLeft") focus(i - 1);
    else if (e.key === "ArrowRight") focus(i + 1);
  };
  return (
    <div className="fld">
      <span className="lbl" id="code-label">{label}</span>
      <div className="otp" role="group" aria-labelledby="code-label">
        {digits.map((d, i) => (
          <input key={i} ref={(el) => { boxes.current[i] = el; }} value={d} aria-label={`Digit ${i + 1}`} inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"} autoFocus={i === 0}
            onChange={(e) => { const t = e.target.value; if (!t) { const next = [...digits]; next[i] = ""; onChange(next.join("")); } else fill(i, d ? t.replace(d, "") || t : t); }}
            onPaste={(e) => { e.preventDefault(); fill(i, e.clipboardData.getData("text")); }} onKeyDown={onKey(i)} onFocus={(e) => e.target.select()} />
        ))}
      </div>
    </div>
  );
}

const Steps = ({ at }) => (
  <div className="steps"><span className="bars" aria-hidden="true">{[1, 2, 3].map((n) => <i key={n} className={n <= at ? "on" : ""} />)}</span><span>Step {at} of 3</span></div>
);
const Rule = ({ ok, children }) => (
  <li className={ok ? "met" : ""}><span className="dot" aria-hidden="true"><Icon name="check" size={12} /></span>{children}<span className="sr">{ok ? " (done)" : " (not yet)"}</span></li>
);
const Messages = ({ notice, error }) => (<>{notice && <p className="okmsg" role="status">{notice}</p>}{error && <p className="err" role="alert">{error}</p>}</>);
const Submit = ({ busy, children, danger }) => <button className={`goldbuy goldbuy--wide${danger ? " danger" : ""}`} type="submit" disabled={busy}>{busy ? "Please wait…" : children}</button>;

/** Runs a form action with busy and error state. */
function useRun() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const run = (action) => async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true); setError(""); setNotice("");
    try { await action(data); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return { busy, setBusy, error, setError, notice, setNotice, run };
}

/** Leaves the auth pages when someone is already signed in. */
function useSignedOutOnly() {
  const { user, checked } = useAuth();
  const already = useRef(null); // signed in when the page opened (not by signing in here, which goes back on its own)
  useEffect(() => {
    if (!checked || already.current !== null) return;
    already.current = Boolean(user);
    if (user) { const back = takeReturn(); window.location.hash = back ? back.slice(1) : "account"; }
  }, [checked, user]);
}

/* ---------- pages ---------- */
export function SignIn() {
  useSignedOutOnly();
  const auth = useAuth();
  const arrive = useArrive();
  const { busy, error, run } = useRun();
  const [draft, setDraft] = useState(() => ss.get(DRAFT) || "");

  const onSubmit = run(async ({ identifier, password }) => {
    const id = identifier.trim();
    try {
      arrive(await auth.signIn(id, password));
    } catch (err) {
      if (err.code !== "NOT_VERIFIED") throw err;
      // Right password, but the account was never verified: send a fresh code and continue there.
      let info = {};
      try { info = await auth.resend(id); } catch { /* cooldown: an earlier code is still valid */ }
      ss.set(PENDING, { identifier: id, destination: info.destination || id, notice: `Your account is not verified yet. Enter the code we sent you${viaText(info.via)}.`, until: Date.now() + (info.resendAfterSeconds || 60) * 1000 });
      window.location.hash = "verify";
    }
  });
  return (
    <Shell side="signin">
      <form onSubmit={onSubmit} className="aform">
        <h1><span className="it">Welcome back</span>Sign in</h1>
        <p className="lede">See your orders and saved perfumes, and check out faster.</p>
        <Field id="si-id" label="Email or phone number" name="identifier" autoComplete="username" placeholder="you@example.com or 98765 43210" required autoFocus
          defaultValue={draft} onInput={(e) => { const v = e.currentTarget.value.trim(); setDraft(v); ss.set(DRAFT, v); }} />
        <PasswordField id="si-pw" label="Password" name="password" autoComplete="current-password" required />
        <p className="forgot-row"><a className="linkbtn" href="#forgot">Forgot password?</a></p>
        <Messages error={error} />
        <Submit busy={busy}>Sign in</Submit>
        <p className="switch">New to Pathan Perfumes? <a className="linkbtn" href="#signup">Create an account</a></p>
      </form>
    </Shell>
  );
}

/** " on WhatsApp", " by text message", " by email" or "" for how the server says a code travelled. */
const viaText = (via) => ({ whatsapp: " on WhatsApp", sms: " by text message", email: " by email" })[via] || "";

export function SignUp() {
  useSignedOutOnly();
  const auth = useAuth();
  const { busy, error, run } = useRun();
  // Most customers order by phone and confirm on WhatsApp, so sign-up starts there whenever the server can send a code to a phone.
  const { settings } = useStore();
  const [channel, setChannel] = useState(settings.phoneSignup ? "sms" : "email");
  const chose = useRef(false);
  useEffect(() => { if (!chose.current) setChannel(settings.phoneSignup ? "sms" : "email"); }, [settings.phoneSignup]);
  const [intl, setIntl] = useState(false);
  const [pw, setPw] = useState("");
  const onSubmit = run(async ({ name, contact, password }) => {
    const info = await auth.signUp({ name, password, channel, ...(channel === "email" ? { email: contact } : { phone: contact }) });
    ss.set(PENDING, { identifier: contact.trim(), destination: info.destination, notice: `We sent a 6-digit code${viaText(info.via)} to ${info.destination}.`, until: Date.now() + (info.resendAfterSeconds || 60) * 1000 });
    window.location.hash = "verify";
  });
  return (
    <Shell side="signup">
      <form onSubmit={onSubmit} className="aform">
        <h1><span className="it">New here?</span>Create an account</h1>
        <p className="lede">It takes a minute. We will send you a code to confirm it is you.</p>
        <Field id="su-name" label="Full name" name="name" autoComplete="name" required autoFocus maxLength={120} />
        <div className="fld">
          <span className="lbl" id="verify-with">Verify with</span>
          <div className="seg2" role="group" aria-labelledby="verify-with">
            <button type="button" aria-pressed={channel === "sms"} onClick={() => { chose.current = true; setChannel("sms"); setIntl(false); }}>WhatsApp number</button>
            <button type="button" aria-pressed={channel === "email"} onClick={() => { chose.current = true; setChannel("email"); }}>Email</button>
          </div>
        </div>
        {channel === "email"
          ? <Field key="e" id="su-email" label="Email" name="contact" type="email" autoComplete="email" placeholder="you@example.com" required />
          : <Field key="m" id="su-phone" label="WhatsApp number" name="contact" type="tel" autoComplete="tel" inputMode="tel" placeholder="98765 43210"
              prefix={intl ? null : "+91"} onInput={(e) => setIntl(e.currentTarget.value.trim().startsWith("+"))}
              hint="We will send your code on WhatsApp. Outside India? Start with your country code, like +44." required />}
        <PasswordField id="su-pw" label="Create a password" name="password" autoComplete="new-password" minLength={8} maxLength={72} required
          value={pw} onChange={(e) => setPw(e.target.value)} />
        <ul className="rules" aria-label="Your password"><Rule ok={pw.length >= 8}>At least 8 characters</Rule></ul>
        <Messages error={error} />
        <Submit busy={busy}>Create account</Submit>
        <p className="switch">Already have an account? <a className="linkbtn" href="#signin">Sign in</a></p>
      </form>
    </Shell>
  );
}

export function Verify() {
  const auth = useAuth();
  const arrive = useArrive();
  const [pending] = useState(() => ss.get(PENDING));
  const { busy, setBusy, error, setError, notice, setNotice, run } = useRun();
  const [code, setCode] = useState("");
  const [wait, startWait] = useCountdown(pending?.until || 0);
  useEffect(() => { if (pending?.notice) setNotice(pending.notice); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!pending) {
    return (
      <Shell side="verify"><div className="aform">
        <h1><span className="it">One small step</span>Enter your code</h1>
        <p className="lede">Start from sign up or sign in and we will send you a fresh code.</p>
        <a className="goldbuy goldbuy--wide" href="#signin">Go to sign in</a>
      </div></Shell>
    );
  }
  const onSubmit = run(async () => {
    if (code.length !== 6) throw new Error("Enter all 6 digits of the code.");
    const who = await auth.verify(pending.identifier, code);
    ss.set(PENDING, null);
    arrive(who, true);
  });
  const onResend = async () => {
    setBusy(true); setError(""); setNotice("");
    try { const info = await auth.resend(pending.identifier); startWait(info.resendAfterSeconds || 60); setNotice(`A new code is on its way${viaText(info.via)}.`); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <Shell side="verify">
      <form onSubmit={onSubmit} className="aform">
        <h1><span className="it">One small step</span>Enter your code</h1>
        <p className="lede">We sent it to <b>{pending.destination}</b>. It expires in 10 minutes.</p>
        <CodeBoxes value={code} onChange={setCode} />
        <div className="resend"><span aria-live="polite">{wait > 0 ? `You can resend in ${clock(wait)}` : "Did not get it?"}</span>
          <button type="button" className="linkbtn" onClick={onResend} disabled={busy || wait > 0}>Send a new code</button></div>
        <Messages notice={notice} error={error} />
        <Submit busy={busy}>Verify and continue</Submit>
        <p className="switch"><a className="linkbtn" href="#signup" onClick={() => ss.set(PENDING, null)}>Change details</a></p>
      </form>
    </Shell>
  );
}

export function Forgot() {
  const auth = useAuth();
  const { busy, setBusy, error, setError, notice, setNotice, run } = useRun();
  const [step, setStep] = useState(1); // 1 email/phone · 2 code · 3 new password · 4 done
  const [reset, setReset] = useState(null);
  const [code, setCode] = useState("");
  const [pw, setPw] = useState({ a: "", b: "" });
  const [wait, startWait] = useCountdown();
  const go = (n) => { setStep(n); setError(""); setNotice(""); };

  const send = async (identifier) => {
    const info = await auth.forgot(identifier);
    setReset({ identifier, destination: info.destination || identifier, channel: info.channel, via: info.via || (info.channel === "sms" ? "sms" : "email") });
    setCode(""); startWait(info.resendAfterSeconds || 60);
  };
  const onAsk = run(async ({ identifier }) => { const id = identifier.trim(); ss.set(DRAFT, id); await send(id); setStep(2); });
  const onResend = async () => {
    setBusy(true); setError(""); setNotice("");
    try { await send(reset.identifier); setNotice("A new code is on its way."); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  const onCode = run(async () => {
    if (code.length !== 6) throw new Error("Enter all 6 digits of the code.");
    const { ticket } = await auth.forgotVerify(reset.identifier, code);
    setReset((r) => ({ ...r, ticket })); setPw({ a: "", b: "" }); setStep(3);
  });
  const long = pw.a.length >= 8, match = pw.a.length > 0 && pw.a === pw.b;
  const onSave = run(async () => {
    if (!long) throw new Error("Your new password needs at least 8 characters.");
    if (!match) throw new Error("The two passwords are not the same. Type it again.");
    try { await auth.resetPassword(reset.ticket, pw.a); } catch (err) {
      if (err.code !== "RESET_EXPIRED") throw err;
      go(1); setError("That took a little too long. Ask for a new code to try again."); return;
    }
    setPw({ a: "", b: "" }); go(4);
  });

  return (
    <Shell side="forgot">
      {step === 1 && (
        <form onSubmit={onAsk} className="aform step-in" key="1">
          <Steps at={1} />
          <h1><span className="it">No problem</span>Forgot your password?</h1>
          <p className="lede">Enter the email or phone number you sign in with and we will send you a code to reset it.</p>
          <Field id="fg-id" label="Email or phone number" name="identifier" autoComplete="username" placeholder="you@example.com or 98765 43210" required autoFocus
            defaultValue={reset?.identifier || ss.get(DRAFT) || ""} hint="A phone number works with or without +91." />
          <Messages notice={notice} error={error} />
          <Submit busy={busy}>Send code</Submit>
          <p className="switch">Remembered it? <a className="linkbtn" href="#signin">Back to sign in</a></p>
        </form>
      )}
      {step === 2 && reset && (
        <form onSubmit={onCode} className="aform step-in" key="2">
          <Steps at={2} />
          <h1><span className="it">Check your {{ whatsapp: "WhatsApp", sms: "messages" }[reset.via] || "inbox"}</span>Enter the code</h1>
          <p className="lede">If <b>{reset.destination}</b> has an account with us, we sent it a 6-digit code{viaText(reset.via)}. It expires in 10 minutes.</p>
          <CodeBoxes value={code} onChange={setCode} />
          <div className="resend"><span aria-live="polite">{wait > 0 ? `You can resend in ${clock(wait)}` : "Did not get it?"}</span>
            <button type="button" className="linkbtn" onClick={onResend} disabled={busy || wait > 0}>Resend code</button></div>
          <Messages notice={notice} error={error} />
          <Submit busy={busy}>Verify</Submit>
          <button type="button" className="backlink" onClick={() => go(1)}><Icon name="back" size={18} />Use a different email or phone</button>
        </form>
      )}
      {step === 3 && reset?.ticket && (
        <form onSubmit={onSave} className="aform step-in" key="3">
          <Steps at={3} />
          <h1><span className="it">Last step</span>Set a new password</h1>
          <p className="lede">You will use it to sign in from now on.</p>
          <PasswordField id="fg-pw" label="New password" name="password" autoComplete="new-password" minLength={8} maxLength={72} required autoFocus
            value={pw.a} onChange={(e) => setPw((p) => ({ ...p, a: e.target.value }))} />
          <PasswordField id="fg-pw2" label="Type it again" name="confirm" autoComplete="new-password" maxLength={72} required
            value={pw.b} onChange={(e) => setPw((p) => ({ ...p, b: e.target.value }))} />
          <ul className="rules" aria-label="Your new password"><Rule ok={long}>At least 8 characters</Rule><Rule ok={match}>Both passwords match</Rule></ul>
          <Messages notice={notice} error={error} />
          <Submit busy={busy}>Save new password</Submit>
        </form>
      )}
      {step === 4 && (
        <div className="aform step-in" key="4">
          <svg className="done-mark" viewBox="0 0 96 96" width="84" height="84" aria-hidden="true">
            <circle cx="48" cy="48" r="44" className="bg" />
            <circle cx="48" cy="48" r="44" className="ring" pathLength="1" transform="rotate(-90 48 48)" />
            <path d="M30 49l12 12 25-26" className="tk" pathLength="1" />
          </svg>
          <h1><span className="it">All set</span>Password changed</h1>
          <p className="lede" role="status">You can now sign in with your new password. For your safety we signed you out on your other devices.</p>
          <a className="goldbuy goldbuy--wide" href="#signin" onClick={() => ss.set(DRAFT, reset?.identifier || "")}>Sign in</a>
        </div>
      )}
    </Shell>
  );
}
