import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { encryptPassword } from "./encryptPassword.js";

const API = import.meta.env.VITE_API_URL || "";
const KEY = "pp_token";

// localStorage can be unavailable (private mode, blocked cookies): the app still works, just without staying signed in.
const readToken = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const writeToken = (t) => { try { t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY); } catch { /* ignore */ } };

/** Calls /api/auth/*. Errors carry .message (safe to show), .code and .status. */
async function request(path, { method = "GET", body, token } = {}) {
  let res;
  try {
    res = await fetch(`${API}/api/auth${path}`, {
      method,
      headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw Object.assign(new Error("Cannot reach the server. Check your connection and try again."), { code: "NETWORK" });
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || "Something went wrong"), { code: data.code, status: res.status });
  return data;
}

/** POST a body whose `password` is replaced by `encryptedPassword`. */
async function postWithPassword(path, { password, ...body }, token) {
  const encryptedPassword = await encryptPassword(password, await request("/password-key"));
  return request(path, { method: "POST", body: { ...body, encryptedPassword }, token });
}

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(readToken);
  const [user, setUser] = useState(null);
  const [checked, setChecked] = useState(() => !readToken()); // false while a saved session is still being confirmed
  const [panel, setPanel] = useState(null); // null (closed) | "signin" | "signup" | "account"

  // Restore the session on page load; drop a token the server no longer accepts.
  useEffect(() => {
    if (!token) { setUser(null); setChecked(true); return; }
    let live = true;
    request("/me", { token })
      .then((d) => live && setUser(d.user))
      .catch((e) => { if (live && e.status === 401) { writeToken(null); setToken(null); } })
      .finally(() => live && setChecked(true));
    return () => { live = false; };
  }, [token]);

  const value = useMemo(() => {
    const accept = (d) => { writeToken(d.token); setToken(d.token); setUser(d.user); return d.user; };
    const signOut = () => { writeToken(null); setToken(null); setUser(null); };
    return {
      user,
      checked,
      panel,
      open: (p) => setPanel(p || (user ? "account" : "signin")),
      close: () => setPanel(null),
      signOut,
      signIn: (identifier, password) => postWithPassword("/login", { identifier, password }).then(accept),
      signUp: (form) => postWithPassword("/register", form),
      verify: (identifier, code) => request("/verify", { method: "POST", body: { identifier, code } }).then(accept),
      resend: (identifier) => request("/resend", { method: "POST", body: { identifier } }),
      requestDelete: (password) => postWithPassword("/delete/request", { password }, token),
      confirmDelete: (code) => request("/me", { method: "DELETE", body: { code }, token }).then(signOut),
    };
  }, [user, checked, panel, token]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
