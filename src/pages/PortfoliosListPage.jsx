import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import { api } from "../api.js";
import { loadCohorts } from "../data/cohorts.js";
import { aggregate, filterCohorts, fmtCr, fmtPct } from "../data/pricing.js";
import NewPortfolioModal from "./NewPortfolioModal.jsx";

export default function PortfoliosListPage() {
  const { user } = useAuth();
  const [portfolios, setPortfolios] = useState([]);
  const [cohorts, setCohorts] = useState(null);
  const [showNew, setShowNew] = useState(false);

  const reload = () => api("/portfolios").then(setPortfolios).catch(console.error);
  useEffect(() => {
    reload();
    loadCohorts().then(setCohorts).catch(console.error);
  }, []);

  const handleDelete = async (id) => {
    try {
      await api(`/portfolios/${id}`, { method: "DELETE" });
      reload();
    } catch (e) {
      alert(e.message);
    }
  };

  const enriched = useMemo(() => {
    if (!cohorts) return portfolios.map((p) => ({ ...p, agg: null }));
    return portfolios.map((p) => ({ ...p, agg: aggregate(filterCohorts(cohorts, p.filters)) }));
  }, [portfolios, cohorts]);

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between">
        <div>
          <div className="mono text-[10px] tracking-[0.2em] uppercase text-stone-500">Portfolios</div>
          <h1 className="display text-3xl font-extrabold leading-none mt-2">My Portfolios</h1>
        </div>
        <button onClick={() => setShowNew(true)} className="mono text-xs uppercase tracking-[0.15em] py-2 px-3 bg-red-700 text-stone-50 hover:bg-red-600">
          + New Portfolio
        </button>
      </div>

      {enriched.length === 0 ? (
        <div className="card p-6 mono text-xs text-stone-500 italic">
          No portfolios yet. Click "+ New Portfolio" to create one.
        </div>
      ) : (
        <div className="card-flat overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-stone-300 bg-stone-100">
                {["Name", "Owner", "Access", "Rows", "GWP (Crs)", "OR", "SLR", "Updated", "Actions"].map((h) => (
                  <th key={h} className="mono text-[10px] uppercase tracking-[0.15em] text-stone-500 text-left p-3">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {enriched.map((p) => {
                const canDelete = user?.role === "admin" || p.ownerId === user?.id;
                return (
                  <tr key={p.id} className="border-b border-stone-200 hover:bg-stone-50">
                    <td className="p-3">
                      <Link to={`/portfolios/${p.id}`} className="mono text-sm font-semibold underline">
                        {p.name}
                      </Link>
                    </td>
                    <td className="p-3 mono text-xs">{p.ownerName}</td>
                    <td className="p-3"><span className="pill">{p.access}</span></td>
                    <td className="p-3 mono text-xs">{p.agg?.rows ?? "—"}</td>
                    <td className="p-3 mono text-xs">{p.agg ? fmtCr(p.agg.gwpCrs) : "—"}</td>
                    <td className="p-3 mono text-xs">{p.agg ? fmtPct(p.agg.or) : "—"}</td>
                    <td className="p-3 mono text-xs">{p.agg ? fmtPct(p.agg.slr) : "—"}</td>
                    <td className="p-3 mono text-[10px] text-stone-500">{new Date(p.updatedAt).toLocaleDateString()}</td>
                    <td className="p-3">
                      {canDelete ? (
                        <button
                          onClick={() => handleDelete(p.id)}
                          className="mono text-[10px] uppercase tracking-[0.1em] py-1 px-2 border border-red-700 text-red-700 hover:bg-red-700 hover:text-stone-50 transition-colors"
                        >
                          Delete
                        </button>
                      ) : (
                        <span className="mono text-[10px] text-stone-400">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {showNew && <NewPortfolioModal onClose={() => { setShowNew(false); reload(); }} />}
    </div>
  );
}
