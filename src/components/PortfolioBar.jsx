import React from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";

export default function PortfolioBar({ current, revised, title = "Current vs Revised", keys = ["coa", "slr", "or"] }) {
  const labelMap = { coa: "COA", slr: "SLR", or: "OR" };
  const data = keys.map((k) => ({
    metric: labelMap[k] || k,
    Current: +(current?.[k] || 0).toFixed(2),
    Revised: +(revised?.[k] || 0).toFixed(2),
  }));
  return (
    <div className="card-flat p-4">
      <div className="mono text-[10px] tracking-[0.2em] uppercase text-stone-500 mb-2">{title}</div>
      <div style={{ height: 260 }}>
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 10, right: 16, left: 8, bottom: 0 }}>
            <CartesianGrid strokeDasharray="2 2" stroke="#e7e5e4" />
            <XAxis dataKey="metric" tick={{ fontSize: 11, fontFamily: "ui-monospace, Menlo, monospace" }} />
            <YAxis tick={{ fontSize: 10, fontFamily: "ui-monospace, Menlo, monospace" }} unit="%" />
            <Tooltip
              contentStyle={{ background: "#005B75", border: "none", color: "#fafaf9", fontFamily: "ui-monospace, Menlo, monospace", fontSize: 11 }}
              formatter={(v) => v + "%"}
            />
            <Legend wrapperStyle={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 10 }} />
            <Bar dataKey="Current" fill="#005B75" />
            <Bar dataKey="Revised" fill="#B11116" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
