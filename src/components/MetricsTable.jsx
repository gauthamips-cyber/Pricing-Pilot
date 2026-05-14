import React from "react";
import { fmtPct, fmtCr, fmtNum } from "../data/pricing.js";

const METRIC_ROWS = [
  { key: "wp", label: "WP", fmt: fmtNum },
  { key: "wpMix", label: "WP Mix", fmt: fmtPct },
  { key: "gwpCrs", label: "GWP (Crs)", fmt: fmtCr },
  { key: "gwpMix", label: "GWP Mix", fmt: fmtPct },
  { key: "odGwpCrs", label: "OD GWP (Crs)", fmt: fmtCr },
  { key: "tpGwpCrs", label: "TP GWP (Crs)", fmt: fmtCr },
  { key: "discount", label: "Discount", fmt: fmtPct },
  { key: "odSlr", label: "OD SLR", fmt: fmtPct },
  { key: "tpSlr", label: "TP SLR", fmt: fmtPct },
  { key: "slr", label: "SLR", fmt: fmtPct },
  { key: "coa", label: "COA", fmt: fmtPct },
  { key: "or", label: "OR", fmt: fmtPct, bold: true },
  { key: "odYield", label: "OD Yield", fmt: (v) => (v == null ? "—" : v.toFixed(2)) },
];

export default function MetricsTable({ title, agg, compare, highlight }) {
  return (
    <div className={`p-4 ${highlight ? "border-2 border-red-700 bg-red-50/40" : "card-flat"}`}>
      <div className={`mono text-[10px] tracking-[0.2em] uppercase mb-3 ${highlight ? "text-red-700" : "text-stone-500"}`}>{title}</div>
      <div className="space-y-1.5">
        {METRIC_ROWS.map((m) => {
          const v = agg ? agg[m.key] : null;
          const cv = compare ? compare[m.key] : null;
          const delta = cv != null && v != null ? v - cv : null;
          const deltaText =
            delta == null
              ? null
              : ["wp", "gwpCrs", "odGwpCrs", "tpGwpCrs"].includes(m.key)
              ? (delta >= 0 ? "+" : "") + delta.toFixed(2)
              : (delta >= 0 ? "+" : "") + delta.toFixed(2) + " pp";
          const deltaColor = delta == null ? "" : delta > 0.0001 ? "text-red-700" : delta < -0.0001 ? "text-emerald-700" : "text-stone-400";
          return (
            <div key={m.key} className="flex justify-between items-baseline">
              <span className="mono text-[11px] uppercase tracking-wide text-stone-500">{m.label}</span>
              <span className="flex items-baseline gap-2">
                <span className={`mono text-sm ${m.bold ? "font-bold" : ""}`}>{m.fmt(v)}</span>
                {deltaText && <span className={`mono text-[10px] ${deltaColor}`}>{deltaText}</span>}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
