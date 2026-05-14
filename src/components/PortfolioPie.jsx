import React from "react";
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from "recharts";

const COLORS = ["#B11116", "#F37021", "#005B75"];

export default function PortfolioPie({ agg, title = "Premium Mix" }) {
  const data = [
    { name: "Only OD", value: +(agg?.onlyOdPct || 0).toFixed(2) },
    { name: "Add-On", value: +(agg?.addOnPct || 0).toFixed(2) },
    { name: "TP Part", value: +(agg?.tpPartPct || 0).toFixed(2) },
  ];
  return (
    <div className="card-flat p-4">
      <div className="mono text-[10px] tracking-[0.2em] uppercase text-stone-500 mb-2">{title}</div>
      <div style={{ height: 260 }}>
        <ResponsiveContainer>
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={50} outerRadius={90} paddingAngle={2}>
              {data.map((_, i) => (
                <Cell key={i} fill={COLORS[i % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{ background: "#005B75", border: "none", color: "#fafaf9", fontFamily: "ui-monospace, Menlo, monospace", fontSize: 11 }}
              formatter={(v) => v + "%"}
            />
            <Legend wrapperStyle={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 10 }} />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
