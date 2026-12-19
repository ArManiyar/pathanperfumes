const API = import.meta.env.VITE_API_URL || "";

/**
 * The signed-in session, shared by everything that calls the API.
 *
 * The access token (15 minutes) lives only in this module's memory. The refresh token is in an httpOnly cookie that
 * scripts can't read. localStorage only holds a marker, so visitors who never signed in don't trigger a refresh:
 * the user's id while signed in, or SIGNING_OUT until the server has confirmed a sign-out.
 */
const KEY = "pp_session";
const SIGNING_OUT = "signing-out";
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const write = (v) => { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch { /* storage unavailable */ } };
try { localStorage.removeItem("pp_token"); } catch { /* the old 7-day token is no longer accepted */ }

let accessToken = null;
let staleAt = 0;
let userId = null;
let version = 0; // goes up on every sign-in and sign-out, so a slow refresh can't undo one
let refreshing = null;
let signingOut = null;
let notify = () => {};

const post = (path) => fetch(`${API}/api/auth${path}`, { method: "POST", credentials: "include", keepalive: true });

function clear(reason) {
  version++;
  accessToken = null;
  userId = null;
  notify(null, reason);
}

function accept({ token, expiresIn, user }) {
  version++;
  accessToken = token;
  staleAt = Date.now() + (expiresIn - 30) * 1000;
  userId = user.id;
  write(user.id);
  notify(user);
  return user;
}

async function doRefresh() {
  const before = version;
  const res = await post("/refresh");
  const data = await res.json().catch(() => ({}));
  if (version !== before) return Boolean(accessToken);
  if (res.ok) { accept(data); return true; }
  // Only a clear "no" from the server ends the session; a busy or broken server does not.
  if (res.status !== 401) throw new Error(data.error || "Something went wrong");
  write(null);
  clear("expired");
  return false;
}

/** Get a new access token. Resolves false if the person has to sign in again; throws if the server can't be reached. */
function refresh() {
  refreshing ||= doRefresh().finally(() => { refreshing = null; });
  return refreshing;
}

function sendSignOut() {
  signingOut ||= post("/logout")
    .then((res) => { if (res.ok && read() === SIGNING_OUT) write(null); })
    .catch(() => { /* offline: the marker stays, so the next page load tries again */ })
    .finally(() => { signingOut = null; });
  return signingOut;
}

/** On page load: continue the saved session, if there is one. */
export async function restoreSession() {
  const saved = read();
  if (saved === SIGNING_OUT) await sendSignOut();
  else if (saved && !accessToken) await refresh().catch(() => {});
}

/** Run a sign-in request, once any refresh or sign-out under way is done (their cookies would replace the new one). */
export async function signInWith(send) {
  await Promise.allSettled([refreshing, signingOut]);
  return accept(await send());
}

export function signOut() {
  write(SIGNING_OUT);
  clear("signed-out");
  return sendSignOut();
}

/** The account was deleted: the server has already removed its sessions. */
export function forgetSession() {
  write(null);
  clear("signed-out");
}

/** fetch() for signed-in requests: adds the access token, and renews it when it has expired. */
export async function authFetch(path, options = {}) {
  const send = () => fetch(`${API}${path}`, {
    ...options,
    headers: { ...options.headers, ...(accessToken && { Authorization: `Bearer ${accessToken}` }) },
  });
  if (accessToken && Date.now() > staleAt) await refresh();
  const used = accessToken;
  const res = await send();
  if (res.status !== 401) return res;
  const { code } = await res.clone().json().catch(() => ({}));
  if (code !== "UNAUTHENTICATED") return res; // e.g. a wrong password
  if (accessToken === used && !(await refresh())) return res;
  return send();
}

/** `listener(user | null, reason)` runs on every change, including ones made in another tab. Returns a stop function. */
export function watchSession(listener) {
  notify = listener;
  const onStorage = (e) => {
    if (e.key !== KEY) return;
    const saved = read();
    if (!saved || saved === SIGNING_OUT) { if (userId) clear("signed-out"); }
    else if (saved !== userId) { accessToken = null; refresh().catch(() => {}); }
  };
  window.addEventListener("storage", onStorage);
  return () => { notify = () => {}; window.removeEventListener("storage", onStorage); };
}
