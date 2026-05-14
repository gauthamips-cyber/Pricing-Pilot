import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api.js";
import { loadDimensions } from "../data/cohorts.js";
import { emptyFilters, FILTER_KEYS } from "../data/pricing.js";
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

export default function NewPortfolioModal({ onClose }) {
  const navigate = useNavigate();
  const [dims, setDims] = useState(null);
  const [filters, setFilters] = useState(emptyFilters());
  const [name, setName] = useState("Untitled Portfolio");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadDimensions().then(setDims).catch((e) => setError(e.message));
  }, []);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const { id } = await api("/portfolios", { method: "POST", body: { name, filters, overrides: {} } });
      onClose && onClose();
      navigate(`/portfolios/${id}`);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 z-40 flex items-center justify-center p-6 overflow-auto" onClick={onClose}>
      <div className="card max-w-3xl w-full p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="mono text-[10px] uppercase tracking-[0.2em] text-stone-500">Create Portfolio</div>
            <input
              className="display text-2xl font-extrabold border-b border-stone-300 focus:border-red-700 outline-none bg-transparent"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <button onClick={onClose} className="mono text-xs px-2 py-1 border border-stone-900">✕</button>
        </div>

        {!dims ? (
          <div className="mono text-xs text-stone-500">Loading dimensions…</div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-4">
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
            <div className="mt-4 mono text-[10px] text-stone-500">
              Tip: leave a dropdown on <strong>ALL</strong> to include every value. Defaults are <strong>ALL</strong> for every field.
            </div>
          </>
        )}

        {error && <div className="mono text-xs text-red-700 mt-3">{error}</div>}

        <div className="flex justify-end gap-2 mt-6">
          <button onClick={onClose} className="mono text-xs uppercase tracking-[0.15em] py-2 px-3 border border-stone-900 hover:bg-stone-900 hover:text-stone-50">
            Cancel
          </button>
          <button onClick={save} disabled={busy || !name.trim()} className="mono text-xs uppercase tracking-[0.15em] py-2 px-4 bg-red-700 text-stone-50 hover:bg-red-600 disabled:opacity-50">
            {busy ? "Saving…" : "Create Portfolio"}
          </button>
        </div>
      </div>
    </div>
  );
}
