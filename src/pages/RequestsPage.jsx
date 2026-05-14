import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { useAuth } from "../auth/AuthContext.jsx";

const STATUS_COLOR = {
  open: "#B11116",
  "in-progress": "#F37021",
  resolved: "#16a34a",
};

export default function RequestsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");

  useEffect(() => { api("/requests").then(setItems).catch(console.error); }, []);

  const shown = items.filter((r) => statusFilter === "all" || r.status === statusFilter);

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between">
        <div>
          <div className="mono text-[10px] tracking-[0.2em] uppercase text-stone-500">Requests</div>
          <h1 className="display text-3xl font-extrabold leading-none mt-2">Price-change Requests</h1>
        </div>
        <div className="flex gap-2 items-center">
          <select className="border border-stone-900 px-2 py-1.5 mono text-xs" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">all statuses</option>
            <option value="open">open</option>
            <option value="in-progress">in-progress</option>
            <option value="resolved">resolved</option>
          </select>
          {user?.role === "sales" && (
            <Link to="/requests/new" className="mono text-xs uppercase tracking-[0.15em] py-2 px-3 bg-red-700 text-stone-50 hover:bg-red-600">
              + Raise request
            </Link>
          )}
        </div>
      </div>

      {shown.length === 0 ? (
        <div className="card p-6 mono text-xs text-stone-500 italic">No requests.</div>
      ) : (
        <div className="card-flat overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-stone-300 bg-stone-100">
                {["#", "Status", "From", "Assignee", "Portfolio", "Expected Disc.", "Reason", "Raised"].map((h) => (
                  <th key={h} className="mono text-[10px] uppercase tracking-[0.15em] text-stone-500 text-left p-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id} className="border-b border-stone-200 hover:bg-stone-50">
                  <td className="p-3"><Link to={`/requests/${r.id}`} className="mono text-sm font-semibold underline">#{r.id}</Link></td>
                  <td className="p-3"><span className="pill" style={{ color: STATUS_COLOR[r.status], borderColor: STATUS_COLOR[r.status] }}>{r.status}</span></td>
                  <td className="p-3 mono text-xs">{r.fromUser?.name}</td>
                  <td className="p-3 mono text-xs">{r.assignee?.name}</td>
                  <td className="p-3 mono text-xs">{r.portfolio?.name || "—"}</td>
                  <td className="p-3 mono text-xs">{r.expectedDiscount != null ? r.expectedDiscount + "%" : "—"}</td>
                  <td className="p-3 mono text-xs max-w-[28ch] truncate">{r.reason}</td>
                  <td className="p-3 mono text-[10px] text-stone-500">{new Date(r.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
