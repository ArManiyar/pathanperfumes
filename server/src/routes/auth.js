import { Router } from "express";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { asyncHandler, protect } from "../middleware/auth.js";

const router = Router();

const signToken = (user) =>
  jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });

const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role });

router.post(
  "/register",
  asyncHandler(async (req, res) => {
    const { name, email, password, phone } = req.body || {};
    if (!name || !email || !password || password.length < 8) {
      return res.status(400).json({ error: "Name, email and a password of 8+ characters are required" });
    }
    if (await User.findOne({ email })) {
      return res.status(409).json({ error: "Email already registered" });
    }
    // role is never taken from the request: new accounts are always customers
    const user = await User.create({ name, email, password, phone });
    res.status(201).json({ token: signToken(user), user: publicUser(user) });
  })
);

router.post(
  "/login",
  asyncHandler(async (req, res) => {
    const { email, password } = req.body || {};
    const user = await User.findOne({ email }).select("+password");
    if (!user || !(await user.matchPassword(password || ""))) {
      return res.status(401).json({ error: "Wrong email or password" });
    }
    res.json({ token: signToken(user), user: publicUser(user) });
  })
);

router.get("/me", protect, (req, res) => res.json({ user: publicUser(req.user) }));

export default router;
