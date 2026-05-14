import React, { useEffect, useState } from "react";
import { api } from "../api.js";

export default function ShareDialog({ portfolio, onClose, onChanged }) {
  const [users, setUsers] = useState([]);
  const [userId, setUserId] = useState("");
  const [access, setAccess] = useState("view");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    api("/users").then(setUsers).catch((e) => setError(e.message));
  }, []);

  const add = async () => {
    if (!userId) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/portfolios/${portfolio.id}/share`, { method: "POST", body: { userId: +userId, access } });
      onChanged && (await onChanged());
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (uid) => {
    setBusy(true);
    try {
      await api(`/portfolios/${portfolio.id}/share/${uid}`, { method: "DELETE" });
      onChanged && (await onChanged());
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const shareable = users.filter(
    (u) => u.id !== portfolio.ownerId && !portfolio.shares?.find((s) => s.userId === u.id)
  );

  return (
    <div className="fixed inset-0 bg-black/40 z-40 flex items-center justify-center p-6" onClick={onClose}>
      <div className="card max-w-lg w-full p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="mono text-[10px] uppercase tracking-[0.2em] text-stone-500">Share Portfolio</div>
            <div className="display text-xl font-extrabold">{portfolio.name}</div>
          </div>
          <button onClick={onClose} className="mono text-xs px-2 py-1 border border-stone-900">✕</button>
        </div>

        <div className="space-y-1 mb-4">
          <div className="mono text-[10px] uppercase tracking-[0.15em] text-stone-500">Current shares</div>
          {portfolio.shares?.length ? (
            portfolio.shares.map((s) => (
              <div key={s.userId} className="flex items-center justify-between mono text-xs py-1 border-b border-stone-200">
                <span>{s.name}</span>
                <span className="flex items-center gap-2">
                  <span className="pill">{s.access}</span>
                  <button className="mono text-[10px] text-red-700 underline" onClick={() => remove(s.userId)}>
                    remove
                  </button>
                </span>
              </div>
            ))
          ) : (
            <div className="mono text-xs text-stone-500 italic">Not shared yet.</div>
          )}
        </div>

        <div className="grid grid-cols-12 gap-2 items-end">
          <div className="col-span-6">
            <div className="mono text-[10px] uppercase text-stone-500 mb-1">User</div>
            <select className="w-full border border-stone-900 px-2 py-1.5 mono text-xs" value={userId} onChange={(e) => setUserId(e.target.value)}>
              <option value="">— pick —</option>
              {shareable.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.role})
                </option>
              ))}
            </select>
          </div>
          <div className="col-span-3">
            <div className="mono text-[10px] uppercase text-stone-500 mb-1">Access</div>
            <select className="w-full border border-stone-900 px-2 py-1.5 mono text-xs" value={access} onChange={(e) => setAccess(e.target.value)}>
              <option value="view">view</option>
              <option value="edit">edit</option>
            </select>
          </div>
          <button
            disabled={!userId || busy}
            onClick={add}
            className="col-span-3 mono text-xs uppercase tracking-[0.15em] py-2 bg-red-700 text-stone-50 hover:bg-red-600 disabled:opacity-50"
          >
            Share
          </button>
        </div>

        {error && <div className="mono text-xs text-red-700 mt-3">{error}</div>}
      </div>
    </div>
  );
}
