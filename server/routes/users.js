import { Router } from "express";
import bcrypt from "bcryptjs";
import { db } from "../db.js";
import { authRequired, roleRequired } from "../auth.js";

const router = Router();

router.use(authRequired);

// Everyone can list users (for assignee dropdowns, share dialogs)
router.get("/", (req, res) => {
  const rows = db
    .prepare("SELECT id, username, name, email, role, manager_id FROM users ORDER BY name")
    .all();
  res.json(
    rows.map((u) => ({
      id: u.id,
      username: u.username,
      name: u.name,
      email: u.email,
      role: u.role,
      managerId: u.manager_id,
    }))
  );
});

router.post("/", roleRequired("admin"), (req, res) => {
  const { username, password, name, email, role, managerId } = req.body || {};
  if (!username || !password || !name || !role) return res.status(400).json({ error: "username, password, name, role required" });
  if (!["admin", "employee", "sales"].includes(role)) return res.status(400).json({ error: "bad role" });
  try {
    const info = db
      .prepare(
        "INSERT INTO users (username, password_hash, name, email, role, manager_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
      )
      .run(username, bcrypt.hashSync(password, 8), name, email || null, role, managerId || null, Date.now());
    res.json({ id: info.lastInsertRowid });
  } catch (e) {
    if (String(e).includes("UNIQUE")) return res.status(409).json({ error: "username taken" });
    res.status(500).json({ error: String(e) });
  }
});

router.put("/:id", roleRequired("admin"), (req, res) => {
  const id = +req.params.id;
  const { name, email, role, managerId, password } = req.body || {};
  const existing = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
  if (!existing) return res.status(404).json({ error: "not found" });
  db.prepare(
    `UPDATE users SET
      name = COALESCE(?, name),
      email = COALESCE(?, email),
      role = COALESCE(?, role),
      manager_id = ?,
      password_hash = COALESCE(?, password_hash)
    WHERE id = ?`
  ).run(
    name ?? null,
    email ?? null,
    role ?? null,
    managerId ?? null,
    password ? bcrypt.hashSync(password, 8) : null,
    id
  );
  res.json({ ok: true });
});

router.delete("/:id", roleRequired("admin"), (req, res) => {
  const id = +req.params.id;
  if (id === req.user.id) return res.status(400).json({ error: "cannot delete self" });
  db.prepare("DELETE FROM users WHERE id = ?").run(id);
  res.json({ ok: true });
});

export default router;
