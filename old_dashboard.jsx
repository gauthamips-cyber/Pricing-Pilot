import React, { useState, useMemo, useEffect } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Cell } from "recharts";

// ---------- Synthetic Indian motor insurance book (24 cohorts) ----------
// All money figures in INR Crores unless noted. SLR / OR / Yield are ratios (0-1).
// Formulas (assumed for the prototype, easy to swap later):
//   OD GWP        = WP_at_full_tariff * (1 - Current Discount)         (only OD is discountable)
//   TP GWP        = TP_tariff (regulated; not discounted)
//   GWP           = OD GWP + TP GWP
//   OD LC         = OD GWP * OD SLR        (loss cost is fixed in rupees)
//   TP LC         = TP GWP * TP SLR
//   COA on OD     = OD GWP * (BSE% + COMM%)
//   Combined OR (book) = (OD LC + TP LC + COA) / GWP
// When discount changes:
//   New OD GWP    = OD_GWP_full * (1 - New Discount)
//   Loss Cost stays fixed (rupees) -> Revised OD SLR rises as premium falls
//   COA on OD scales with revised OD GWP
// ---------------------------------------------------------------

const COLS = ["loc","struct","state","zone","age","model","fuel","txn","ncb","currDisc","odGwpFull","tpGwp","odSlrAtFull","tpSlr","bsePct","commPct"];
const NUMERIC_FROM = 9; // COLS[9..] are numbers; COLS[0..8] stay strings

// TODO: swap for Databricks SQL endpoint when the pilot moves off the static export.
// For MVP, data is exported from SharePoint as CSV into public/cohorts.csv. See DATA.md.
async function loadCohorts() {
  const res = await fetch("/cohorts.csv", { cache: "no-store" });
  if (!res.ok) throw new Error(`Failed to load cohorts.csv (${res.status})`);
  const text = await res.text();
  // Vite's SPA fallback returns index.html (200) for missing public/ files ΓÇö
  // detect that so we surface a real error instead of parsing HTML as rows.
  if (text.trimStart().startsWith("<")) {
    throw new Error("cohorts.csv not found (server returned HTML). Drop the export into public/cohorts.csv.");
  }
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) throw new Error("cohorts.csv has no data rows");
  const expectedHeader = COLS.join(",");
  if (lines[0] !== expectedHeader) {
    throw new Error(`cohorts.csv header mismatch.\nExpected: ${expectedHeader}\nGot:      ${lines[0]}`);
  }
  return lines.slice(1).map((line) => {
    const parts = line.split(",");
    return parts.map((v, i) => (i >= NUMERIC_FROM ? parseFloat(v) : v));
  });
}

// Build full cohort objects with current-state derived fields
const buildCohort = (row, idx) => {
  const o = {};
  COLS.forEach((c, i) => (o[c] = row[i]));
  o.id = idx;
  // current state
  o.odGwp = o.odGwpFull * (1 - o.currDisc);     // Cr
  o.gwp = o.odGwp + o.tpGwp;                     // Cr
  o.odLc = o.odGwp * o.odSlrAtFull / (1 - o.currDisc) * (1 - o.currDisc); // simplifies; LC pinned
  // We pin loss cost in absolute Cr at "expected at current discount":
  o.odLcAbs = o.odGwp * o.odSlrAtFull;           // LC in Cr (pinned regardless of discount)
  o.tpLcAbs = o.tpGwp * o.tpSlr;                 // TP LC in Cr
  o.coaOdAbs = o.odGwp * (o.bsePct + o.commPct);
  o.coaAbs = o.coaOdAbs;                         // COA only on OD in this model
  o.odSlr = o.odSlrAtFull;
  o.combinedSlr = (o.odLcAbs + o.tpLcAbs) / o.gwp;
  o.or = (o.odLcAbs + o.tpLcAbs + o.coaAbs) / o.gwp;
  o.odYield = o.odGwp / o.odGwpFull;             // = 1 - discount
  return o;
};

