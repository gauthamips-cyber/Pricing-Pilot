import { Router } from "express";
import { db } from "../db.js";
import { authRequired, roleRequired } from "../auth.js";

const router = Router();
router.use(authRequired);

router.get("/", (req, res) => {
  const rows = db.prepare("SELECT id, title, body, created_at AS createdAt FROM news ORDER BY created_at DESC LIMIT 20").all();
  res.json(rows);
});

router.post("/", roleRequired("admin"), (req, res) => {
  const { title, body } = req.body || {};
  if (!title || !body) return res.status(400).json({ error: "title and body required" });
  const info = db.prepare("INSERT INTO news (title, body, created_at) VALUES (?, ?, ?)").run(title, body, Date.now());
  res.json({ id: info.lastInsertRowid });
});

export default router;
