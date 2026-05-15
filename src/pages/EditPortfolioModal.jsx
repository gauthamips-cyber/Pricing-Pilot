import React, { useState } from "react";
import { api } from "../api.js";

export default function EditPortfolioModal({ portfolio, onClose, onSaved }) {
  const [name, setName] = useState(portfolio.name || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await api(`/portfolios/${portfolio.id}`, { 
        method: "PUT", 
        body: { name } 
      });
      if (onSaved) onSaved();
      if (onClose) onClose();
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
            <div className="mono text-[10px] uppercase tracking-[0.2em] text-stone-500">Edit Portfolio</div>
            <input
              className="display text-2xl font-extrabold border-b border-stone-300 focus:border-red-700 outline-none bg-transparent"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Portfolio Name"
            />
          </div>
          <button onClick={onClose} className="mono text-xs px-2 py-1 border border-stone-900">✕</button>
        </div>

        {error && <div className="mono text-xs text-red-700 mt-3">{error}</div>}

        <div className="flex justify-end gap-2 mt-6">
          <button onClick={onClose} className="mono text-xs uppercase tracking-[0.15em] py-2 px-3 border border-stone-900 hover:bg-stone-900 hover:text-stone-50">
            Cancel
          </button>
          <button onClick={save} disabled={busy || !name.trim()} className="mono text-xs uppercase tracking-[0.15em] py-2 px-4 bg-red-700 text-stone-50 hover:bg-red-600 disabled:opacity-50">
            {busy ? "Saving…" : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}
