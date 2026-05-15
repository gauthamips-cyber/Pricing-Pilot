import React, { useEffect, useState } from "react";
import { api } from "../api.js";

export default function RequestReviewModal({ portfolioId, rows, onClose, onSubmitted }) {
  const [users, setUsers] = useState([]);
  const [assigneeId, setAssigneeId] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    api("/users").then((all) => {
      const eligible = all.filter((u) => u.role !== "sales");
      setUsers(eligible);
      if (eligible[0]) setAssigneeId(eligible[0].id);
    });
  }, []);

  const submit = async () => {
    setError(null);
    if (!reason.trim()) return setError("Please provide a reason for the discount change.");
    if (!assigneeId) return setError("Please select an approver.");
    setBusy(true);
    try {
      const body = {
        type: "portfolio-approval",
        assigneeId: +assigneeId,
        portfolioId: portfolioId,
        rows,
        reason: reason.trim(),
      };
      const { id } = await api("/requests", { method: "POST", body });
      if (onSubmitted) onSubmitted(id);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-6 overflow-auto" onClick={onClose}>
      <div className="card max-w-lg w-full p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="mono text-[10px] uppercase tracking-[0.2em] text-stone-500">Approval Required</div>
            <h2 className="display text-xl font-extrabold mt-1">Submit for Review</h2>
          </div>
          <button onClick={onClose} className="mono text-xs px-2 py-1 border border-stone-900">✕</button>
        </div>

        <div className="mono text-xs text-stone-500 mb-4">
          Because you have changed the discount, these revisions must be approved before they are permanently applied to the portfolio.
        </div>

        <div className="space-y-4">
          <div>
            <div className="mono text-[10px] uppercase tracking-[0.15em] text-stone-500 mb-1">Select Approver</div>
            <select 
              className="w-full border border-stone-900 px-2 py-2 mono text-xs" 
              value={assigneeId} 
              onChange={(e) => setAssigneeId(e.target.value)}
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
              ))}
            </select>
          </div>

          <div>
            <div className="mono text-[10px] uppercase tracking-[0.15em] text-stone-500 mb-1">Reason for change</div>
            <textarea
              className="w-full border border-stone-900 px-2 py-2 mono text-xs"
              rows={4}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain why this discount adjustment is necessary..."
            />
          </div>
        </div>

        {error && <div className="mono text-xs text-red-700 mt-3">{error}</div>}

        <div className="flex justify-end gap-2 mt-6">
          <button onClick={onClose} className="mono text-xs uppercase tracking-[0.15em] py-2 px-3 border border-stone-900 hover:bg-stone-900 hover:text-stone-50">
            Cancel
          </button>
          <button onClick={submit} disabled={busy || !reason.trim()} className="mono text-xs uppercase tracking-[0.15em] py-2 px-4 bg-red-700 text-stone-50 hover:bg-red-600 disabled:opacity-50">
            {busy ? "Submitting…" : "Submit Request"}
          </button>
        </div>
      </div>
    </div>
  );
}
