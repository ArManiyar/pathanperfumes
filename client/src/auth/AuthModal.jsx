import { useEffect, useRef, useState } from "react";
import { Icon } from "../components/Icons.jsx";
import { useAuth } from "./AuthContext.jsx";
import MyOrders from "./MyOrders.jsx";
import { Logo, Mark, UrduName } from "../components/Logo.jsx";

const firstName = (name) => (name || "").trim().split(/\s+/)[0];

/**
 * "Welcome back" after a sign-in: a dark card under the header with the copper mark, the name and a copper line along
 * its foot that runs out as the seconds pass. When the line is empty the card leaves; hovering or focusing it holds both.
 */
const TOAST_MS = 5000;
function WelcomeBack({ name, isNew, onDone }) {
  const [leaving, setLeaving] = useState(false);
  const [held, setHeld] = useState(false);
  return (
    <div className={`greet-toast${leaving ? " is-leaving" : ""}${held ? " is-held" : ""}`} role="status" style={{ "--greet-ms": `${TOAST_MS}ms` }}
      onAnimationEnd={(e) => leaving && e.target === e.currentTarget && onDone()}
      onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
      <Mark className="greet-mark" dotClass="greet-drop" />
      <div className="greet-text">
        <p className="greet-title">{isNew ? "Welcome" : "Welcome back"}, {name || "friend"}</p>
        <p className="greet-sub">{isNew ? "Your account is ready. Your orders will appear in My orders." : "You are signed in. Your bag and orders are ready."}</p>
      </div>
      <button type="button" className="greet-x" aria-label="Dismiss" onClick={() => setLeaving(true)}><Icon name="close" size={18} /></button>
      <span className="greet-time" aria-hidden="true" onAnimationEnd={() => setLeaving(true)} />
    </div>
  );
}

const isEmail = (s) => s.includes("@");

function Field({ label, hint, aside, prefix, ...input }) {
  return (
    <label className="auth-field">
      <span className="auth-label">{label}{aside}</span>
      <span className="auth-box">
        {prefix && <span className="auth-prefix" aria-hidden="true">{prefix}</span>}
        <input {...input} />
      </span>
      {hint && <small>{hint}</small>}
    </label>
  );
}

/** A password field with a button that shows what was typed. */
function PasswordField({ label, hint, ...input }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="auth-field">
      <label className="auth-label" htmlFor={input.id}>{label}</label>
      <span className="auth-box">
        <input {...input} type={shown ? "text" : "password"} aria-describedby={hint ? `${input.id}-hint` : undefined} />
        <button type="button" className="auth-eye" aria-label={shown ? "Hide password" : "Show password"} aria-pressed={shown}
          onClick={() => setShown((v) => !v)}><Icon name={shown ? "eye-off" : "eye"} size={19} /></button>
      </span>
      {hint && <small id={`${input.id}-hint`}>{hint}</small>}
    </div>
  );
}

/** What the dark side of the dialog says on each screen. Only sign-in and sign-up list what an account gives. */
const BRAND = {
  signin: { lead: "Welcome back", rest: "to your scents",
    points: ["Track every order in My orders", "An email as it is packed and shipped", "Your name and number filled in at checkout"] },
  signup: { lead: "Find the attar", rest: "that suits you",
    points: ["Follow every order in My orders", "An email as it is packed and shipped", "Checkout that remembers your name and number"] },
  verify: { lead: "One small step", rest: "and you are in" },
  forgot: { lead: "Locked out?", rest: "We will get you back in",
    points: ["A code to your email or phone", "Takes under a minute", "Your bag and orders stay safe"] },
  "forgot-done": { lead: "All set,", rest: "welcome back in" },
  account: { lead: "Good to see", rest: "you again" },
  orders: { lead: "Every order,", rest: "in one place" },
  "delete-password": { lead: "Before you go,", rest: "one last check" },
  "delete-code": { lead: "Before you go,", rest: "one last check" },
  deleted: { lead: "You are welcome", rest: "back any time" },
};

