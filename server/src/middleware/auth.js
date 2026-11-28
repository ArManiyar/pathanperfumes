import jwt from "jsonwebtoken";
import * as users from "../repositories/userRepo.js";
import { asyncHandler } from "../utils/errors.js";

export { asyncHandler };

export const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Not signed in" });

  let id;
  try {
    ({ id } = jwt.verify(token, process.env.JWT_SECRET));
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
  const user = await users.findById(id);
  if (!user) return res.status(401).json({ error: "User no longer exists" });
  req.user = user;
  next();
});

export const adminOnly = (req, res, next) => {
  if (req.user?.role !== "admin") return res.status(403).json({ error: "Admins only" });
  next();
};