// Recompute a cohort given a new discount (keeps OD LC fixed in rupees)
const recompute = (c, newDisc) => {
  const odGwp = c.odGwpFull * (1 - newDisc);
  const gwp = odGwp + c.tpGwp;
  const odLcAbs = c.odLcAbs;                     // pinned
  const tpLcAbs = c.tpLcAbs;
  const coaOdAbs = odGwp * (c.bsePct + c.commPct);
  const coaAbs = coaOdAbs;
  const odSlr = odGwp > 0 ? odLcAbs / odGwp : 0;
  const combinedSlr = (odLcAbs + tpLcAbs) / gwp;
  const or = (odLcAbs + tpLcAbs + coaAbs) / gwp;
  const odYield = 1 - newDisc;
  return { ...c, currDisc: newDisc, odGwp, gwp, coaOdAbs, coaAbs, odSlr, combinedSlr, or, odYield };
};

// Aggregate sheet-wide metrics (GWP-weighted)
const sheetMetrics = (cohorts) => {
  const totalGwp = cohorts.reduce((s, c) => s + c.gwp, 0);
  const totalOdGwp = cohorts.reduce((s, c) => s + c.odGwp, 0);
  const totalOdGwpFull = cohorts.reduce((s, c) => s + c.odGwpFull, 0);
  const totalLc = cohorts.reduce((s, c) => s + c.odLcAbs + c.tpLcAbs, 0);
  const totalCoa = cohorts.reduce((s, c) => s + c.coaAbs, 0);
  const sheetOr = (totalLc + totalCoa) / totalGwp;
  const sheetSlr = totalLc / totalGwp;
  const sheetEffDisc = 1 - totalOdGwp / totalOdGwpFull;
  return { totalGwp, totalOdGwp, sheetOr, sheetSlr, sheetEffDisc, totalLc, totalCoa };
};

