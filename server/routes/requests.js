import { Router } from "express";
import { db } from "../db.js";
import { authRequired } from "../auth.js";

const router = Router();
router.use(authRequired);

function directReports(userId) {
  return db.prepare("SELECT id FROM users WHERE manager_id = ?").all(userId).map((r) => r.id);
}

function hydrate(r) {
  const fromUser = db.prepare("SELECT id, name, username, role FROM users WHERE id = ?").get(r.from_user_id);
  const assignee = db.prepare("SELECT id, name, username, role FROM users WHERE id = ?").get(r.assignee_id);
  const portfolio = r.portfolio_id
    ? db.prepare("SELECT id, name FROM portfolios WHERE id = ?").get(r.portfolio_id)
    : null;
  const comments = db
    .prepare(
      `SELECT rc.id, rc.body, rc.created_at AS createdAt, u.id AS userId, u.name AS userName
       FROM request_comments rc JOIN users u ON u.id = rc.user_id
       WHERE rc.request_id = ? ORDER BY rc.created_at`
    )
    .all(r.id);
  const rawOverrides = r.proposed_overrides_json ? JSON.parse(r.proposed_overrides_json) : null;
  const rawFilters = JSON.parse(r.filters_json || "{}");
  let rows = rawOverrides?.rows;
  if (!rows && rawOverrides && rawOverrides.discount !== undefined) {
    rows = [{ id: "legacy", filters: rawFilters, discount: rawOverrides.discount, addOns: rawOverrides.addOns }];
  }

  return {
    id: r.id,
    fromUser,
    assignee,
    portfolio,
    filters: rawFilters,
    rows: rows || null,
    expectedDiscount: r.expected_discount,
    reason: r.reason,
    status: r.status,
    type: r.type,
    proposedOverrides: rawOverrides,
    createdAt: r.created_at,
    comments,
  };
}

function visibleRequests(userId, role) {
  if (role === "admin") {
    return db.prepare("SELECT * FROM requests ORDER BY created_at DESC").all();
  }
  const reports = directReports(userId);
  const ids = [userId, ...reports];
  const placeholders = ids.map(() => "?").join(",");
  return db
    .prepare(
      `SELECT * FROM requests
       WHERE from_user_id IN (${placeholders})
          OR assignee_id IN (${placeholders})
       ORDER BY created_at DESC`
    )
    .all(...ids, ...ids);
}

router.get("/", (req, res) => {
  const rows = visibleRequests(req.user.id, req.user.role);
  res.json(rows.map(hydrate));
});

router.get("/:id", (req, res) => {
  const r = db.prepare("SELECT * FROM requests WHERE id = ?").get(+req.params.id);
  if (!r) return res.status(404).json({ error: "not found" });
  const reports = directReports(req.user.id);
  const allowed =
    req.user.role === "admin" ||
    r.from_user_id === req.user.id ||
    r.assignee_id === req.user.id ||
    reports.includes(r.assignee_id) ||
    reports.includes(r.from_user_id);
  if (!allowed) return res.status(403).json({ error: "forbidden" });
  res.json(hydrate(r));
});

router.post("/", (req, res) => {
  const { assigneeId, portfolioId, rows, filters, expectedDiscount, reason, type, proposedOverrides } = req.body || {};
  if (!assigneeId || !reason || (!rows && !filters)) return res.status(400).json({ error: "assigneeId, filters/rows, reason required" });
  const t = type || 'price-change';
  
  const overridesToSave = rows ? { rows } : proposedOverrides;
  
  const info = db
    .prepare(
      "INSERT INTO requests (from_user_id, assignee_id, portfolio_id, filters_json, expected_discount, reason, status, type, proposed_overrides_json, created_at) VALUES (?, ?, ?, ?, ?, ?, 'open', ?, ?, ?)"
    )
    .run(req.user.id, assigneeId, portfolioId || null, JSON.stringify(filters || {}), expectedDiscount ?? null, reason, t, overridesToSave ? JSON.stringify(overridesToSave) : null, Date.now());
  res.json({ id: info.lastInsertRowid });
});

router.put("/:id", (req, res) => {
  const id = +req.params.id;
  const r = db.prepare("SELECT * FROM requests WHERE id = ?").get(id);
  if (!r) return res.status(404).json({ error: "not found" });
  const reports = directReports(req.user.id);
  const allowed =
    req.user.role === "admin" ||
    r.assignee_id === req.user.id ||
    reports.includes(r.assignee_id);
  if (!allowed) return res.status(403).json({ error: "forbidden" });
  const { status, assigneeId } = req.body || {};
  if (status && !["open", "in-progress", "resolved"].includes(status)) return res.status(400).json({ error: "bad status" });
  db.prepare(
    "UPDATE requests SET status = COALESCE(?, status), assignee_id = COALESCE(?, assignee_id) WHERE id = ?"
  ).run(status ?? null, assigneeId ?? null, id);
  res.json({ ok: true });
});

router.post("/:id/comments", (req, res) => {
  const id = +req.params.id;
  const r = db.prepare("SELECT * FROM requests WHERE id = ?").get(id);
  if (!r) return res.status(404).json({ error: "not found" });
  const { body } = req.body || {};
  if (!body) return res.status(400).json({ error: "body required" });
  db.prepare(
    "INSERT INTO request_comments (request_id, user_id, body, created_at) VALUES (?, ?, ?, ?)"
  ).run(id, req.user.id, body, Date.now());
  res.json({ ok: true });
});

router.post("/:id/approve", (req, res) => {
  const id = +req.params.id;
  const r = db.prepare("SELECT * FROM requests WHERE id = ?").get(id);
  if (!r) return res.status(404).json({ error: "not found" });
  const allowed = req.user.role === "admin" || r.assignee_id === req.user.id;
  if (!allowed) return res.status(403).json({ error: "forbidden" });
  
  if (r.type === "portfolio-approval" && r.portfolio_id && r.proposed_overrides_json) {
    db.prepare("UPDATE portfolios SET overrides_json = ?, draft_json = NULL, updated_at = ? WHERE id = ?")
      .run(r.proposed_overrides_json, Date.now(), r.portfolio_id);
  }
  
  db.prepare("UPDATE requests SET status = 'resolved' WHERE id = ?").run(id);
  res.json({ ok: true });
});

export default router;
