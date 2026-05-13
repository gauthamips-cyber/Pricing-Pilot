import { Router } from "express";
import bcrypt from "bcryptjs";
import { db } from "../db.js";
import { signToken, authRequired } from "../auth.js";

const router = Router();

router.post("/login", (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: "username and password required" });
  const user = db.prepare("SELECT * FROM users WHERE username = ?").get(username);
  if (!user) return res.status(401).json({ error: "invalid credentials" });
  if (!bcrypt.compareSync(password, user.password_hash)) return res.status(401).json({ error: "invalid credentials" });
  const token = signToken(user);
  res.json({
    token,
    user: { id: user.id, username: user.username, name: user.name, email: user.email, role: user.role, managerId: user.manager_id },
  });
});

router.get("/me", authRequired, (req, res) => {
  const user = db.prepare("SELECT id, username, name, email, role, manager_id FROM users WHERE id = ?").get(req.user.id);
  if (!user) return res.status(404).json({ error: "user not found" });
  res.json({ id: user.id, username: user.username, name: user.name, email: user.email, role: user.role, managerId: user.manager_id });
});

export default router;
