import { Router } from "express";
import { db } from "../db.js";
import { authRequired } from "../auth.js";

const router = Router();
router.use(authRequired);

function canSeePortfolio(userId, role, portfolio) {
  if (!portfolio) return null;
  if (role === "admin") return "edit";
  if (portfolio.owner_id === userId) return "edit";
  const share = db
    .prepare("SELECT access FROM portfolio_shares WHERE portfolio_id = ? AND user_id = ?")
    .get(portfolio.id, userId);
  if (share) return share.access;
  return null;
}

function listVisibleIds(userId, role) {
  if (role === "admin") {
    return db.prepare("SELECT id FROM portfolios").all().map((r) => r.id);
  }
  return db
    .prepare(
      `SELECT id FROM portfolios WHERE owner_id = ?
       UNION
       SELECT portfolio_id AS id FROM portfolio_shares WHERE user_id = ?`
    )
    .all(userId, userId)
    .map((r) => r.id);
}

function hydrate(row, userId, role) {
  const shares = db
    .prepare(
      `SELECT ps.user_id AS userId, ps.access, u.name, u.username
       FROM portfolio_shares ps JOIN users u ON u.id = ps.user_id
       WHERE ps.portfolio_id = ?`
    )
    .all(row.id);
  const owner = db.prepare("SELECT id, name, username FROM users WHERE id = ?").get(row.owner_id);
  return {
    id: row.id,
    name: row.name,
    ownerId: row.owner_id,
    ownerName: owner ? owner.name : "(unknown)",
    filters: JSON.parse(row.filters_json),
    overrides: JSON.parse(row.overrides_json || "{}"),
    shares,
    access: canSeePortfolio(userId, role, row),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

router.get("/", (req, res) => {
  const ids = listVisibleIds(req.user.id, req.user.role);
  if (ids.length === 0) return res.json([]);
  const rows = db
    .prepare(`SELECT * FROM portfolios WHERE id IN (${ids.map(() => "?").join(",")}) ORDER BY updated_at DESC`)
    .all(...ids);
  res.json(rows.map((r) => hydrate(r, req.user.id, req.user.role)));
});

router.get("/:id", (req, res) => {
  const row = db.prepare("SELECT * FROM portfolios WHERE id = ?").get(+req.params.id);
  const access = canSeePortfolio(req.user.id, req.user.role, row);
  if (!access) return res.status(404).json({ error: "not found" });
  res.json(hydrate(row, req.user.id, req.user.role));
});

router.post("/", (req, res) => {
  if (req.user.role === "sales") return res.status(403).json({ error: "sales cannot create portfolios" });
  const { name, filters, overrides } = req.body || {};
  if (!name || !filters) return res.status(400).json({ error: "name and filters required" });
  const t = Date.now();
  const info = db
    .prepare(
      "INSERT INTO portfolios (name, owner_id, filters_json, overrides_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
    )
    .run(name, req.user.id, JSON.stringify(filters), JSON.stringify(overrides || {}), t, t);
  res.json({ id: info.lastInsertRowid });
});

router.put("/:id", (req, res) => {
  const id = +req.params.id;
  const row = db.prepare("SELECT * FROM portfolios WHERE id = ?").get(id);
  const access = canSeePortfolio(req.user.id, req.user.role, row);
  if (access !== "edit") return res.status(403).json({ error: "no edit access" });
  const { name, filters, overrides } = req.body || {};
  db.prepare(
    `UPDATE portfolios SET
      name = COALESCE(?, name),
      filters_json = COALESCE(?, filters_json),
      overrides_json = COALESCE(?, overrides_json),
      updated_at = ?
    WHERE id = ?`
  ).run(
    name ?? null,
    filters ? JSON.stringify(filters) : null,
    overrides ? JSON.stringify(overrides) : null,
    Date.now(),
    id
  );
  res.json({ ok: true });
});

router.delete("/:id", (req, res) => {
  const id = +req.params.id;
  const row = db.prepare("SELECT * FROM portfolios WHERE id = ?").get(id);
  if (!row) return res.status(404).json({ error: "not found" });
  if (req.user.role !== "admin" && row.owner_id !== req.user.id) {
    return res.status(403).json({ error: "forbidden" });
  }
  db.prepare("DELETE FROM portfolios WHERE id = ?").run(id);
  res.json({ ok: true });
});

router.post("/:id/share", (req, res) => {
  const id = +req.params.id;
  const row = db.prepare("SELECT * FROM portfolios WHERE id = ?").get(id);
  if (!row) return res.status(404).json({ error: "not found" });
  if (req.user.role !== "admin" && row.owner_id !== req.user.id) {
    return res.status(403).json({ error: "only owner can share" });
  }
  const { userId, access } = req.body || {};
  if (!userId || !["view", "edit"].includes(access)) return res.status(400).json({ error: "userId and access required" });
  db.prepare(
    "INSERT INTO portfolio_shares (portfolio_id, user_id, access) VALUES (?, ?, ?) ON CONFLICT(portfolio_id, user_id) DO UPDATE SET access = excluded.access"
  ).run(id, userId, access);
  res.json({ ok: true });
});

router.delete("/:id/share/:userId", (req, res) => {
  const id = +req.params.id;
  const userId = +req.params.userId;
  const row = db.prepare("SELECT * FROM portfolios WHERE id = ?").get(id);
  if (!row) return res.status(404).json({ error: "not found" });
  if (req.user.role !== "admin" && row.owner_id !== req.user.id) {
    return res.status(403).json({ error: "only owner can unshare" });
  }
  db.prepare("DELETE FROM portfolio_shares WHERE portfolio_id = ? AND user_id = ?").run(id, userId);
  res.json({ ok: true });
});

export default router;
