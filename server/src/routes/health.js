import { Router } from "express";
import mongoose from "mongoose";

const router = Router();

router.get("/hello", (req, res) => {
  res.json({
    message: "Hello from Pathan Perfumes",
    status: "ok",
    database: mongoose.connection.readyState === 1 ? "connected" : "not connected",
  });
});

export default router;
