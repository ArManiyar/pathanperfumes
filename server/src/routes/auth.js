import { Router } from "express";
import jwt from "jsonwebtoken";
import * as users from "../repositories/userRepo.js";
import { asyncHandler, protect } from "../middleware/auth.js";
import { hashPassword, checkPassword } from "../utils/password.js";
import { parseCredentials } from "../utils/validate.js";
import { HttpError } from "../utils/errors.js";

const router = Router();

const signToken = (user) => jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: "7d" });
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role });

router.post("/register", asyncHandler(async (req, res) => {
  const { name, email, password, phone } = parseCredentials(req.body, { register: true });
  if (await users.emailExists(email)) throw new HttpError(409, "Email already registered");
  // role is never taken from the request: new accounts are always customers
  const user = await users.create({ name, email, phone, passwordHash: await hashPassword(password) });
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
}));

router.post("/login", asyncHandler(async (req, res) => {
  const { email, password } = parseCredentials(req.body);
  const user = await users.findByEmailWithHash(email);
  if (!user || !(await checkPassword(password, user.password_hash))) {
    throw new HttpError(401, "Wrong email or password");
  }
  res.json({ token: signToken(user), user: publicUser(user) });
}));

router.get("/me", protect, (req, res) => res.json({ user: publicUser(req.user) }));

export default router;
