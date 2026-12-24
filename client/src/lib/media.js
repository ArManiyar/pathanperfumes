const API = import.meta.env.VITE_API_URL || "";

/** Photos uploaded in the admin panel are stored as "/api/media/<id>". If the website and the API live on
 *  different addresses, that path must point at the API. Full links (https://...) are left alone. */
export const imgUrl = (u) => (u && u.startsWith("/api/") ? API + u : u || "");

/** Is this photo already on the shop's backdrop? (The admin panel puts it there; the address says so.) */
export const onShopBackdrop = (u) => /\/api\/media\/[^?]+\?(.*&)?bg=shop\b/.test(u || "");
/** The class that lets such a photo fill its panel in its true colours. */
export const photoClass = (u) => (onShopBackdrop(u) ? "photo shopbg" : "photo");
