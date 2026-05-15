import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api.js";

export default function NewPortfolioModal({ onClose }) {
  const navigate = useNavigate();
  const [name, setName] = useState("Untitled Portfolio");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const { id } = await api("/portfolios", { method: "POST", body: { name } });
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

        <div className="mt-4 mono text-[10px] text-stone-500">
          You will define your portfolio rows and combinations after creation.
        </div>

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
