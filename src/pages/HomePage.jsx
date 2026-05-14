import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import { api } from "../api.js";
import { loadCohorts } from "../data/cohorts.js";
import { aggregate, fmtPct, fmtCr, emptyFilters } from "../data/pricing.js";
import NewPortfolioModal from "./NewPortfolioModal.jsx";

export default function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [cohorts, setCohorts] = useState(null);
  const [news, setNews] = useState([]);
  const [requests, setRequests] = useState([]);
  const [showNew, setShowNew] = useState(false);
  const [err, setErr] = useState(null);

  useEffect(() => {
    loadCohorts().then(setCohorts).catch((e) => setErr(e.message));
    api("/news").then(setNews).catch(() => {});
    api("/requests").then(setRequests).catch(() => {});
  }, []);

  const bookAgg = useMemo(() => (cohorts ? aggregate(cohorts) : null), [cohorts]);

  const myInbox = useMemo(() => {
    if (!user) return [];
    return requests.filter((r) => r.assignee?.id === user.id || r.fromUser?.id === user.id || r.status !== "resolved");
  }, [requests, user]);

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <div className="mono text-[10px] tracking-[0.2em] uppercase text-stone-500">Home · {user?.role}</div>
          <h1 className="display text-3xl font-extrabold leading-none mt-2">Welcome, {user?.name?.split(" ")[0]}</h1>
        </div>
        <div className="flex gap-2">
          {user?.role !== "sales" && (
            <button onClick={() => setShowNew(true)} className="mono text-xs uppercase tracking-[0.15em] py-2 px-3 bg-red-700 text-stone-50 hover:bg-red-600">
              + New Portfolio
            </button>
          )}
          <Link to="/portfolios" className="mono text-xs uppercase tracking-[0.15em] py-2 px-3 border border-stone-900 hover:bg-stone-900 hover:text-stone-50">
            View Portfolios
          </Link>
          <Link to="/compare" className="mono text-xs uppercase tracking-[0.15em] py-2 px-3 border border-stone-900 hover:bg-stone-900 hover:text-stone-50">
            Compare
          </Link>
        </div>
      </div>

      {err && <div className="card p-4 mono text-xs text-red-700">Failed to load data: {err}</div>}

      <div className="grid grid-cols-3 gap-4">
        <Vital label="Book OR" value={bookAgg ? fmtPct(bookAgg.or) : "—"} accent={bookAgg && bookAgg.or > 100 ? "red" : "green"} />
        <Vital label="Book SLR" value={bookAgg ? fmtPct(bookAgg.slr) : "—"} />
        <Vital label="Book GWP" value={bookAgg ? fmtCr(bookAgg.gwpCrs) : "—"} />
      </div>

      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-2 card-flat p-4">
          <div className="mono text-[10px] uppercase tracking-[0.2em] text-stone-500 mb-2">News & Memos</div>
          {news.length === 0 ? (
            <div className="mono text-xs text-stone-500 italic">No news yet.</div>
          ) : (
            <div className="divide-y divide-stone-200">
              {news.map((n) => (
                <div key={n.id} className="py-3">
                  <div className="display font-bold text-sm">{n.title}</div>
                  <div className="text-xs text-stone-600 mt-1 leading-relaxed">{n.body}</div>
                  <div className="mono text-[10px] text-stone-400 mt-1">{new Date(n.createdAt).toLocaleString()}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card-flat p-4">
          <div className="flex items-center justify-between mb-2">
            <div className="mono text-[10px] uppercase tracking-[0.2em] text-stone-500">Request Inbox</div>
            {user?.role === "sales" && (
              <button
                onClick={() => navigate("/requests/new")}
                className="mono text-[10px] uppercase tracking-[0.15em] py-1 px-2 bg-red-700 text-stone-50 hover:bg-red-600"
              >
                + Raise request
              </button>
            )}
          </div>
          {myInbox.length === 0 ? (
            <div className="mono text-xs text-stone-500 italic">Inbox zero. Nothing pending.</div>
          ) : (
            <div className="space-y-2">
              {myInbox.slice(0, 8).map((r) => (
                <Link key={r.id} to={`/requests/${r.id}`} className="block border border-stone-200 hover:border-stone-900 p-2">
                  <div className="flex items-center justify-between">
                    <span className="mono text-xs font-semibold">#{r.id} · {r.status}</span>
                    <span className="pill">{r.assignee?.name || "—"}</span>
                  </div>
                  <div className="text-xs text-stone-700 truncate mt-1">{r.reason}</div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {showNew && <NewPortfolioModal onClose={() => setShowNew(false)} />}
    </div>
  );
}

function Vital({ label, value, accent }) {
  const color = accent === "red" ? "text-red-700" : accent === "green" ? "text-emerald-700" : "text-stone-900";
  return (
    <div className="card p-5">
      <div className="mono text-[10px] uppercase tracking-[0.2em] text-stone-500">{label}</div>
      <div className={`display text-4xl font-extrabold mt-2 ${color}`}>{value}</div>
    </div>
  );
}
