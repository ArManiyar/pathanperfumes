const NAME = "pp_refresh";

/**
 * httpOnly: page scripts can't read it. Strict: other websites can't make the browser send it, so the API must be on
 * the same site as the shop (pathanperfumes.com + api.pathanperfumes.com is fine). Only sent to /api/auth.
 */
const options = (req) => ({
  httpOnly: true,
  sameSite: "strict",
  secure: req.secure || process.env.NODE_ENV === "production",
  path: "/api/auth",
});

export const setRefreshCookie = (req, res, token, maxAge) => res.cookie(NAME, token, { ...options(req), maxAge });
export const clearRefreshCookie = (req, res) => res.clearCookie(NAME, options(req));

export function readRefreshCookie(req) {
  const pair = (req.headers.cookie || "").split(";").map((s) => s.trim()).find((s) => s.startsWith(`${NAME}=`));
  return pair ? pair.slice(NAME.length + 1) : null; // the token only has URL-safe characters, so nothing to decode
}
