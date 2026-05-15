import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { api } from "../api.js";
import { useAuth } from "../auth/AuthContext.jsx";
import { loadCohorts, loadDimensions } from "../data/cohorts.js";
import { filterCohorts, defaultDiscountFor, defaultAddOnsFor } from "../data/pricing.js";
import PortfolioRowsTable from "../components/PortfolioRowsTable.jsx";

export default function RequestDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [r, setR] = useState(null);
  const [users, setUsers] = useState([]);
  const [dims, setDims] = useState(null);
  const [cohorts, setCohorts] = useState(null);
  const [comment, setComment] = useState("");
  const [err, setErr] = useState(null);

  const reload = () => api(`/requests/${id}`).then(setR).catch((e) => setErr(e.message));
  useEffect(() => {
    reload();
    api("/users").then(setUsers).catch(() => {});
    loadDimensions().then(setDims);
    loadCohorts().then(setCohorts);
  }, [id]);

  const baselines = React.useMemo(() => {
    if (!cohorts || !r?.rows) return [];
    return r.rows.map((row) => {
      const filtered = filterCohorts(cohorts, row.filters);
      return {
        discount: defaultDiscountFor(filtered) * 100,
        addOns: defaultAddOnsFor(filtered),
      };
    });
  }, [cohorts, r]);

  if (err) return <div className="card p-6 mono text-xs text-red-700">{err}</div>;
  if (!r) return <div className="mono text-xs text-stone-500">Loading…</div>;

  const canAct = user?.role === "admin" || r.assignee?.id === user?.id || users.find((u) => u.id === r.assignee?.id)?.managerId === user?.id;

  const setStatus = async (s) => {
    await api(`/requests/${id}`, { method: "PUT", body: { status: s } });
    reload();
  };

  const reassign = async (uid) => {
    await api(`/requests/${id}`, { method: "PUT", body: { assigneeId: +uid } });
    reload();
  };

  const addComment = async () => {
    if (!comment.trim()) return;
    await api(`/requests/${id}/comments`, { method: "POST", body: { body: comment.trim() } });
    setComment("");
    reload();
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="mono text-[10px] uppercase tracking-[0.2em] text-stone-500">
          <Link to="/requests" className="underline">Requests</Link> · #{r.id}
        </div>
        <h1 className="display text-3xl font-extrabold leading-none mt-2">{r.reason}</h1>
        <div className="mono text-xs text-stone-500 mt-1">
          From {r.fromUser?.name} → assigned to {r.assignee?.name} · raised {new Date(r.createdAt).toLocaleString()}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-2 space-y-4">
          <div className="card-flat p-4">
            <div className="mono text-[10px] uppercase tracking-[0.2em] text-stone-500 mb-2">Target Portfolio</div>
            <div className="mono text-sm font-semibold mt-1">
              {r.portfolio ? (
                <Link to={`/portfolios/${r.portfolio.id}`} className="hover:underline text-brand-blue">
                  {r.portfolio.name}
                </Link>
              ) : (
                "(ad-hoc)"
              )}
            </div>
            {r.expectedDiscount != null && (
              <div className="mt-4">
                <Stat label="Expected Discount" value={r.expectedDiscount + "%"} />
              </div>
            )}
          </div>

          {r.type === "portfolio-approval" && r.rows && (
            <div className="card-flat p-4 border border-emerald-700/30">
              <div className="mono text-[10px] uppercase tracking-[0.2em] text-stone-500 mb-4">Proposed Revisions</div>
              
              <PortfolioRowsTable rows={r.rows} dims={dims} baselines={baselines} readOnly={true} />

              {(user?.role === "admin" || r.assignee?.id === user?.id) && user?.id !== r.fromUser?.id && (
                <div className="mt-4">
                  <button 
                    onClick={async () => {
                      if (!window.confirm("Approve and permanently apply these changes to the portfolio?")) return;
                      await api(`/requests/${id}/approve`, { method: "POST" });
                      reload();
                    }}
                    className="mono text-xs uppercase tracking-[0.15em] py-2 px-4 bg-emerald-700 text-stone-50 hover:bg-emerald-600"
                  >
                    Approve and Apply
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="card-flat p-4">
            <div className="mono text-[10px] uppercase tracking-[0.2em] text-stone-500 mb-2">Comments</div>
            {r.comments.length === 0 ? (
              <div className="mono text-xs text-stone-500 italic">No comments yet.</div>
            ) : (
              <div className="space-y-3">
                {r.comments.map((c) => (
                  <div key={c.id} className="border border-stone-200 p-2">
                    <div className="mono text-[10px] text-stone-500">{c.userName} · {new Date(c.createdAt).toLocaleString()}</div>
                    <div className="text-xs mt-1 whitespace-pre-wrap">{c.body}</div>
                  </div>
                ))}
              </div>
            )}
            <div className="flex gap-2 mt-3">
              <input
                className="flex-1 border border-stone-900 px-2 py-1.5 mono text-xs"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addComment()}
                placeholder="Add a comment…"
              />
              <button onClick={addComment} className="mono text-xs uppercase tracking-[0.15em] py-2 px-3 border border-stone-900">Post</button>
            </div>
          </div>
        </div>

        <div className="card-flat p-4 space-y-3">
          <div>
            <div className="mono text-[10px] uppercase tracking-[0.2em] text-stone-500 mb-1">Status</div>
            <select
              className="w-full border border-stone-900 px-2 py-1.5 mono text-xs"
              value={r.status}
              disabled={!canAct}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="open">open</option>
              <option value="in-progress">in-progress</option>
              <option value="resolved">resolved</option>
            </select>
          </div>
          <div>
            <div className="mono text-[10px] uppercase tracking-[0.2em] text-stone-500 mb-1">Assignee</div>
            <select
              className="w-full border border-stone-900 px-2 py-1.5 mono text-xs"
              value={r.assignee?.id || ""}
              disabled={!canAct}
              onChange={(e) => reassign(e.target.value)}
            >
              {users
                .filter((u) => u.role !== "sales")
                .map((u) => (
                  <option key={u.id} value={u.id}>{u.name}</option>
                ))}
            </select>
          </div>
          {r.portfolio && (
            <Link to={`/portfolios/${r.portfolio.id}`} className="mono text-xs underline text-red-700">Open referenced portfolio →</Link>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div>
      <div className="mono text-[10px] uppercase tracking-[0.15em] text-stone-500">{label}</div>
      <div className="mono text-sm font-semibold mt-1">{value}</div>
    </div>
  );
}
