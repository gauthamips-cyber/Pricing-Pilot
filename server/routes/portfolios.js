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
  
  const involved = db
    .prepare("SELECT 1 FROM requests WHERE portfolio_id = ? AND (assignee_id = ? OR from_user_id = ?)")
    .get(portfolio.id, userId, userId);
  if (involved) return "view";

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
       SELECT portfolio_id AS id FROM portfolio_shares WHERE user_id = ?
       UNION
       SELECT portfolio_id AS id FROM requests WHERE portfolio_id IS NOT NULL AND (assignee_id = ? OR from_user_id = ?)`
    )
    .all(userId, userId, userId, userId)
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
  
  const rawOverrides = JSON.parse(row.overrides_json || "{}");
  const rawFilters = JSON.parse(row.filters_json || "{}");
  const rawDraft = row.draft_json ? JSON.parse(row.draft_json) : null;
  let rows = rawOverrides.rows;
  if (!rows) {
    // legacy migration
    rows = [{
      id: "legacy",
      filters: rawFilters,
      discount: rawOverrides.discount,
      addOns: rawOverrides.addOns
    }];
  }

  return {
    id: row.id,
    name: row.name,
    ownerId: row.owner_id,
    ownerName: owner ? owner.name : "(unknown)",
    rows,
    draftRows: rawDraft ? rawDraft.rows : null,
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
  const { name } = req.body || {};
  if (!name) return res.status(400).json({ error: "name required" });
  const t = Date.now();
  const initRows = [{ id: Math.random().toString(36).slice(2), filters: {}, discount: null, addOns: {} }];
  const info = db
    .prepare(
      "INSERT INTO portfolios (name, owner_id, filters_json, overrides_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
    )
    .run(name, req.user.id, "{}", JSON.stringify({ rows: initRows }), t, t);
  res.json({ id: info.lastInsertRowid });
});

router.put("/:id", (req, res) => {
  const id = +req.params.id;
  const row = db.prepare("SELECT * FROM portfolios WHERE id = ?").get(id);
  const access = canSeePortfolio(req.user.id, req.user.role, row);
  if (access !== "edit") return res.status(403).json({ error: "no edit access" });
  
  const { name, rows, draftRows } = req.body || {};
  
  if (rows) {
    if (req.user.role === "sales") {
      return res.status(403).json({ error: "Sales role cannot save revisions to portfolios. Please use sandbox mode to simulate and raise a request." });
    }
    const overrides_json = JSON.stringify({ rows });
    db.prepare(
      `UPDATE portfolios SET
        name = COALESCE(?, name),
        overrides_json = ?,
        draft_json = NULL,
        updated_at = ?
      WHERE id = ?`
    ).run(name ?? null, overrides_json, Date.now(), id);
  } else if (draftRows !== undefined) {
    const draft_json = draftRows ? JSON.stringify({ rows: draftRows }) : null;
    db.prepare(
      `UPDATE portfolios SET
        name = COALESCE(?, name),
        draft_json = ?,
        updated_at = ?
      WHERE id = ?`
    ).run(name ?? null, draft_json, Date.now(), id);
  } else if (name) {
    db.prepare(
      `UPDATE portfolios SET
        name = ?,
        updated_at = ?
      WHERE id = ?`
    ).run(name, Date.now(), id);
  }
  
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
