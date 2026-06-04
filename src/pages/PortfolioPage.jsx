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
      const base = portfolio.draftRows || portfolio.rows || [];
      setRows(JSON.parse(JSON.stringify(base)));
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
  const isEditable = portfolio && portfolio.access === "edit";
  const isSales = user?.role === "sales";

  const workspaceIsDirty = useMemo(() => {
    if (!portfolio) return false;
    const base = portfolio.draftRows || portfolio.rows || [];
    return JSON.stringify(rows) !== JSON.stringify(base);
  }, [rows, portfolio]);

  const differsFromPermanent = useMemo(() => {
    if (!portfolio) return false;
    return JSON.stringify(rows) !== JSON.stringify(portfolio.rows || []);
  }, [rows, portfolio]);

  const onSaveDraft = async () => {
    setSaving(true);
    try {
      await api(`/portfolios/${id}`, {
        method: "PUT",
        body: { draftRows: rows },
      });
      setSavedAt(Date.now());
      await reload();
    } catch (e) {
      alert(e.message);
    } finally {
      setSaving(false);
    }
  };

  const onResetToPermanent = async () => {
    if (!window.confirm("Are you sure you want to discard all draft analysis changes and reset to the permanently approved portfolio version?")) return;
    setSaving(true);
    try {
      await api(`/portfolios/${id}`, {
        method: "PUT",
        body: { draftRows: null },
      });
      setSavedAt(Date.now());
      await reload();
    } catch (e) {
      alert(e.message);
    } finally {
      setSaving(false);
    }
  };

  const onSave = async () => {
    if (differsFromPermanent) {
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
        <div className="flex gap-2 items-center flex-wrap">
          {canEdit && (
            <button onClick={() => setShowEdit(true)} className="mono text-xs uppercase tracking-[0.15em] py-2 px-3 border border-stone-900 hover:bg-stone-900 hover:text-stone-50">
              Edit
            </button>
          )}

          {canEdit && (
            <button onClick={() => setShowShare(true)} className="mono text-xs uppercase tracking-[0.15em] py-2 px-3 border border-stone-900 hover:bg-stone-900 hover:text-stone-50">
              Share
            </button>
          )}
          {isEditable && (
            <>
              {/* Save Analysis / Workspace (Saves to draft_json) */}
              <button
                onClick={onSaveDraft}
                disabled={saving || !workspaceIsDirty}
                className="mono text-xs uppercase tracking-[0.15em] py-2 px-3 border border-stone-950 text-stone-950 hover:bg-stone-950 hover:text-white disabled:opacity-40 transition-colors"
                title="Save current workspace parameters as a draft for ongoing analysis without applying permanent changes."
              >
                Save Analysis
              </button>

              {/* Save Revision / Raise Request (Saves as permanent/approved overrides) */}
              {isSales ? (
                <button
                  onClick={() => {
                    sessionStorage.setItem("sandbox_tuned_rows", JSON.stringify(rows));
                    navigate(`/requests/new?portfolioId=${id}`);
                  }}
                  className="mono text-xs uppercase tracking-[0.15em] py-2 px-3 bg-red-700 text-stone-50 hover:bg-red-600"
                >
                  Raise Request with parameters →
                </button>
              ) : (
                <button
                  onClick={onSave}
                  disabled={saving || !differsFromPermanent}
                  className="mono text-xs uppercase tracking-[0.15em] py-2 px-3 bg-red-700 text-stone-50 hover:bg-red-600 disabled:opacity-40"
                  title="Apply these revisions permanently. If discounts or add-ons are updated, this will submit the changes for review/approval."
                >
                  {saving ? "Saving…" : "Save Revision"}
                </button>
              )}
            </>
          )}
          {savedAt && <span className="mono text-[10px] text-emerald-700 font-semibold">saved {new Date(savedAt).toLocaleTimeString()}</span>}
        </div>
      </div>

      {portfolio.draftRows && (
        <div className="card p-4 bg-blue-50/50 border border-blue-200/80 mono text-xs text-blue-900 flex justify-between items-center gap-4">
          <div className="flex flex-col gap-1">
            <div className="font-bold uppercase tracking-[0.05em] flex items-center gap-1.5 text-blue-800">
              <span className="h-2 w-2 rounded-full bg-blue-600 animate-pulse"></span>
              Viewing Saved Analysis Draft
            </div>
            <div className="text-blue-700/90 text-[11px]">
              You are currently viewing a saved workspace draft. These parameters are saved for analysis but have not been permanently applied as an approved revision yet.
            </div>
          </div>
          <button
            onClick={onResetToPermanent}
            disabled={saving}
            className="mono text-[10px] uppercase tracking-[0.1em] py-1.5 px-3 border border-blue-800 text-blue-800 hover:bg-blue-800 hover:text-white transition-colors disabled:opacity-50 shrink-0"
          >
            Reset to Permanent
          </button>
        </div>
      )}

      {user?.role === "sales" && (
        <div className="card p-4 bg-amber-50 border border-amber-200 mono text-xs text-amber-900 flex flex-col gap-1">
          <div className="font-bold uppercase tracking-[0.05em]">Sandbox Mode Enabled</div>
          <div>You can freely adjust scope filters, tune baseline discounts, and select add-on combinations to simulate real-time metrics implications. Saving revisions is restricted, but you can click the button above to pre-populate a new price-change request using your sandbox parameters!</div>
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
        cohorts={cohorts}
        currentAgg={currentAgg}
        revisedAgg={revisedAgg}
        readOnly={!isEditable}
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
        onDuplicateRow={(idx) => {
          const newRows = [...rows];
          const rowToDup = newRows[idx];
          // Insert duplicate right after
          newRows.splice(idx + 1, 0, {
            ...JSON.parse(JSON.stringify(rowToDup)),
            id: Math.random().toString(36).slice(2)
          });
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
