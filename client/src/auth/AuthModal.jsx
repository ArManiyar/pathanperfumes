import { useEffect, useRef, useState } from "react";
import { Icon } from "../components/Icons.jsx";
import { useAuth } from "./AuthContext.jsx";
import MyOrders from "./MyOrders.jsx";
import { MARK } from "../components/Logo.jsx";
import { WHATSAPP_NUMBER } from "../data/dummy.js";

const ASK_URL = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent("Hello Pathan Perfumes, please help me choose a scent. I like ")}`;
const firstName = (name) => (name || "").trim().split(/\s+/)[0];

/** The drop of attar from the mark, falling into place: the shared gesture of both greetings. */
const Drop = ({ className }) => (
  <svg className={className} viewBox="12 6 42 54" aria-hidden="true" focusable="false">
    <path className="greet-p" pathLength="1" d="M14 58V8h20a18 18 0 0 1 0 36H22v14Z" />
    <path className="greet-drop" d="M34 14c4 6 8 9 8 14a8 8 0 0 1-16 0c0-5 4-8 8-14Z" />
  </svg>
);

/** "Welcome back," after a sign-in: a copper card that unfolds under the header and leaves by itself (not while hovered or focused). */
function WelcomeBack({ name, onDone }) {
  const [leaving, setLeaving] = useState(false);
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (held || leaving) return;
    const t = setTimeout(() => setLeaving(true), 4200);
    return () => clearTimeout(t);
  }, [held, leaving]);
  return (
    <div className={`greet-toast${leaving ? " is-leaving" : ""}`} role="status"
      onAnimationEnd={(e) => leaving && e.target === e.currentTarget && onDone()}
      onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
      <Drop className="greet-mark" />
      <p><small>Welcome back, </small>{name || "good to see you"}</p>
      <button type="button" className="icon-btn greet-x" aria-label="Dismiss" onClick={() => setLeaving(true)}><Icon name="close" size={18} /></button>
    </div>
  );
}

const isEmail = (s) => s.includes("@");

function Field({ label, hint, ...input }) {
  return (
    <label className="auth-field">
      <span>{label}</span>
      <input {...input} />
      {hint && <small>{hint}</small>}
    </label>
  );
}

/** Counts down in seconds; `start(n)` restarts it. Used for the "resend code" button. */
function useCountdown() {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  return [left, setLeft];
}

export default function AuthModal() {
  const auth = useAuth();
  const { panel, close, user } = auth;

  const [view, setView] = useState("signin"); // signin | signup | verify | account | orders | delete-password | delete-code | deleted
  const [pending, setPending] = useState(null); // { identifier, destination } while waiting for a code
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [channel, setChannel] = useState("email");
  const [wait, setWait] = useCountdown();
  const [greet, setGreet] = useState(null); // the "Welcome back" card: { name } after a sign-in

  // The welcome is announced by moving focus to its heading (not to the button, whose ring would crowd the moment).
  const welcomeRef = useRef(null);
  useEffect(() => { if (view === "welcome") welcomeRef.current?.focus({ preventScroll: true }); }, [view]);

  // Each time the dialog is opened, start on the right screen.
  useEffect(() => {
    if (panel) { setView(panel); setError(""); setNotice(""); setPending(null); }
  }, [panel]);

  useEffect(() => {
    if (!panel) return;
    document.body.style.overflow = "hidden";
    const onKey = (e) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [panel, close]);

  const toast = greet && <WelcomeBack key={greet.at} name={greet.name} onDone={() => setGreet(null)} />;
  if (!panel) return toast || null;

  const go = (v) => { setView(v); setError(""); setNotice(""); };
  const form = (e) => Object.fromEntries(new FormData(e.currentTarget));

  /** Runs an action with the busy flag, shows its error under the form. */
  const run = (action) => async (e) => {
    e.preventDefault();
    const data = form(e);
    setBusy(true); setError(""); setNotice("");
    try { await action(data); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  const showCodeStep = (identifier, info, text, next = "verify") => {
    setPending({ identifier, destination: info.destination || identifier });
    setWait(info.resendAfterSeconds || 60);
    setView(next);
    setNotice(text);
  };

  const onSignIn = run(async ({ identifier, password }) => {
    try {
      const who = await auth.signIn(identifier.trim(), password);
      close();
      setGreet({ name: firstName(who?.name), at: Date.now() });
    } catch (err) {
      if (err.code !== "NOT_VERIFIED") throw err;
      // Right password, but the account was never verified: send a fresh code and continue there.
      let info = {};
      try { info = await auth.resend(identifier.trim()); } catch { /* cooldown: an earlier code is still valid */ }
      showCodeStep(identifier.trim(), info, "Your account is not verified yet. Enter the code we sent you.");
    }
  });

  const onSignUp = run(async ({ name, contact, password }) => {
    const body = { name, password, channel, ...(channel === "email" ? { email: contact } : { phone: contact }) };
    const info = await auth.signUp(body);
    showCodeStep(contact.trim(), info, `We sent a 6-digit code to ${info.destination}.`);
  });

  const onVerify = run(async ({ code }) => {
    await auth.verify(pending.identifier, code);
    setView("welcome"); // the account now exists: greet them before the dialog closes
  });

  const onResend = async () => {
    setBusy(true); setError(""); setNotice("");
    try {
      const info = await auth.resend(pending.identifier);
      setWait(info.resendAfterSeconds || 60);
      setNotice("A new code is on its way.");
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  const onDeleteRequest = run(async ({ password }) => {
    const info = await auth.requestDelete(password);
    showCodeStep(null, info, `For your safety we sent a code to ${info.destination}. Enter it to delete your account.`, "delete-code");
  });

  const onDeleteConfirm = run(async ({ code }) => {
    await auth.confirmDelete(code);
    go("deleted");
  });

  // Plain render helpers (called like functions, not used as <Components/>) so inputs keep their text between renders.
  const submit = (label, danger) => (
    <button className={`btn ${danger ? "btn-danger" : "btn-dark"} auth-submit`} type="submit" disabled={busy}>
      {busy ? "Please wait…" : label}
    </button>
  );
  const messages = () => (
    <>
      {notice && <p className="auth-notice" role="status">{notice}</p>}
      {error && <p className="auth-error" role="alert">{error}</p>}
    </>
  );
  const codeField = () => (
    <Field label="6-digit code" name="code" inputMode="numeric" autoComplete="one-time-code"
      pattern="[0-9]{6}" maxLength={6} placeholder="000000" required autoFocus />
  );
  const resend = () => (
    <button type="button" className="auth-link" onClick={onResend} disabled={busy || wait > 0}>
      {wait > 0 ? `Resend code in ${wait}s` : "Send a new code"}
    </button>
  );

  return (
    <>{toast}
    <div className="auth" role="dialog" aria-modal="true" aria-label="Your account">
      <div className="auth-scrim" onClick={close} />
      <div className={`auth-card${view === "orders" ? " auth-card--wide" : ""}${view === "welcome" ? " auth-card--welcome" : ""}`}>
        <button className="icon-btn auth-close" type="button" aria-label="Close" onClick={close}><Icon name="close" size={22} /></button>

        {view === "signin" && (
          <form onSubmit={onSignIn}>
            <h2>Sign in</h2>
            <Field label="Email or mobile number" name="identifier" autoComplete="username" required autoFocus />
            <Field label="Password" name="password" type="password" autoComplete="current-password" required />
            {messages()}
            {submit("Sign in")}
            <p className="auth-switch">New here? <button type="button" className="auth-link" onClick={() => go("signup")}>Create an account</button></p>
          </form>
        )}

        {view === "signup" && (
          <form onSubmit={onSignUp}>
            <h2>Create account</h2>
            <Field label="Your name" name="name" autoComplete="name" required autoFocus />
            <div className="auth-field">
              <span>Verify with</span>
              <div className="auth-toggle" role="group" aria-label="Verification method">
                <button type="button" aria-pressed={channel === "email"} onClick={() => setChannel("email")}>Email</button>
                <button type="button" aria-pressed={channel === "sms"} onClick={() => setChannel("sms")}>Mobile OTP</button>
              </div>
            </div>
            {channel === "email"
              ? <Field key="e" label="Email address" name="contact" type="email" autoComplete="email" required />
              : <Field key="m" label="Mobile number" name="contact" type="tel" autoComplete="tel" placeholder="9876543210" hint="Indian numbers need no country code. For others, start with +" required />}
            <Field label="Password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={72} hint="At least 8 characters" required />
            {messages()}
            {submit("Send verification code")}
            <p className="auth-switch">Already have an account? <button type="button" className="auth-link" onClick={() => go("signin")}>Sign in</button></p>
          </form>
        )}

        {view === "verify" && (
          <form onSubmit={onVerify}>
            <h2>Verify your account</h2>
            {codeField()}
            {messages()}
            {submit("Verify and continue")}
            <p className="auth-switch">{resend()} · <button type="button" className="auth-link" onClick={() => go("signup")}>Change details</button></p>
          </form>
        )}

        {view === "account" && user && (
          <div>
            <h2><small>Signed in as</small>{user.name}</h2>
            <p className="auth-meta">{user.email || user.phone}</p>
            <button className="btn btn-dark auth-submit" type="button" onClick={() => go("orders")}>My orders</button>
            {user.role === "admin" && <a className="btn btn-outline auth-submit" href="#admin" onClick={close}>Admin panel</a>}
            <button className="btn btn-outline auth-submit" type="button" onClick={() => { auth.signOut(); close(); }}>Sign out</button>
            <p className="auth-switch"><button type="button" className="auth-link auth-danger" onClick={() => go("delete-password")}>Delete my account</button></p>
          </div>
        )}

        {view === "orders" && user && <MyOrders onBack={() => go("account")} />}

        {view === "delete-password" && (
          <form onSubmit={onDeleteRequest}>
            <h2>Delete account</h2>
            <p className="auth-meta">Your account and sign-in details will be permanently removed. Confirm your password and we will send you a code.</p>
            <Field label="Password" name="password" type="password" autoComplete="current-password" required autoFocus />
            {messages()}
            {submit("Send confirmation code", true)}
            <p className="auth-switch"><button type="button" className="auth-link" onClick={() => go("account")}>Keep my account</button></p>
          </form>
        )}

        {view === "delete-code" && (
          <form onSubmit={onDeleteConfirm}>
            <h2><small>To confirm,</small>enter the code</h2>
            {codeField()}
            {messages()}
            {submit("Delete my account forever", true)}
            <p className="auth-switch"><button type="button" className="auth-link" onClick={() => go("delete-password")} disabled={wait > 0}>{wait > 0 ? `New code in ${wait}s` : "Send a new code"}</button> · <button type="button" className="auth-link" onClick={() => go("account")}>Cancel</button></p>
          </form>
        )}

        {view === "welcome" && (
          <div className="welcome">
            {/* A drop of attar falls on the white card; copper silk spreads out from where it lands. */}
            <span className="welcome-silk" aria-hidden="true" />
            <svg className="welcome-fall" viewBox="24 12 20 26" aria-hidden="true" focusable="false"><path d="M34 14c4 6 8 9 8 14a8 8 0 0 1-16 0c0-5 4-8 8-14Z" /></svg>
            <svg className="welcome-mark" viewBox="12 6 42 54" aria-hidden="true" focusable="false"><path d={MARK} fillRule="evenodd" /></svg>
            <h2 tabIndex={-1} ref={welcomeRef}><small>Welcome to the house,</small><span>{firstName(user?.name) || "friend"}</span></h2>
            <p className="welcome-text">Your account is ready. Whenever you want help choosing a scent, we are one message away.</p>
            <div className="welcome-actions">
              <button className="btn btn-light" type="button" onClick={close}>Start exploring</button>
              <a className="btn btn-glass" href={ASK_URL} target="_blank" rel="noreferrer"><Icon name="whatsapp" size={18} />Ask us on WhatsApp</a>
            </div>
          </div>
        )}

        {view === "deleted" && (
          <div>
            <h2>Account deleted</h2>
            <p className="auth-meta">Your account has been removed. You are welcome back any time.</p>
            <button className="btn btn-dark auth-submit" type="button" onClick={close}>Close</button>
          </div>
        )}
      </div>
    </div>
    </>
  );
}
