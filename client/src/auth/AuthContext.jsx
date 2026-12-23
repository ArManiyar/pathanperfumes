import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { encryptPassword } from "./encryptPassword.js";
import { authFetch, forgetSession, restoreSession, signInWith, signOut, watchSession } from "./session.js";

const API = import.meta.env.VITE_API_URL || "";

/** Calls /api/auth/*. Errors carry .message (safe to show), .code and .status. */
async function request(path, { method = "GET", body, signedIn } = {}) {
  let res;
  try {
    const options = { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined };
    res = signedIn
      ? await authFetch(`/api/auth${path}`, options)
      : await fetch(`${API}/api/auth${path}`, { ...options, credentials: "include" }); // signing in sets the refresh cookie
  } catch {
    throw Object.assign(new Error("Cannot reach the server. Check your connection and try again."), { code: "NETWORK" });
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || "Something went wrong"), { code: data.code, status: res.status });
  return data;
}

/** POST a body whose `password` is replaced by `encryptedPassword`. */
async function postWithPassword(path, { password, ...body }, signedIn) {
  const encryptedPassword = await encryptPassword(password, await request("/password-key"));
  return request(path, { method: "POST", body: { ...body, encryptedPassword }, signedIn });
}

/** Where to come back to after signing in (for example the checkout), kept for this tab only. */
const RETURN_KEY = "pp_return";
/** Where sign-in will lead, without forgetting it. */
export const peekReturn = () => { try { return sessionStorage.getItem(RETURN_KEY); } catch { return null; } };
export const takeReturn = () => { try { const r = sessionStorage.getItem(RETURN_KEY); sessionStorage.removeItem(RETURN_KEY); return r; } catch { return null; } };
function goTo(page, returnTo) {
  try { if (returnTo && !/^#(signin|signup|forgot|verify)$/.test(returnTo)) sessionStorage.setItem(RETURN_KEY, returnTo); } catch { /* storage unavailable */ }
  window.location.hash = page;
}

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checked, setChecked] = useState(false); // false while a saved session is still being confirmed

  useEffect(() => {
    let live = true;
    let restoring = true;
    const stop = watchSession((next, reason) => {
      setUser(next);
      if (reason === "expired" && !restoring) goTo("signin", window.location.hash); // it ended while they were using the site
    });
    restoreSession().finally(() => { restoring = false; if (live) setChecked(true); });
    return () => { live = false; stop(); };
  }, []);

  const value = useMemo(() => ({
    user,
    checked,
    /** Opens an account page: signin | signup | forgot | account | orders. Pages that need an account send guests to sign in first. */
    open: (p, returnTo) => {
      const page = p || (user ? "account" : "signin");
      if ((page === "account" || page === "orders") && !user) return goTo("signin", `#${page}`);
      goTo(page, returnTo);
    },
    signOut,
    signIn: (identifier, password) => signInWith(() => postWithPassword("/login", { identifier, password })),
    signUp: (form) => postWithPassword("/register", form),
    verify: (identifier, code) => signInWith(() => request("/verify", { method: "POST", body: { identifier, code } })),
    resend: (identifier) => request("/resend", { method: "POST", body: { identifier } }),
    forgot: (identifier) => request("/forgot", { method: "POST", body: { identifier } }),
    forgotVerify: (identifier, code) => request("/forgot/verify", { method: "POST", body: { identifier, code } }),
    resetPassword: (ticket, password) => postWithPassword("/forgot/reset", { ticket, password }),
    requestDelete: (password) => postWithPassword("/delete/request", { password }, true),
    confirmDelete: (code) => request("/me", { method: "DELETE", body: { code }, signedIn: true }).then(forgetSession),
  }), [user, checked]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
