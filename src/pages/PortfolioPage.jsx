import React, { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import { api } from "../api.js";
import { loadCohorts } from "../data/cohorts.js";
import {
  aggregate,
  aggregateWithOverride,
  defaultAddOnsFor,
  defaultDiscountFor,
  filterCohorts,
  fmtCr,
  fmtPct,
  solveMaxDiscount,
  withDerived,
} from "../data/pricing.js";
import MetricsTable from "../components/MetricsTable.jsx";
import PortfolioPie from "../components/PortfolioPie.jsx";
import PortfolioBar from "../components/PortfolioBar.jsx";
import ShareDialog from "../components/ShareDialog.jsx";

const ADD_ON_KEYS = ["zd", "cn", "rti", "kp", "ep"];
const ADD_ON_LABELS = { zd: "ZD · Zero Dep", cn: "CN · Consumables", rti: "RTI · Return to Invoice", kp: "KP · Key Protect", ep: "EP · Engine Protect" };

export default function PortfolioPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [portfolio, setPortfolio] = useState(null);
  const [cohorts, setCohorts] = useState(null);
  const [bookAgg, setBookAgg] = useState(null);
  const [discount, setDiscount] = useState(null); // 0..1
  const [addOns, setAddOns] = useState(null);
  const [applied, setApplied] = useState(false); // true once user moves a lever or saved overrides exist
  const [slrCap, setSlrCap] = useState(75);
  const [showShare, setShowShare] = useState(false);
  const [err, setErr] = useState(null);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState(null);

  const reload = () => api(`/portfolios/${id}`).then(setPortfolio).catch((e) => setErr(e.message));

  useEffect(() => {
    reload();
    loadCohorts().then((rows) => {
      setCohorts(rows);
      setBookAgg(aggregate(rows));
    });
  }, [id]);

  const filteredRaw = useMemo(() => {
    if (!cohorts || !portfolio) return null;
    return filterCohorts(cohorts, portfolio.filters).map(withDerived);
  }, [cohorts, portfolio]);

  // Initialize discount + addOns from saved overrides or weighted defaults.
  // applied=true only if the portfolio has saved overrides; otherwise Revised mirrors Current.
  useEffect(() => {
    if (!portfolio || !filteredRaw) return;
    const ov = portfolio.overrides || {};
    const hasSaved = ov && (ov.discount != null || ov.addOns);
    if (discount == null) setDiscount(ov.discount != null ? ov.discount : defaultDiscountFor(filteredRaw));
    if (addOns == null) setAddOns(ov.addOns || defaultAddOnsFor(filteredRaw));
    if (hasSaved && !applied) setApplied(true);
  }, [portfolio, filteredRaw]);

  const currentAgg = useMemo(() => {
    if (!filteredRaw || !bookAgg) return null;
    return aggregate(filteredRaw, bookAgg.gwpCrs);
  }, [filteredRaw, bookAgg]);

  const revisedAgg = useMemo(() => {
    if (!filteredRaw || discount == null || !addOns || !bookAgg) return null;
    return aggregateWithOverride(filteredRaw, { applied, discount, addOns }, bookAgg.gwpCrs);
  }, [filteredRaw, discount, addOns, applied, bookAgg]);

  const canEdit = portfolio && portfolio.access === "edit" && user?.role !== "sales";

  const onSolve = () => {
    if (!filteredRaw || !bookAgg) return;
    const cap = parseFloat(slrCap);
    if (!Number.isFinite(cap)) return;
    const d = solveMaxDiscount(filteredRaw, addOns, cap, bookAgg.gwpCrs);
    if (d == null) {
      alert("No feasible discount keeps SLR at or below that cap.");
      return;
    }
    setDiscount(d);
    setApplied(true);
  };

  const onSave = async () => {
    setSaving(true);
    try {
      await api(`/portfolios/${id}`, {
        method: "PUT",
        body: { overrides: { discount, addOns } },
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
  if (!portfolio || !filteredRaw || !currentAgg || !revisedAgg || discount == null || !addOns) {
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
          <div className="mono text-xs text-stone-500 mt-1">Owner: {portfolio.ownerName} · {currentAgg.rows} cohorts matched</div>
        </div>
        <div className="flex gap-2 items-center">
          {canEdit && (
            <button onClick={() => setShowShare(true)} className="mono text-xs uppercase tracking-[0.15em] py-2 px-3 border border-stone-900 hover:bg-stone-900 hover:text-stone-50">
              Share
            </button>
          )}
          {canEdit && (
            <button onClick={onSave} disabled={saving} className="mono text-xs uppercase tracking-[0.15em] py-2 px-3 bg-red-700 text-stone-50 hover:bg-red-600 disabled:opacity-50">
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

      <FilterChips filters={portfolio.filters} />

      <div className="grid grid-cols-2 gap-6">
        <MetricsTable title="Current" agg={currentAgg} />
        <MetricsTable title="Revised" agg={revisedAgg} compare={currentAgg} highlight />
      </div>

      <div className="grid grid-cols-2 gap-6">
        <PortfolioPie agg={revisedAgg} title="Premium Mix (Revised)" />
        <PortfolioBar current={currentAgg} revised={revisedAgg} />
      </div>

      <div className="card p-5 bg-stone-900 text-stone-50">
        <div className="mono text-[10px] uppercase tracking-[0.2em] text-stone-400 mb-4">Pricing Levers {canEdit ? "" : "(read-only)"}</div>

        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-7">
            <div className="flex items-baseline justify-between">
              <div className="mono text-[10px] uppercase tracking-[0.15em] text-stone-400">Discount</div>
              <div className="mono text-xs text-stone-400">
                Current avg <span className="text-stone-50">{fmtPct(currentAgg.discount)}</span>  →  Revised <span className="text-stone-50 font-semibold">{(discount * 100).toFixed(2)}%</span>
              </div>
            </div>
            <input
              type="range"
              min="0"
              max="0.95"
              step="0.005"
              value={discount}
              onChange={(e) => { setDiscount(+e.target.value); setApplied(true); }}
              disabled={!canEdit}
              className="w-full mt-2"
            />
            <div className="flex justify-between mono text-[10px] text-stone-400 mt-1"><span>0%</span><span>95%</span></div>
          </div>

          <div className="col-span-5">
            <div className="mono text-[10px] uppercase tracking-[0.15em] text-stone-400">SLR Cap Solver</div>
            <div className="flex gap-2 mt-2">
              <div className="flex-1">
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={slrCap}
                  onChange={(e) => setSlrCap(e.target.value)}
                  disabled={!canEdit}
                  className="w-full bg-stone-800 text-stone-50 border border-stone-700 px-2 py-2 mono text-xs"
                />
              </div>
              <button
                onClick={onSolve}
                disabled={!canEdit}
                className="mono text-xs uppercase tracking-[0.1em] py-2 px-3 bg-red-700 hover:bg-red-600 disabled:opacity-50"
              >
                ⚡ Solve Max Discount
              </button>
            </div>
            <div className="mono text-[10px] text-stone-400 mt-1">Target SLR ≤ this value. Revised SLR currently: <span className={revisedAgg.slr > slrCap ? "text-red-400" : "text-emerald-400"}>{fmtPct(revisedAgg.slr)}</span></div>
          </div>
        </div>

        <div className="grid grid-cols-5 gap-3 mt-6">
          {ADD_ON_KEYS.map((k) => (
            <div key={k} className="bg-stone-800 p-3">
              <div className="mono text-[10px] uppercase tracking-[0.1em] text-stone-400">{ADD_ON_LABELS[k]}</div>
              <div className="mono text-sm font-semibold mt-1">{addOns[k].toFixed(3)}</div>
              <input
                type="range"
                min="0"
                max="3"
                step="0.01"
                value={addOns[k]}
                onChange={(e) => { setAddOns({ ...addOns, [k]: +e.target.value }); setApplied(true); }}
                disabled={!canEdit}
                className="w-full mt-2"
              />
            </div>
          ))}
        </div>

        <div className="mt-4 flex gap-2">
          <button
            onClick={() => {
              setDiscount(defaultDiscountFor(filteredRaw));
              setAddOns(defaultAddOnsFor(filteredRaw));
              setApplied(false);
            }}
            disabled={!canEdit}
            className="mono text-xs uppercase tracking-[0.1em] py-2 px-3 border border-stone-50 hover:bg-stone-50 hover:text-stone-900 disabled:opacity-50"
          >
            Reset (Revised = Current)
          </button>
        </div>
      </div>

      {showShare && (
        <ShareDialog
          portfolio={portfolio}
          onClose={() => setShowShare(false)}
          onChanged={reload}
        />
      )}
    </div>
  );
}

function FilterChips({ filters }) {
  const labels = {
    vertical: "Vertical", structure: "Structure", location: "Location",
    age: "Age", oem: "OEM", model: "Model", fuel: "Fuel", type: "Type", ncb: "NCB",
  };
  return (
    <div className="flex flex-wrap gap-2">
      {Object.entries(labels).map(([k, label]) => {
        const v = filters?.[k];
        const all = !v || v.length === 0;
        return (
          <span key={k} className="pill" style={{ borderColor: all ? "#a8a29e" : "#B11116", color: all ? "#57534e" : "#B11116" }}>
            {label}: {all ? "ALL" : v.length === 1 ? v[0] : `${v.length} selected`}
          </span>
        );
      })}
    </div>
  );
}
