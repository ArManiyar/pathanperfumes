import jwt from "jsonwebtoken";
import * as users from "../repositories/userRepo.js";
import { asyncHandler } from "../utils/errors.js";

export { asyncHandler };

// The app refreshes its access token when it sees this code. Other 401s (e.g. a wrong password) must not carry it.
const unauthenticated = (res, error) => res.status(401).json({ error, code: "UNAUTHENTICATED" });

export const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return unauthenticated(res, "Not signed in");

  let id, sid;
  try {
    ({ id, sid } = jwt.verify(token, process.env.JWT_SECRET));
  } catch {
    return unauthenticated(res, "Invalid or expired token");
  }
  const user = sid && (await users.findBySession(id, sid));
  if (!user) return unauthenticated(res, "Your session has ended. Please sign in again");
  req.user = user;
  next();
});

export const adminOnly = (req, res, next) => {
  if (req.user?.role !== "admin") return res.status(403).json({ error: "Admins only" });
  next();
};
