const API = import.meta.env.VITE_API_URL || "";

/** Photos uploaded in the admin panel are stored as "/api/media/<id>". If the website and the API live on
 *  different addresses, that path must point at the API. Full links (https://...) are left alone. */
export const imgUrl = (u) => (u && u.startsWith("/api/") ? API + u : u || "");
