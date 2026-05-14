import React, { useEffect, useMemo, useState } from "react";
import { api } from "../api.js";
import { loadCohorts } from "../data/cohorts.js";
import { aggregate, filterCohorts, fmtCr, fmtPct } from "../data/pricing.js";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";

const METRIC_ROWS = [
  { key: "rows", label: "Rows", fmt: (v) => (v == null ? "—" : v.toLocaleString()) },
  { key: "wp", label: "WP", fmt: (v) => (v == null ? "—" : Math.round(v).toLocaleString("en-IN")) },
  { key: "gwpCrs", label: "GWP", fmt: fmtCr },
  { key: "odGwpCrs", label: "OD GWP", fmt: fmtCr },
  { key: "tpGwpCrs", label: "TP GWP", fmt: fmtCr },
  { key: "discount", label: "Discount", fmt: fmtPct },
  { key: "odSlr", label: "OD SLR", fmt: fmtPct },
  { key: "tpSlr", label: "TP SLR", fmt: fmtPct },
  { key: "slr", label: "SLR", fmt: fmtPct },
  { key: "coa", label: "COA", fmt: fmtPct },
  { key: "or", label: "OR", fmt: fmtPct },
];

export default function ComparePage() {
  const [portfolios, setPortfolios] = useState([]);
  const [cohorts, setCohorts] = useState(null);
  const [selected, setSelected] = useState([]);
  const [includeBook, setIncludeBook] = useState(true);
  const [combineMode, setCombineMode] = useState(false);

  useEffect(() => {
    api("/portfolios").then(setPortfolios).catch(console.error);
    loadCohorts().then(setCohorts).catch(console.error);
  }, []);

  const toggle = (id) => {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  };

  const targets = useMemo(() => {
    if (!cohorts) return [];
    const bookGwp = aggregate(cohorts).gwpCrs;
    const picked = portfolios.filter((p) => selected.includes(p.id));

    const list = [];

    if (combineMode && picked.length >= 2) {
      // Union of the picked filter rows
      const seen = new Set();
      const unionRows = [];
      for (const p of picked) {
        for (const r of filterCohorts(cohorts, p.filters)) {
          if (!seen.has(r.id)) {
            seen.add(r.id);
            unionRows.push(r);
          }
        }
      }
      list.push({ id: "combined", label: `Combined (${picked.map((p) => p.name).join(" + ")})`, agg: aggregate(unionRows, bookGwp) });
    } else {
      for (const p of picked) {
        list.push({ id: `p_${p.id}`, label: p.name, agg: aggregate(filterCohorts(cohorts, p.filters), bookGwp) });
      }
    }

    if (includeBook) {
      list.push({ id: "book", label: "Entire ICICI Lombard book", agg: aggregate(cohorts, bookGwp) });
    }

    return list;
  }, [portfolios, selected, cohorts, includeBook, combineMode]);

  const chartData = useMemo(() => {
    const rows = [
      { metric: "OR", ...Object.fromEntries(targets.map((t) => [t.id, +(t.agg.or || 0).toFixed(2)])) },
      { metric: "SLR", ...Object.fromEntries(targets.map((t) => [t.id, +(t.agg.slr || 0).toFixed(2)])) },
      { metric: "COA", ...Object.fromEntries(targets.map((t) => [t.id, +(t.agg.coa || 0).toFixed(2)])) },
    ];
    return rows;
  }, [targets]);

  const colors = ["#B11116", "#005B75", "#F37021", "#1c1917", "#16a34a", "#9333ea"];

  return (
    <div className="space-y-6">
      <div>
        <div className="mono text-[10px] tracking-[0.2em] uppercase text-stone-500">Compare</div>
        <h1 className="display text-3xl font-extrabold leading-none mt-2">Portfolio Comparison</h1>
      </div>

      <div className="card p-4">
        <div className="mono text-[10px] uppercase tracking-[0.2em] text-stone-500 mb-2">Select portfolios</div>
        {portfolios.length === 0 ? (
          <div className="mono text-xs text-stone-500 italic">No portfolios to compare yet.</div>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {portfolios.map((p) => (
              <label key={p.id} className="flex items-center gap-2 mono text-xs border border-stone-300 px-2 py-1.5 hover:border-stone-900 cursor-pointer">
                <input type="checkbox" checked={selected.includes(p.id)} onChange={() => toggle(p.id)} />
                <span className="truncate">{p.name}</span>
              </label>
            ))}
          </div>
        )}
        <div className="flex gap-4 mt-3 mono text-xs">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={includeBook} onChange={(e) => setIncludeBook(e.target.checked)} />
            Include entire ICICI Lombard book
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={combineMode} onChange={(e) => setCombineMode(e.target.checked)} />
            Combine selected (union)
          </label>
        </div>
      </div>

      {targets.length === 0 ? (
        <div className="card p-6 mono text-xs text-stone-500 italic">Pick at least one portfolio or the entire book.</div>
      ) : (
        <>
          <div className="card-flat overflow-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-stone-300 bg-stone-100">
                  <th className="mono text-[10px] uppercase tracking-[0.15em] text-stone-500 text-left p-3">Metric</th>
                  {targets.map((t) => (
                    <th key={t.label} className="mono text-[10px] uppercase tracking-[0.15em] text-stone-500 text-right p-3">
                      {t.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {METRIC_ROWS.map((m) => (
                  <tr key={m.key} className="border-b border-stone-200">
                    <td className="p-3 mono text-xs uppercase tracking-wide text-stone-500">{m.label}</td>
                    {targets.map((t) => (
                      <td key={t.label} className="p-3 mono text-xs text-right">{m.fmt(t.agg[m.key])}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card-flat p-4">
            <div className="mono text-[10px] uppercase tracking-[0.2em] text-stone-500 mb-2">Operational Ratio Components</div>
            <div style={{ height: 300 }}>
              <ResponsiveContainer>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="2 2" stroke="#e7e5e4" />
                  <XAxis dataKey="metric" tick={{ fontSize: 11, fontFamily: "ui-monospace, Menlo, monospace" }} />
                  <YAxis tick={{ fontSize: 10, fontFamily: "ui-monospace, Menlo, monospace" }} unit="%" />
                  <Tooltip
                    contentStyle={{ background: "#005B75", border: "none", color: "#fafaf9", fontFamily: "ui-monospace, Menlo, monospace", fontSize: 11 }}
                    formatter={(v) => v + "%"}
                  />
                  <Legend wrapperStyle={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 10 }} />
                  {targets.map((t, i) => (
                    <Bar 
                      key={t.id} 
                      dataKey={t.id} 
                      name={t.label}
                      fill={colors[i % colors.length]} 
                      label={{ position: "top", fill: "#57534e", fontSize: 10, fontFamily: "ui-monospace, Menlo, monospace", formatter: (v) => v + "%" }}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
