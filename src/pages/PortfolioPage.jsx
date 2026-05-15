import React, { useEffect, useMemo, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import { api } from "../api.js";
import { loadCohorts, loadDimensions } from "../data/cohorts.js";
import { aggregate, aggregateRows, filterCohorts, defaultDiscountFor, defaultAddOnsFor } from "../data/pricing.js";
import MetricsTable from "../components/MetricsTable.jsx";
import PortfolioPie from "../components/PortfolioPie.jsx";
import PortfolioBar from "../components/PortfolioBar.jsx";
import ShareDialog from "../components/ShareDialog.jsx";
import EditPortfolioModal from "./EditPortfolioModal.jsx";
import RequestReviewModal from "./RequestReviewModal.jsx";
import PortfolioRowsTable from "../components/PortfolioRowsTable.jsx";

export default function PortfolioPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  
  const [portfolio, setPortfolio] = useState(null);
  const [cohorts, setCohorts] = useState(null);
  const [dims, setDims] = useState(null);
  const [bookAgg, setBookAgg] = useState(null);
  const [rows, setRows] = useState([]);
  
  const [showShare, setShowShare] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState(null);
  const [err, setErr] = useState(null);

  const reload = () => api(`/portfolios/${id}`).then(setPortfolio).catch((e) => setErr(e.message));

  useEffect(() => {
    reload();
    loadCohorts().then((data) => {
      setCohorts(data);
      setBookAgg(aggregate(data));
    });
    loadDimensions().then(setDims);
  }, [id]);

  useEffect(() => {
    if (portfolio) {
      setRows(JSON.parse(JSON.stringify(portfolio.rows || [])));
    }
  }, [portfolio]);

  const currentAgg = useMemo(() => {
    if (!cohorts || !bookAgg) return null;
    if (rows.length === 0) return aggregate([], bookAgg.gwpCrs);
    return aggregateRows(
      cohorts,
      rows.map((r) => ({ ...r, discount: undefined, addOns: undefined })),
      bookAgg.gwpCrs
    );
  }, [cohorts, rows, bookAgg]);

  const revisedAgg = useMemo(() => {
    if (!cohorts || !bookAgg) return null;
    if (rows.length === 0) return aggregate([], bookAgg.gwpCrs);
    return aggregateRows(cohorts, rows, bookAgg.gwpCrs);
  }, [cohorts, rows, bookAgg]);

  const baselines = useMemo(() => {
    if (!cohorts || !rows) return [];
    return rows.map((r) => {
      const filtered = filterCohorts(cohorts, r.filters);
      return {
        discount: defaultDiscountFor(filtered) * 100,
        addOns: defaultAddOnsFor(filtered),
      };
    });
  }, [cohorts, rows]);

  const canEdit = portfolio && portfolio.access === "edit" && user?.role !== "sales";
  const canDelete = portfolio && (user?.role === "admin" || portfolio.ownerId === user?.id);

  const isDirty = useMemo(() => {
    if (!portfolio) return false;
    return JSON.stringify(rows) !== JSON.stringify(portfolio.rows || []);
  }, [rows, portfolio]);

  const onSave = async () => {
    if (isDirty) {
      const changedOverrides = rows.some((r, i) => {
        const orig = (portfolio.rows || [])[i];
        if (!orig) return true;
        return r.discount !== orig.discount || JSON.stringify(r.addOns) !== JSON.stringify(orig.addOns);
      });
      // If they changed the discount/addons on any row or added a row with overrides
      if (changedOverrides || rows.length !== (portfolio.rows || []).length) {
        setShowReviewModal(true);
        return;
      }
    }

    setSaving(true);
    try {
      await api(`/portfolios/${id}`, {
        method: "PUT",
        body: { rows },
      });
      setSavedAt(Date.now());
      await reload();
    } catch (e) {
      alert(e.message);
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async () => {
    if (!window.confirm("Are you sure you want to delete this portfolio? This cannot be undone.")) return;
    setDeleting(true);
    try {
      await api(`/portfolios/${id}`, { method: "DELETE" });
      navigate("/portfolios");
    } catch (e) {
      alert(e.message);
      setDeleting(false);
    }
  };

  if (err) return <div className="card p-6 mono text-xs text-red-700">{err}</div>;
  if (!portfolio || !cohorts || !dims || !bookAgg) {
    return <div className="mono text-xs text-stone-500">Loading portfolio…</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <div className="mono text-[10px] uppercase tracking-[0.2em] text-stone-500">
            <Link to="/portfolios" className="underline">Portfolios</Link> · {portfolio.access}
          </div>
          <h1 className="display text-3xl font-extrabold leading-none mt-2">{portfolio.name}</h1>
          <div className="mono text-xs text-stone-500 mt-1">Owner: {portfolio.ownerName} · {currentAgg?.rows ?? 0} cohorts matched</div>
        </div>
        <div className="flex gap-2 items-center">
          {canEdit && (
            <button onClick={() => setShowEdit(true)} className="mono text-xs uppercase tracking-[0.15em] py-2 px-3 border border-stone-900 hover:bg-stone-900 hover:text-stone-50">
              Edit
            </button>
          )}
          {canDelete && (
            <button onClick={onDelete} disabled={deleting} className="mono text-xs uppercase tracking-[0.15em] py-2 px-3 border border-red-700 text-red-700 hover:bg-red-700 hover:text-stone-50 disabled:opacity-50">
              {deleting ? "Deleting…" : "Delete"}
            </button>
          )}
          {canEdit && (
            <button onClick={() => setShowShare(true)} className="mono text-xs uppercase tracking-[0.15em] py-2 px-3 border border-stone-900 hover:bg-stone-900 hover:text-stone-50">
              Share
            </button>
          )}
          {canEdit && (
            <button onClick={onSave} disabled={saving || !isDirty} className="mono text-xs uppercase tracking-[0.15em] py-2 px-3 bg-red-700 text-stone-50 hover:bg-red-600 disabled:opacity-50">
              {saving ? "Saving…" : "Save Revision"}
            </button>
          )}
          {savedAt && <span className="mono text-[10px] text-emerald-700">saved {new Date(savedAt).toLocaleTimeString()}</span>}
        </div>
      </div>

      {user?.role === "sales" && (
        <div className="card p-3 mono text-xs">
          Read-only access. <Link to="/requests/new" className="underline text-red-700">Raise a price-change request →</Link>
        </div>
      )}

      <div className="grid grid-cols-2 gap-6">
        <MetricsTable title="Current" agg={currentAgg} />
        <MetricsTable title="Revised" agg={revisedAgg} compare={currentAgg} highlight />
      </div>

      <div className="grid grid-cols-2 gap-6">
        <PortfolioPie agg={revisedAgg} title="Premium Mix (Revised)" />
        <PortfolioBar current={currentAgg} revised={revisedAgg} />
      </div>

      <PortfolioRowsTable
        rows={rows}
        dims={dims}
        baselines={baselines}
        readOnly={!canEdit}
        onAddRow={() => setRows([...rows, { id: Math.random().toString(36).slice(2), filters: {}, discount: null, addOns: {} }])}
        onChangeRow={(idx, r) => {
          const newRows = [...rows];
          newRows[idx] = r;
          setRows(newRows);
        }}
        onDeleteRow={(idx) => {
          const newRows = [...rows];
          newRows.splice(idx, 1);
          setRows(newRows);
        }}
      />

      {showShare && (
        <ShareDialog
          portfolio={portfolio}
          onClose={() => setShowShare(false)}
          onChanged={reload}
        />
      )}

      {showEdit && (
        <EditPortfolioModal
          portfolio={portfolio}
          onClose={() => setShowEdit(false)}
          onSaved={() => {
            setShowEdit(false);
            reload();
          }}
        />
      )}

      {showReviewModal && (
        <RequestReviewModal
          portfolioId={portfolio.id}
          rows={rows}
          onClose={() => setShowReviewModal(false)}
          onSubmitted={(requestId) => {
            setShowReviewModal(false);
            navigate(`/requests/${requestId}`);
          }}
        />
      )}
    </div>
  );
}
