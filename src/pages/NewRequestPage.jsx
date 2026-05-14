import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api.js";
import { loadDimensions } from "../data/cohorts.js";
import { emptyFilters } from "../data/pricing.js";
import MultiSelect from "../components/MultiSelect.jsx";

const FIELDS = [
  ["vertical", "Vertical", "vertical"],
  ["structure", "Structure", "structure"],
  ["location", "Location", "location"],
  ["age", "Age (yrs)", "ageBucket"],
  ["oem", "OEM", "oem"],
  ["model", "Model", "model"],
  ["fuel", "Fuel", "fuel"],
  ["type", "Type", "type"],
  ["ncb", "NCB (%)", "ncbBucket"],
];

export default function NewRequestPage() {
  const navigate = useNavigate();
  const [dims, setDims] = useState(null);
  const [filters, setFilters] = useState(emptyFilters());
  const [portfolios, setPortfolios] = useState([]);
  const [users, setUsers] = useState([]);
  const [portfolioId, setPortfolioId] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [expectedDiscount, setExpectedDiscount] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadDimensions().then(setDims);
    api("/portfolios").then(setPortfolios);
    api("/users").then((all) => {
      const eligible = all.filter((u) => u.role !== "sales");
      setUsers(eligible);
      if (eligible[0]) setAssigneeId(eligible[0].id);
    });
  }, []);

  const submit = async () => {
    setError(null);
    if (!reason.trim()) return setError("reason required");
    if (!assigneeId) return setError("assignee required");
    setBusy(true);
    try {
      const body = {
        assigneeId: +assigneeId,
        portfolioId: portfolioId ? +portfolioId : null,
        filters,
        expectedDiscount: expectedDiscount ? +expectedDiscount : null,
        reason: reason.trim(),
      };
      const { id } = await api("/requests", { method: "POST", body });
      navigate(`/requests/${id}`);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <div className="mono text-[10px] uppercase tracking-[0.2em] text-stone-500">Requests</div>
        <h1 className="display text-3xl font-extrabold leading-none mt-2">Raise Price-change Request</h1>
      </div>

      <div className="card p-5 space-y-4">
        <div>
          <div className="mono text-[10px] uppercase tracking-[0.2em] text-stone-500 mb-2">Cohort scope</div>
          {!dims ? (
            <div className="mono text-xs text-stone-500">Loading dimensions…</div>
          ) : (
            <div className="grid grid-cols-3 gap-3">
              {FIELDS.map(([k, label, dimKey]) => (
                <MultiSelect
                  key={k}
                  label={label}
                  options={dims[dimKey] || []}
                  value={filters[k]}
                  onChange={(v) => setFilters((f) => ({ ...f, [k]: v }))}
                />
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="mono text-[10px] uppercase tracking-[0.15em] text-stone-500 mb-1">Reference Portfolio (optional)</div>
            <select className="w-full border border-stone-900 px-2 py-1.5 mono text-xs" value={portfolioId} onChange={(e) => setPortfolioId(e.target.value)}>
              <option value="">— ad-hoc cohort —</option>
              {portfolios.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div>
            <div className="mono text-[10px] uppercase tracking-[0.15em] text-stone-500 mb-1">Expected Discount (%)</div>
            <input
              type="number"
              min="0" max="95" step="1"
              className="w-full border border-stone-900 px-2 py-1.5 mono text-xs"
              value={expectedDiscount}
              onChange={(e) => setExpectedDiscount(e.target.value)}
              placeholder="e.g. 60"
            />
          </div>
        </div>

        <div>
          <div className="mono text-[10px] uppercase tracking-[0.15em] text-stone-500 mb-1">Assignee</div>
          <select className="w-full border border-stone-900 px-2 py-1.5 mono text-xs" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
            {users.map((u) => (
              <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
            ))}
          </select>
        </div>

        <div>
          <div className="mono text-[10px] uppercase tracking-[0.15em] text-stone-500 mb-1">Reason</div>
          <textarea
            className="w-full border border-stone-900 px-2 py-2 mono text-xs"
            rows={4}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Why does this cohort need a price/discount adjustment?"
          />
        </div>

        {error && <div className="mono text-xs text-red-700">{error}</div>}

        <div className="flex justify-end gap-2">
          <button onClick={() => history.back()} className="mono text-xs uppercase tracking-[0.15em] py-2 px-3 border border-stone-900">Cancel</button>
          <button onClick={submit} disabled={busy} className="mono text-xs uppercase tracking-[0.15em] py-2 px-4 bg-red-700 text-stone-50 hover:bg-red-600 disabled:opacity-50">
            {busy ? "Submitting…" : "Submit Request"}
          </button>
        </div>
      </div>
    </div>
  );
}
