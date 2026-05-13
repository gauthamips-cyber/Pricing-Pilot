// Rule-based NLP chatbot. Receives { message, cohorts, portfolios } and returns an answer.
// Cohorts and portfolios are sent from the client so we don't duplicate the data layer.
import { Router } from "express";
import { authRequired } from "../auth.js";

const router = Router();
router.use(authRequired);

const METRIC_ALIASES = {
  or: "or",
  "operating ratio": "or",
  "operational ratio": "or",
  slr: "slr",
  "loss ratio": "slr",
  coa: "coa",
  "cost of acquisition": "coa",
  gwp: "gwpCrs",
  premium: "gwpCrs",
  "od gwp": "odGwpCrs",
  "tp gwp": "tpGwpCrs",
  discount: "discount",
  "od yield": "odYield",
  yield: "odYield",
};

function detectMetric(msg) {
  const m = msg.toLowerCase();
  let best = null;
  for (const [k, v] of Object.entries(METRIC_ALIASES)) {
    if (m.includes(k)) {
      if (!best || k.length > best.key.length) best = { key: k, value: v };
    }
  }
  return best ? best.value : null;
}

function detectPortfolio(msg, portfolios) {
  const m = msg.toLowerCase();
  for (const p of portfolios || []) {
    if (p.name && m.includes(String(p.name).toLowerCase())) return p;
  }
  return null;
}

function isBookQuery(msg) {
  const m = msg.toLowerCase();
  return /(book|entire|lombard|overall|portfolio[- ]?wide|whole)/.test(m);
}

function aggregate(rows) {
  const totalGwp = rows.reduce((s, r) => s + (r.gwpCrs || 0), 0);
  const sum = (k) => rows.reduce((s, r) => s + (r[k] || 0), 0);
  const wavg = (k) => rows.reduce((s, r) => s + (r[k] || 0) * (r.gwpCrs || 0), 0) / (totalGwp || 1);
  return {
    rows: rows.length,
    gwpCrs: totalGwp,
    odGwpCrs: sum("odGwpCrs"),
    tpGwpCrs: sum("tpGwpCrs"),
    wp: sum("wp"),
    or: wavg("or"),
    slr: wavg("slr"),
    odSlr: wavg("odSlr"),
    tpSlr: wavg("tpSlr"),
    coa: wavg("coa"),
    discount: wavg("discount"),
    odYield: wavg("odYield"),
  };
}

function matchesFilter(c, f) {
  for (const k of Object.keys(f)) {
    if (!f[k] || f[k].length === 0) continue;
    const val = k === "age" ? String(c.age) : k === "ncb" ? String(c.ncb) : c[k];
    if (!f[k].includes(val)) return false;
  }
  return true;
}

function fmt(metric, v) {
  if (v == null || Number.isNaN(v)) return "n/a";
  if (["or", "slr", "odSlr", "tpSlr", "coa", "discount"].includes(metric)) {
    return v.toFixed(2) + "%";
  }
  if (metric === "odYield") return v.toFixed(2);
  return "₹" + v.toFixed(2) + " Cr";
}

const METRIC_LABELS = {
  or: "OR",
  slr: "SLR",
  odSlr: "OD SLR",
  tpSlr: "TP SLR",
  coa: "COA",
  gwpCrs: "GWP",
  odGwpCrs: "OD GWP",
  tpGwpCrs: "TP GWP",
  discount: "Discount",
  odYield: "OD Yield",
};

router.post("/", (req, res) => {
  const { message, cohorts, portfolios } = req.body || {};
  if (!message) return res.status(400).json({ answer: "Ask me something like 'what is the OR of Maharashtra Petrol' or 'compare slr of book and Pune'." });

  const msg = message.toLowerCase().trim();
  const metric = detectMetric(msg) || "or";
  const isCompare = /\bcompare\b|\bvs\b|\bvs\.\b/.test(msg);

  if (isCompare) {
    // Find up to two named portfolios; "book" stands for full book
    const namedHits = (portfolios || []).filter((p) => p.name && msg.includes(String(p.name).toLowerCase()));
    const hasBook = isBookQuery(msg);
    const targets = [];
    for (const p of namedHits.slice(0, 2)) {
      const rows = (cohorts || []).filter((c) => matchesFilter(c, p.filters || {}));
      targets.push({ label: p.name, agg: aggregate(rows) });
    }
    if (hasBook) targets.push({ label: "Entire book", agg: aggregate(cohorts || []) });
    if (targets.length < 2) {
      return res.json({ answer: "Couldn't find two named portfolios to compare. Try: \"compare OR of <portfolio A> and <portfolio B>\"." });
    }
    const lbl = METRIC_LABELS[metric] || metric;
    const lines = targets.map((t) => `${t.label}: ${fmt(metric, t.agg[metric])}`);
    return res.json({ answer: `${lbl} comparison — ${lines.join("  |  ")}` });
  }

  // Single-target query
  const port = detectPortfolio(msg, portfolios || []);
  let rows;
  let label;
  if (port) {
    rows = (cohorts || []).filter((c) => matchesFilter(c, port.filters || {}));
    label = port.name;
  } else if (isBookQuery(msg)) {
    rows = cohorts || [];
    label = "Entire ICICI Lombard book";
  } else {
    // Try ad-hoc keyword filter on dimensions
    const keywords = msg.split(/[^a-z0-9]+/i).filter(Boolean);
    rows = (cohorts || []).filter((c) =>
      keywords.some((k) =>
        [c.vertical, c.structure, c.location, c.oem, c.model, c.fuel, c.type]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase() === k.toLowerCase())
      )
    );
    if (rows.length === 0) {
      return res.json({
        answer:
          "I couldn't pin down a portfolio or filter. Try: \"OR of <portfolio name>\", \"GWP of book\", or \"SLR of Mumbai Petrol Renewal\".",
      });
    }
    label = "Filtered slice";
  }

  if (rows.length === 0) return res.json({ answer: `${label}: no matching cohorts.` });
  const agg = aggregate(rows);
  const lbl = METRIC_LABELS[metric] || metric;
  res.json({
    answer: `${label} (${rows.length} cohorts) — ${lbl}: ${fmt(metric, agg[metric])}, GWP: ${fmt("gwpCrs", agg.gwpCrs)}.`,
  });
});

export default router;