// ---------- Component ----------
export default function MotorUWDashboard() {
  const [rawData, setRawData] = useState(null); // null = loading, [] = loaded empty, array = data
  const [loadError, setLoadError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoadError(null);
    setRawData(null);
    loadCohorts()
      .then((rows) => { if (!cancelled) setRawData(rows); })
      .catch((err) => { if (!cancelled) setLoadError(err.message || String(err)); });
    return () => { cancelled = true; };
  }, [reloadKey]);

  const baseCohorts = useMemo(() => (rawData || []).map(buildCohort), [rawData]);
  const [overrides, setOverrides] = useState({}); // { cohortId: newDisc }
  const [selectedId, setSelectedId] = useState(0);
  const [sheetOrCeiling, setSheetOrCeiling] = useState(0.95);
  const [cohortOrCeiling, setCohortOrCeiling] = useState(1.05);

  // filter state
  const [filters, setFilters] = useState({ struct: "All", zone: "All", age: "All", ncb: "All" });

  // Recomputed cohort list with overrides applied
  const cohorts = useMemo(
    () => baseCohorts.map((c) => (overrides[c.id] != null ? recompute(c, overrides[c.id]) : c)),
    [baseCohorts, overrides]
  );

  const sheet = useMemo(() => sheetMetrics(cohorts), [cohorts]);
  const baseSheet = useMemo(() => sheetMetrics(baseCohorts), [baseCohorts]);

  // Filtered list for the cohort picker
  const visibleCohorts = useMemo(() => {
    return cohorts.filter((c) =>
      (filters.struct === "All" || c.struct === filters.struct) &&
      (filters.zone === "All" || c.zone === filters.zone) &&
      (filters.age === "All" || c.age === filters.age) &&
      (filters.ncb === "All" || c.ncb === filters.ncb)
    );
  }, [cohorts, filters]);

  // Make sure selectedId is always valid for the current filter
  useEffect(() => {
    if (!visibleCohorts.find((c) => c.id === selectedId) && visibleCohorts.length > 0) {
      setSelectedId(visibleCohorts[0].id);
    }
  }, [visibleCohorts, selectedId]);

  if (loadError) {
    return (
      <div className="min-h-screen bg-stone-50 text-stone-900 flex items-center justify-center p-8" style={{ fontFamily: "system-ui, -apple-system, 'Segoe UI', Arial, sans-serif" }}>
        <div className="card p-6 max-w-md" style={{ border: "1px solid #AE282E", background: "#fafaf9" }}>
          <div className="mono text-[10px] tracking-[0.2em] uppercase" style={{ color: "#AE282E" }}>Failed to load cohort data</div>
          <div className="mono text-sm mt-2 text-stone-800 break-words">{loadError}</div>
          <div className="mono text-xs mt-3 text-stone-500">Expected file: <code>public/cohorts.csv</code>. See DATA.md for the SharePoint export steps.</div>
          <button
            onClick={() => setReloadKey((k) => k + 1)}
            className="mt-4 mono text-xs uppercase tracking-[0.15em] py-2 px-4 border border-stone-900 hover:bg-stone-900 hover:text-stone-50 transition"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }
  if (rawData == null || baseCohorts.length === 0) {
    return (
      <div className="min-h-screen bg-stone-50 text-stone-900 flex items-center justify-center" style={{ fontFamily: "system-ui, -apple-system, 'Segoe UI', Arial, sans-serif" }}>
        <div className="mono text-xs tracking-[0.2em] uppercase text-stone-500">Loading cohortsΓÇª</div>
      </div>
    );
  }

  const selected = cohorts.find((c) => c.id === selectedId) || cohorts[0];
  const baseSelected = baseCohorts.find((c) => c.id === selectedId) || baseCohorts[0];
  const currentDiscOverride = overrides[selectedId] != null ? overrides[selectedId] : baseSelected.currDisc;

  // ---------- Max discount solver ----------
  // Binary search for the highest discount on `selected` such that:
  //   resulting cohort OR <= cohortOrCeiling AND resulting sheet OR <= sheetOrCeiling
  const solveMaxDiscount = () => {
    let lo = 0;
    let hi = 0.95;
    let best = null;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      const trial = recompute(baseSelected, mid);
      const trialList = cohorts.map((c) => (c.id === selectedId ? trial : c));
      const trialSheet = sheetMetrics(trialList);
      const cohortOk = trial.or <= cohortOrCeiling + 1e-9;
      const sheetOk = trialSheet.sheetOr <= sheetOrCeiling + 1e-9;
      if (cohortOk && sheetOk) {
        best = mid;
        lo = mid;
      } else {
        hi = mid;
      }
    }
    return best;
  };

  const applyMaxDiscount = () => {
    const m = solveMaxDiscount();
    if (m == null) {
      alert("No feasible discount keeps both ceilings. Try raising a ceiling or removing other overrides.");
      return;
    }
    setOverrides({ ...overrides, [selectedId]: m });
  };

  const resetCohort = () => {
    const next = { ...overrides };
    delete next[selectedId];
    setOverrides(next);
  };

  const resetAll = () => setOverrides({});

  // Distinct values for filters
  const uniq = (key) => ["All", ...Array.from(new Set(baseCohorts.map((c) => c[key])))];

  // Top contributors chart data
  const chartData = cohorts
    .map((c) => ({
      name: c.loc,
      OR: +(c.or * 100).toFixed(2),
      gwp: c.gwp,
      breached: c.or > cohortOrCeiling,
      isSelected: c.id === selectedId,
    }))
    .sort((a, b) => b.gwp - a.gwp);

  const fmtPct = (x) => (x * 100).toFixed(2) + "%";
  const fmtCr = (x) => "Γé╣" + x.toFixed(2) + " Cr";

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900" style={{ fontFamily: "system-ui, -apple-system, 'Segoe UI', Arial, sans-serif" }}>
      <style>{`
        :root { --brand-red:#AE282E; --brand-red-dark:#8A1F24; --brand-orange:#F06321; --brand-blue:#004A7F; --brand-blue-dark:#003864; }
        .mono { font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace; }
        .display { font-family: system-ui, -apple-system, 'Segoe UI', Arial, sans-serif; }
        .grid-bg {
          background-image:
            linear-gradient(to right, rgba(0,74,127,0.06) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(0,74,127,0.06) 1px, transparent 1px);
          background-size: 24px 24px;
        }
        .card { border: 1px solid var(--brand-blue); background: #fafaf9; }
        .pill { border: 1px solid var(--brand-blue); padding: 2px 8px; font-size: 11px; letter-spacing: 0.05em; text-transform: uppercase; }
        input[type=range] { accent-color: var(--brand-red); }
        .brand-bar { height: 6px; background: linear-gradient(to right, var(--brand-red) 0%, var(--brand-red) 60%, var(--brand-blue) 60%, var(--brand-blue) 100%); }
        .text-brand-red { color: var(--brand-red); }
        .text-brand-blue { color: var(--brand-blue); }
        .bg-brand-red { background: var(--brand-red); }
        .bg-brand-blue { background: var(--brand-blue); }
        .border-brand-red { border-color: var(--brand-red); }
        .border-brand-blue { border-color: var(--brand-blue); }
        .text-brand-orange { color: var(--brand-orange); }
        .bg-brand-orange { background: var(--brand-orange); }
        .border-brand-orange { border-color: var(--brand-orange); }
      `}</style>
      <div className="brand-bar" />

      {/* Header */}
      <div className="border-b border-stone-900 grid-bg">
        <div className="max-w-[1400px] mx-auto px-8 py-6 flex items-end justify-between">
          <div className="flex items-center gap-4">
            <img
              src="/brand/ICICI%20Lombard%20Logo.jpg"
              alt="ICICI Lombard"
              className="h-12 w-auto"
            />
            <div>
              <div className="mono text-xs tracking-[0.2em] text-stone-500 uppercase">Underwriting ┬╖ Pricing ┬╖ Two-Wheeler Motor</div>
              <h1 className="display text-4xl font-extrabold mt-2 leading-none">Cohort Discount Studio</h1>
              <div className="mono text-xs text-stone-500 mt-1">Prototype ┬╖ loaded from cohorts.csv ┬╖ {baseCohorts.length} cohorts</div>
            </div>
          </div>
          <div className="flex gap-2 items-center">
            <button
              onClick={() => setReloadKey((k) => k + 1)}
              className="mono text-[11px] uppercase tracking-[0.15em] py-1 px-3 border border-stone-900 hover:bg-stone-900 hover:text-stone-50 transition"
              title="Re-fetch public/cohorts.csv"
            >
              Γå╗ Refresh
            </button>
            <span className="pill mono">v0.1</span>
            <span className="pill mono bg-stone-900 text-stone-50">Demo</span>
          </div>
        </div>
      </div>

      <div className="max-w-[1400px] mx-auto px-8 py-6 grid grid-cols-12 gap-6">
        {/* LEFT: Sheet panel */}
        <aside className="col-span-3 space-y-4">
          <div className="card p-4">
            <div className="mono text-[10px] tracking-[0.2em] uppercase text-stone-500">Sheet-Wide Threshold</div>
            <div className="display text-3xl font-extrabold mt-1">{fmtPct(sheetOrCeiling)}</div>
            <input
              type="range" min="0.80" max="1.10" step="0.005"
              value={sheetOrCeiling}
              onChange={(e) => setSheetOrCeiling(+e.target.value)}
              className="w-full mt-2"
            />
            <div className="flex justify-between mono text-[10px] text-stone-500 mt-1"><span>80%</span><span>110%</span></div>
          </div>

          <div className="card p-4">
            <div className="mono text-[10px] tracking-[0.2em] uppercase text-stone-500">Per-Cohort Threshold</div>
            <div className="display text-3xl font-extrabold mt-1">{fmtPct(cohortOrCeiling)}</div>
            <input
              type="range" min="0.80" max="1.30" step="0.005"
              value={cohortOrCeiling}
              onChange={(e) => setCohortOrCeiling(+e.target.value)}
              className="w-full mt-2"
            />
            <div className="flex justify-between mono text-[10px] text-stone-500 mt-1"><span>80%</span><span>130%</span></div>
          </div>

          <div className="card p-4">
            <div className="mono text-[10px] tracking-[0.2em] uppercase text-stone-500">Sheet Operational Ratio</div>
            <div className="flex items-baseline gap-2 mt-1">
              <div className={`display text-4xl font-extrabold ${sheet.sheetOr > sheetOrCeiling ? "text-red-700" : "text-emerald-700"}`}>
                {fmtPct(sheet.sheetOr)}
              </div>
              <div className="mono text-xs text-stone-500">/ {fmtPct(sheetOrCeiling)}</div>
            </div>
            <div className="mono text-xs text-stone-500 mt-1">
              ╬ö vs base {((sheet.sheetOr - baseSheet.sheetOr) * 100).toFixed(2)} pp
            </div>
            <div className="mt-3 h-2 bg-stone-200 relative">
              <div
                className={`h-2 ${sheet.sheetOr > sheetOrCeiling ? "bg-red-700" : "bg-emerald-700"}`}
                style={{ width: `${Math.min(100, (sheet.sheetOr / 1.2) * 100)}%` }}
              />
              <div
                className="absolute top-0 h-2 w-px bg-stone-900"
                style={{ left: `${(sheetOrCeiling / 1.2) * 100}%` }}
              />
            </div>
          </div>

          <div className="card p-4 space-y-2">
            <div className="mono text-[10px] tracking-[0.2em] uppercase text-stone-500">Sheet Snapshot</div>
            <Row label="Total GWP" v={fmtCr(sheet.totalGwp)} />
            <Row label="OD GWP" v={fmtCr(sheet.totalOdGwp)} />
            <Row label="Combined SLR" v={fmtPct(sheet.sheetSlr)} />
            <Row label="Effective Discount" v={fmtPct(sheet.sheetEffDisc)} />
            <Row label="Total LC" v={fmtCr(sheet.totalLc)} />
            <Row label="Total COA" v={fmtCr(sheet.totalCoa)} />
          </div>

          <button onClick={resetAll} className="w-full mono text-xs uppercase tracking-[0.15em] py-2 border border-stone-900 hover:bg-stone-900 hover:text-stone-50 transition">
            Reset All Overrides ({Object.keys(overrides).length})
          </button>
        </aside>

        {/* CENTER: Cohort detail */}
        <main className="col-span-6 space-y-4">
          {/* Filters */}
          <div className="card p-4">
            <div className="mono text-[10px] tracking-[0.2em] uppercase text-stone-500 mb-2">Cohort Filter</div>
            <div className="grid grid-cols-4 gap-2">
              {[
                ["struct", "Structure"],
                ["zone", "Zone"],
                ["age", "Age"],
                ["ncb", "NCB"],
              ].map(([k, lbl]) => (
                <div key={k}>
                  <div className="mono text-[10px] uppercase text-stone-500 mb-1">{lbl}</div>
                  <select
                    value={filters[k]}
                    onChange={(e) => setFilters({ ...filters, [k]: e.target.value })}
                    className="w-full border border-stone-900 bg-stone-50 px-2 py-1.5 mono text-xs"
                  >
                    {uniq(k).map((v) => <option key={v}>{v}</option>)}
                  </select>
                </div>
              ))}
            </div>
            <div className="mt-3">
              <div className="mono text-[10px] uppercase text-stone-500 mb-1">Cohort ({visibleCohorts.length} match)</div>
              <select
                value={selectedId}
                onChange={(e) => setSelectedId(+e.target.value)}
                className="w-full border border-stone-900 bg-stone-50 px-2 py-2 mono text-xs"
              >
                {visibleCohorts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.loc} ┬╖ {c.struct} ┬╖ {c.zone} ┬╖ Age {c.age} ┬╖ {c.model} ┬╖ NCB {c.ncb}
                    {overrides[c.id] != null ? "  ΓùÅ" : ""}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Selected cohort */}
          <div className="card p-6">
            <div className="flex items-start justify-between">
              <div>
                <div className="mono text-[10px] tracking-[0.2em] uppercase text-stone-500">Selected Cohort</div>
                <div className="display text-3xl font-extrabold mt-1">{selected.loc}</div>
                <div className="mono text-xs text-stone-600 mt-1">
                  {selected.struct} ┬╖ {selected.state} ┬╖ {selected.zone} Zone ┬╖ Age {selected.age} ┬╖ {selected.model} ┬╖ {selected.fuel} ┬╖ {selected.txn} ┬╖ NCB {selected.ncb}
                </div>
              </div>
              <div className="text-right">
                <div className="mono text-[10px] uppercase text-stone-500">Cohort OR</div>
                <div className={`display text-4xl font-extrabold ${selected.or > cohortOrCeiling ? "text-red-700" : "text-emerald-700"}`}>
                  {fmtPct(selected.or)}
                </div>
                <div className="mono text-[10px] text-stone-500">ceiling {fmtPct(cohortOrCeiling)}</div>
              </div>
            </div>

            {/* Discount slider */}
            <div className="mt-6 p-4 bg-stone-900 text-stone-50">
              <div className="flex items-baseline justify-between">
                <div className="mono text-[10px] tracking-[0.2em] uppercase text-stone-400">Discount Lever</div>
                <div className="mono text-xs text-stone-400">
                  Base {fmtPct(baseSelected.currDisc)} ΓåÆ Now <span className="text-stone-50 font-semibold">{fmtPct(currentDiscOverride)}</span>
                </div>
              </div>
              <input
                type="range" min="0" max="0.85" step="0.005"
                value={currentDiscOverride}
                onChange={(e) => setOverrides({ ...overrides, [selectedId]: +e.target.value })}
                className="w-full mt-3"
              />
              <div className="flex justify-between mono text-[10px] text-stone-400 mt-1"><span>0%</span><span>85%</span></div>

              <div className="grid grid-cols-3 gap-2 mt-4">
                <button onClick={applyMaxDiscount} className="mono text-xs uppercase tracking-[0.1em] py-2 bg-red-700 hover:bg-red-600 transition">
                  ΓÜí Solve Max Discount
                </button>
                <button onClick={resetCohort} className="mono text-xs uppercase tracking-[0.1em] py-2 border border-stone-50 hover:bg-stone-50 hover:text-stone-900 transition">
                  Reset Cohort
                </button>
                <button
                  onClick={() => setOverrides({ ...overrides, [selectedId]: baseSelected.currDisc })}
                  className="mono text-xs uppercase tracking-[0.1em] py-2 border border-stone-50 hover:bg-stone-50 hover:text-stone-900 transition"
                >
                  Snap to Base
                </button>
              </div>
            </div>

            {/* Side-by-side metrics */}
            <div className="grid grid-cols-2 gap-6 mt-6">
              <Panel title="Current (Base)">
                <Row label="Discount" v={fmtPct(baseSelected.currDisc)} />
                <Row label="OD GWP" v={fmtCr(baseSelected.odGwp)} />
                <Row label="TP GWP" v={fmtCr(baseSelected.tpGwp)} />
                <Row label="GWP Total" v={fmtCr(baseSelected.gwp)} bold />
                <Row label="OD SLR" v={fmtPct(baseSelected.odSlr)} />
                <Row label="Combined SLR" v={fmtPct(baseSelected.combinedSlr)} />
                <Row label="COA on OD" v={fmtCr(baseSelected.coaOdAbs)} />
                <Row label="Operational Ratio" v={fmtPct(baseSelected.or)} bold />
                <Row label="OD Yield" v={fmtPct(baseSelected.odYield)} />
              </Panel>
              <Panel title="Revised" highlight>
                <Row label="Discount" v={fmtPct(selected.currDisc)} delta={selected.currDisc - baseSelected.currDisc} pp />
                <Row label="OD GWP" v={fmtCr(selected.odGwp)} delta={selected.odGwp - baseSelected.odGwp} cr />
                <Row label="TP GWP" v={fmtCr(selected.tpGwp)} />
                <Row label="GWP Total" v={fmtCr(selected.gwp)} bold delta={selected.gwp - baseSelected.gwp} cr />
                <Row label="OD SLR" v={fmtPct(selected.odSlr)} delta={selected.odSlr - baseSelected.odSlr} pp />
                <Row label="Combined SLR" v={fmtPct(selected.combinedSlr)} delta={selected.combinedSlr - baseSelected.combinedSlr} pp />
                <Row label="COA on OD" v={fmtCr(selected.coaOdAbs)} delta={selected.coaOdAbs - baseSelected.coaOdAbs} cr />
                <Row label="Operational Ratio" v={fmtPct(selected.or)} bold delta={selected.or - baseSelected.or} pp warn={selected.or > cohortOrCeiling} />
                <Row label="OD Yield" v={fmtPct(selected.odYield)} delta={selected.odYield - baseSelected.odYield} pp />
              </Panel>
            </div>
          </div>
        </main>

        {/* RIGHT: Cohort OR landscape */}
        <aside className="col-span-3 space-y-4">
          <div className="card p-4">
            <div className="mono text-[10px] tracking-[0.2em] uppercase text-stone-500 mb-2">Cohort OR Landscape</div>
            <div className="mono text-[10px] text-stone-500 mb-2">red bar = above per-cohort ceiling ┬╖ Γùë = selected</div>
            <div style={{ height: 360 }}>
              <ResponsiveContainer>
                <BarChart data={chartData} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="2 2" stroke="#e7e5e4" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 10, fontFamily: "IBM Plex Mono" }} domain={[0, "dataMax + 10"]} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 10, fontFamily: "IBM Plex Mono" }} width={80} />
                  <Tooltip
                    contentStyle={{ background: "#004A7F", border: "none", color: "#fafaf9", fontFamily: "ui-monospace, Menlo, monospace", fontSize: 11 }}
                    formatter={(v) => v + "%"}
                  />
                  <ReferenceLine x={cohortOrCeiling * 100} stroke="#004A7F" strokeDasharray="4 2" />
                  <Bar dataKey="OR">
                    {chartData.map((d, i) => (
                      <Cell
                        key={i}
                        fill={d.isSelected ? "#AE282E" : d.breached ? "#F06321" : "#004A7F"}
                        stroke={d.isSelected ? "#000" : "none"}
                        strokeWidth={d.isSelected ? 2 : 0}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card p-4">
            <div className="mono text-[10px] tracking-[0.2em] uppercase text-stone-500 mb-2">Active Overrides</div>
            {Object.keys(overrides).length === 0 ? (
              <div className="mono text-xs text-stone-500 italic">No overrides yet. Adjust the discount slider to begin.</div>
            ) : (
              <div className="space-y-1">
                {Object.entries(overrides).map(([id, d]) => {
                  const c = baseCohorts.find((x) => x.id === +id);
                  return (
                    <div key={id} className="flex justify-between mono text-xs">
                      <span className="truncate">{c.loc} ┬╖ {c.age}</span>
                      <span>{fmtPct(c.currDisc)} ΓåÆ <strong>{fmtPct(d)}</strong></span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="card p-4 bg-stone-900 text-stone-50">
            <div className="mono text-[10px] tracking-[0.2em] uppercase text-stone-400 mb-2">How the Solver Works</div>
            <div className="text-xs leading-relaxed text-stone-300">
              Binary search across discount Γêê [0, 95%]. Returns the highest value where <strong className="text-stone-50">cohort OR Γëñ ceiling</strong> AND <strong className="text-stone-50">sheet OR Γëñ ceiling</strong> simultaneously. All other cohorts (and their overrides) are held constant during the search.
            </div>
          </div>
        </aside>
      </div>

      <div className="max-w-[1400px] mx-auto px-8 py-6 mono text-[10px] text-stone-500 border-t border-stone-300">
        Synthetic data for demonstration only. Loss costs pinned in absolute Γé╣; discount changes flex OD premium ΓåÆ SLR ΓåÆ OR. Replace formulas in <code>recompute()</code> and <code>buildCohort()</code> with real pricing engine logic before production.
      </div>
    </div>
  );
}

// ---------- small helpers ----------
function Row({ label, v, bold, delta, pp, cr, warn }) {
  const deltaText = delta == null ? null : pp
    ? (delta * 100 >= 0 ? "+" : "") + (delta * 100).toFixed(2) + " pp"
    : cr
    ? (delta >= 0 ? "+" : "") + "Γé╣" + delta.toFixed(2) + " Cr"
    : (delta >= 0 ? "+" : "") + delta.toFixed(2);
  const deltaColor = delta == null ? "" : delta > 0 ? "text-red-700" : delta < 0 ? "text-emerald-700" : "text-stone-400";
  return (
    <div className="flex justify-between items-baseline">
      <span className="mono text-[11px] uppercase tracking-wide text-stone-500">{label}</span>
      <span className="flex items-baseline gap-2">
        <span className={`mono text-sm ${bold ? "font-bold" : ""} ${warn ? "text-red-700" : ""}`}>{v}</span>
        {deltaText && <span className={`mono text-[10px] ${deltaColor}`}>{deltaText}</span>}
      </span>
    </div>
  );
}

function Panel({ title, children, highlight }) {
  return (
    <div className={`p-4 ${highlight ? "border-2 border-red-700 bg-red-50/40" : "border border-stone-300"}`}>
      <div className={`mono text-[10px] tracking-[0.2em] uppercase mb-3 ${highlight ? "text-red-700" : "text-stone-500"}`}>{title}</div>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}