function Brand({ view }) {
  const b = BRAND[view] || (view.startsWith("forgot") ? BRAND.forgot : BRAND.signin);
  return (
    <aside className="auth-brand" aria-hidden="true">
      <Logo className="auth-brand-logo" plain />
      <div className="auth-brand-body">
        <Mark className="auth-brand-mark" />
        <p className="auth-brand-head">{b.lead} <span>{b.rest}</span></p>
        <UrduName className="auth-brand-urdu" />
        {b.points && (
          <ul className="auth-brand-points">
            {b.points.map((t) => <li key={t}><Icon name="check" size={16} />{t}</li>)}
          </ul>
        )}
      </div>
      <p className="auth-brand-foot">Perfume, attar &amp; oud</p>
    </aside>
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

const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Six boxes for a 6-digit code. Typing moves on, Backspace moves back, and a pasted or autofilled code fills them all. */
function CodeBoxes({ value, onChange, label = "6-digit code" }) {
  const boxes = useRef([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || "");
  const focus = (i) => boxes.current[Math.max(0, Math.min(5, i))]?.focus();
  const fill = (i, typed) => {
    const got = typed.replace(/\D/g, "");
    if (!got) return;
    const next = [...digits];
    got.slice(0, 6 - i).split("").forEach((d, k) => { next[i + k] = d; });
    onChange(next.join(""));
    focus(i + got.length);
  };
  const onKey = (i) => (e) => {
    if (e.key === "Backspace" && !digits[i]) { e.preventDefault(); const next = [...digits]; next[i - 1] = ""; onChange(next.join("")); focus(i - 1); }
    else if (e.key === "ArrowLeft") focus(i - 1);
    else if (e.key === "ArrowRight") focus(i + 1);
  };
  return (
    <div className="auth-field">
      <span className="auth-label" id="code-label">{label}</span>
      <div className="code-boxes" role="group" aria-labelledby="code-label">
        {digits.map((d, i) => (
          <input key={i} ref={(el) => { boxes.current[i] = el; }} value={d} aria-label={`Digit ${i + 1}`}
            inputMode="numeric" autoComplete={i === 0 ? "one-time-code" : "off"} autoFocus={i === 0}
            onChange={(e) => { const t = e.target.value; if (!t) { const next = [...digits]; next[i] = ""; onChange(next.join("")); } else fill(i, d ? t.replace(d, "") || t : t); }}
            onPaste={(e) => { e.preventDefault(); fill(i, e.clipboardData.getData("text")); }}
            onKeyDown={onKey(i)} onFocus={(e) => e.target.select()} />
        ))}
      </div>
    </div>
  );
}

/** Three short bars and "Step 2 of 3" for the forgot-password screens. */
const Steps = ({ at }) => (
  <div className="auth-steps">
    <span className="auth-steps-bars" aria-hidden="true">{[1, 2, 3].map((n) => <i key={n} className={n <= at ? "is-on" : ""} />)}</span>
    <span className="auth-steps-text">Step {at} of 3</span>
  </div>
);

/** A rule for the new password that ticks itself off as it is met. */
const Rule = ({ ok, children }) => (
  <li className={ok ? "is-met" : ""}><span className="auth-rule-dot" aria-hidden="true"><Icon name="check" size={12} /></span>{children}<span className="sr-only">{ok ? " (done)" : " (not yet)"}</span></li>
);

export default function AuthModal() {
  const auth = useAuth();
  const { panel, close, user } = auth;

  const [view, setView] = useState("signin"); // signin | signup | verify | forgot | forgot-code | forgot-password | forgot-done | account | orders | delete-password | delete-code | deleted
  const [pending, setPending] = useState(null); // { identifier, destination } while waiting for a code
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [channel, setChannel] = useState("email");
  const [intl, setIntl] = useState(false); // a mobile number typed with its own country code (+44...) loses the +91
  const [wait, setWait] = useCountdown();
  const [greet, setGreet] = useState(null); // the "Welcome back" card: { name } after a sign-in
  const [draft, setDraft] = useState(""); // the email or phone typed last, carried between sign-in and forgot password
  const [reset, setReset] = useState(null); // forgot password: { identifier, destination, channel, ticket }
  const [code, setCode] = useState("");
  const [pw, setPw] = useState({ a: "", b: "" });


  // Each time the dialog is opened, start on the right screen.
  useEffect(() => {
    if (panel) { setView(panel); setError(""); setNotice(""); setPending(null); setReset(null); }
  }, [panel]);

  useEffect(() => {
    if (!panel) return;
    document.body.style.overflow = "hidden";
    const onKey = (e) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [panel, close]);

  const toast = greet && <WelcomeBack key={greet.at} name={greet.name} isNew={greet.isNew} onDone={() => setGreet(null)} />;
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
    const who = await auth.verify(pending.identifier, code);
    close(); // the account now exists: greet them with the same toast as a sign-in
    setGreet({ name: firstName(who?.name), isNew: true, at: Date.now() });
  });

  const onResend = async () => {
    setBusy(true); setError(""); setNotice("");
    try {
      const info = await auth.resend(pending.identifier);
      setWait(info.resendAfterSeconds || 60);
      setNotice("A new code is on its way.");
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  // ---------- forgot password ----------
  const startForgot = (from) => { setDraft(from || draft); go("forgot"); };

  const sendResetCode = async (identifier) => {
    const info = await auth.forgot(identifier);
    setReset({ identifier, destination: info.destination || identifier, channel: info.channel });
    setCode("");
    setWait(info.resendAfterSeconds || 60);
  };

  const onForgot = run(async ({ identifier }) => {
    const id = identifier.trim();
    setDraft(id);
    await sendResetCode(id);
    setView("forgot-code");
  });

  const onForgotResend = async () => {
    setBusy(true); setError(""); setNotice("");
    try { await sendResetCode(reset.identifier); setNotice("A new code is on its way."); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  const onForgotVerify = run(async () => {
    if (code.length !== 6) throw new Error("Enter all 6 digits of the code.");
    const { ticket } = await auth.forgotVerify(reset.identifier, code);
    setReset((r) => ({ ...r, ticket }));
    setPw({ a: "", b: "" });
    setView("forgot-password");
  });

  const pwLong = pw.a.length >= 8;
  const pwMatch = pw.a.length > 0 && pw.a === pw.b;
  const onForgotSave = run(async () => {
    if (!pwLong) throw new Error("Your new password needs at least 8 characters.");
    if (!pwMatch) throw new Error("The two passwords are not the same. Type it again.");
    try {
      await auth.resetPassword(reset.ticket, pw.a);
    } catch (err) {
      if (err.code !== "RESET_EXPIRED") throw err;
      go("forgot"); // too slow, or used already: start again from the email or phone
      setError("That took a little too long. Ask for a new code to try again.");
      return;
    }
    setPw({ a: "", b: "" });
    go("forgot-done");
  });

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

  const cardClass = `auth-card auth-card--split${view === "orders" ? " auth-card--wide" : ""}`;

  return (
    <>{toast}
    <div className="auth" role="dialog" aria-modal="true" aria-label="Your account">
      <div className="auth-scrim" onClick={close} />
      <div className={cardClass}>
        <button className="icon-btn auth-close" type="button" aria-label="Close" onClick={close}><Icon name="close" size={22} /></button>
        <Brand view={view} />

        <div className="auth-main">
        {view === "signin" && (
          <form onSubmit={onSignIn} className="auth-form">
            <h2>Welcome back</h2>
            <p className="auth-meta">Sign in to see your orders and check out faster.</p>
            <Field label="Email or phone number" name="identifier" autoComplete="username" placeholder="you@example.com" required autoFocus
              defaultValue={draft} onInput={(e) => setDraft(e.currentTarget.value.trim())} />
            <PasswordField id="signin-password" label="Password" name="password" autoComplete="current-password" required />
            <p className="auth-forgot-row"><button type="button" className="auth-link auth-forgot" onClick={() => startForgot()}>Forgot password?</button></p>
            {messages()}
            {submit("Sign in")}
            <p className="auth-switch">New to Pathan Perfumes? <button type="button" className="auth-link" onClick={() => go("signup")}>Create an account</button></p>
          </form>
        )}

        {view === "signup" && (
          <form onSubmit={onSignUp} className="auth-form">
            <h2>Join Pathan Perfumes</h2>
            <p className="auth-meta">It takes a minute. We will send you a code to confirm it is you.</p>
            <Field label="Full name" name="name" autoComplete="name" required autoFocus />
            <div className="auth-field">
              <span className="auth-label" id="verify-with">Verify with</span>
              <div className="auth-toggle" role="group" aria-labelledby="verify-with">
                <button type="button" aria-pressed={channel === "email"} onClick={() => setChannel("email")}>Email</button>
                <button type="button" aria-pressed={channel === "sms"} onClick={() => { setChannel("sms"); setIntl(false); }}>Phone number</button>
              </div>
            </div>
            {channel === "email"
              ? <Field key="e" label="Email" name="contact" type="email" autoComplete="email" placeholder="you@example.com" required />
              : <Field key="m" label="Phone number" name="contact" type="tel" autoComplete="tel" inputMode="tel" placeholder="98765 43210"
                  prefix={intl ? null : "+91"} onInput={(e) => setIntl(e.currentTarget.value.trim().startsWith("+"))}
                  hint="We will text you a code. Outside India? Start with your country code, like +44." required />}
            <PasswordField id="signup-password" label="Create a password" name="password" autoComplete="new-password" minLength={8} maxLength={72}
              hint="At least 8 characters." required />
            {messages()}
            {submit("Create account")}
            <p className="auth-switch">Already have an account? <button type="button" className="auth-link" onClick={() => go("signin")}>Sign in</button></p>
          </form>
        )}

        {view === "verify" && (
          <form onSubmit={onVerify} className="auth-form">
            <h2>Enter your code</h2>
            {messages()}
            {codeField()}
            {submit("Verify and continue")}
            <p className="auth-switch">{resend()} · <button type="button" className="auth-link" onClick={() => go("signup")}>Change details</button></p>
          </form>
        )}

        {view === "forgot" && (
          <form onSubmit={onForgot} className="auth-form auth-step-in" key="forgot">
            <Steps at={1} />
            <h2>Forgot your password?</h2>
            <p className="auth-meta">No problem. Enter the email or phone number you sign in with and we will send you a code to reset it.</p>
            <Field label="Email or phone number" name="identifier" autoComplete="username" placeholder="you@example.com" required autoFocus
              defaultValue={draft} hint="A phone number works with or without +91." />
            {messages()}
            {submit("Send code")}
            <p className="auth-switch">Remembered it? <button type="button" className="auth-link" onClick={() => go("signin")}>Back to sign in</button></p>
          </form>
        )}

        {view === "forgot-code" && reset && (
          <form onSubmit={onForgotVerify} className="auth-form auth-step-in" key="forgot-code">
            <Steps at={2} />
            <h2>Enter the code</h2>
            <p className="auth-meta">If <strong>{reset.destination}</strong> has an account with us, we sent it a 6-digit code {reset.channel === "sms" ? "by text message" : "by email"}. It expires in 10 minutes.</p>
            <CodeBoxes value={code} onChange={setCode} />
            <div className="auth-resend">
              <span aria-live="polite">{wait > 0 ? `You can resend in ${clock(wait)}` : "Did not get it?"}</span>
              <button type="button" className="auth-link" onClick={onForgotResend} disabled={busy || wait > 0}>Resend code</button>
            </div>
            {messages()}
            {submit("Verify")}
            <button type="button" className="auth-back" onClick={() => go("forgot")}><Icon name="arrow" size={18} />Use a different email or phone</button>
            <p className="auth-switch">Remembered it? <button type="button" className="auth-link" onClick={() => go("signin")}>Back to sign in</button></p>
          </form>
        )}

        {view === "forgot-password" && reset?.ticket && (
          <form onSubmit={onForgotSave} className="auth-form auth-step-in" key="forgot-password">
            <Steps at={3} />
            <h2>Set a new password</h2>
            <p className="auth-meta">You will use it to sign in from now on.</p>
            <PasswordField id="reset-password" label="New password" name="password" autoComplete="new-password" minLength={8} maxLength={72} required autoFocus
              value={pw.a} onChange={(e) => setPw((p) => ({ ...p, a: e.target.value }))} />
            <PasswordField id="reset-confirm" label="Type it again" name="confirm" autoComplete="new-password" maxLength={72} required
              value={pw.b} onChange={(e) => setPw((p) => ({ ...p, b: e.target.value }))} />
            <ul className="auth-rules" aria-label="Your new password">
              <Rule ok={pwLong}>At least 8 characters</Rule>
              <Rule ok={pwMatch}>Both passwords match</Rule>
            </ul>
            {messages()}
            {submit("Save new password")}
            <p className="auth-switch">Remembered it? <button type="button" className="auth-link" onClick={() => go("signin")}>Back to sign in</button></p>
          </form>
        )}

        {view === "forgot-done" && (
          <div className="auth-form auth-step-in" key="forgot-done">
            <svg className="auth-done-mark" viewBox="0 0 96 96" width="84" height="84" aria-hidden="true">
              <circle cx="48" cy="48" r="44" className="auth-done-bg" />
              <circle cx="48" cy="48" r="44" className="auth-done-ring" pathLength="1" transform="rotate(-90 48 48)" />
              <path d="M30 49l12 12 25-26" className="auth-done-tick" pathLength="1" />
            </svg>
            <h2>Password changed</h2>
            <p className="auth-meta" role="status">You can now sign in with your new password. For your safety we signed you out on your other devices.</p>
            <button className="btn btn-dark auth-submit" type="button" onClick={() => { setDraft(reset?.identifier || draft); go("signin"); }}>Sign in</button>
          </div>
        )}

        {view === "account" && user && (
          <div className="auth-form">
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
          <form onSubmit={onDeleteRequest} className="auth-form">
            <h2>Delete account</h2>
            <p className="auth-meta">Your account and sign-in details will be permanently removed. Confirm your password and we will send you a code.</p>
            <PasswordField id="delete-password" label="Password" name="password" autoComplete="current-password" required autoFocus />
            {messages()}
            {submit("Send confirmation code", true)}
            <p className="auth-switch"><button type="button" className="auth-link" onClick={() => go("account")}>Keep my account</button></p>
          </form>
        )}

        {view === "delete-code" && (
          <form onSubmit={onDeleteConfirm} className="auth-form">
            <h2><small>To confirm,</small>enter the code</h2>
            {messages()}
            {codeField()}
            {submit("Delete my account forever", true)}
            <p className="auth-switch"><button type="button" className="auth-link" onClick={() => go("delete-password")} disabled={wait > 0}>{wait > 0 ? `New code in ${wait}s` : "Send a new code"}</button> · <button type="button" className="auth-link" onClick={() => go("account")}>Cancel</button></p>
          </form>
        )}

        {view === "deleted" && (
          <div className="auth-form">
            <h2>Account deleted</h2>
            <p className="auth-meta">Your account has been removed. You are welcome back any time.</p>
            <button className="btn btn-dark auth-submit" type="button" onClick={close}>Close</button>
          </div>
        )}
        </div>

      </div>
    </div>
    </>
  );
}
