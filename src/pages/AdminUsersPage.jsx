import React, { useEffect, useState } from "react";
import { api } from "../api.js";

const empty = { username: "", password: "", name: "", email: "", role: "employee", managerId: "" };

export default function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [editing, setEditing] = useState(null); // user object or "new"
  const [draft, setDraft] = useState(empty);
  const [error, setError] = useState(null);

  const reload = () => api("/users").then(setUsers).catch(console.error);
  useEffect(() => { reload(); }, []);

  const openNew = () => { setEditing("new"); setDraft(empty); setError(null); };
  const openEdit = (u) => {
    setEditing(u);
    setDraft({ username: u.username, password: "", name: u.name, email: u.email || "", role: u.role, managerId: u.managerId || "" });
    setError(null);
  };

  const save = async () => {
    try {
      if (editing === "new") {
        await api("/users", { method: "POST", body: { ...draft, managerId: draft.managerId || null } });
      } else {
        await api(`/users/${editing.id}`, {
          method: "PUT",
          body: {
            name: draft.name,
            email: draft.email,
            role: draft.role,
            managerId: draft.managerId || null,
            password: draft.password || undefined,
          },
        });
      }
      setEditing(null);
      reload();
    } catch (e) {
      setError(e.message);
    }
  };

  const del = async (u) => {
    if (!confirm(`Delete ${u.name}?`)) return;
    await api(`/users/${u.id}`, { method: "DELETE" });
    reload();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between">
        <div>
          <div className="mono text-[10px] tracking-[0.2em] uppercase text-stone-500">Admin</div>
          <h1 className="display text-3xl font-extrabold leading-none mt-2">Users</h1>
        </div>
        <button onClick={openNew} className="mono text-xs uppercase tracking-[0.15em] py-2 px-3 bg-red-700 text-stone-50 hover:bg-red-600">
          + New User
        </button>
      </div>

      <div className="card-flat overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-stone-300 bg-stone-100">
              {["Name", "Username", "Email", "Role", "Manager", ""].map((h) => (
                <th key={h} className="mono text-[10px] uppercase tracking-[0.15em] text-stone-500 text-left p-3">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-stone-200 hover:bg-stone-50">
                <td className="p-3 mono text-sm font-semibold">{u.name}</td>
                <td className="p-3 mono text-xs">{u.username}</td>
                <td className="p-3 mono text-xs">{u.email}</td>
                <td className="p-3"><span className="pill">{u.role}</span></td>
                <td className="p-3 mono text-xs">{users.find((x) => x.id === u.managerId)?.name || "—"}</td>
                <td className="p-3 mono text-[10px] text-right">
                  <button className="underline mr-3" onClick={() => openEdit(u)}>edit</button>
                  <button className="underline text-red-700" onClick={() => del(u)}>delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="fixed inset-0 bg-black/40 z-40 flex items-center justify-center p-6" onClick={() => setEditing(null)}>
          <div className="card max-w-lg w-full p-6 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div className="display text-xl font-extrabold">{editing === "new" ? "New User" : `Edit ${editing.name}`}</div>
              <button onClick={() => setEditing(null)} className="mono text-xs px-2 py-1 border border-stone-900">✕</button>
            </div>
            <Field label="Username" disabled={editing !== "new"}>
              <input className="w-full border border-stone-900 px-2 py-1.5 mono text-xs" value={draft.username} onChange={(e) => setDraft({ ...draft, username: e.target.value })} disabled={editing !== "new"} />
            </Field>
            <Field label={editing === "new" ? "Password" : "New Password (blank = unchanged)"}>
              <input type="password" className="w-full border border-stone-900 px-2 py-1.5 mono text-xs" value={draft.password} onChange={(e) => setDraft({ ...draft, password: e.target.value })} />
            </Field>
            <Field label="Name">
              <input className="w-full border border-stone-900 px-2 py-1.5 mono text-xs" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </Field>
            <Field label="Email">
              <input className="w-full border border-stone-900 px-2 py-1.5 mono text-xs" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Role">
                <select className="w-full border border-stone-900 px-2 py-1.5 mono text-xs" value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value })}>
                  <option value="admin">admin</option>
                  <option value="employee">employee</option>
                  <option value="sales">sales</option>
                </select>
              </Field>
              <Field label="Reporting Manager">
                <select className="w-full border border-stone-900 px-2 py-1.5 mono text-xs" value={draft.managerId || ""} onChange={(e) => setDraft({ ...draft, managerId: e.target.value })}>
                  <option value="">— none —</option>
                  {users.filter((u) => editing === "new" || u.id !== editing.id).map((u) => (
                    <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
                  ))}
                </select>
              </Field>
            </div>
            {error && <div className="mono text-xs text-red-700">{error}</div>}
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setEditing(null)} className="mono text-xs uppercase tracking-[0.15em] py-2 px-3 border border-stone-900">Cancel</button>
              <button onClick={save} className="mono text-xs uppercase tracking-[0.15em] py-2 px-3 bg-red-700 text-stone-50 hover:bg-red-600">Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({ label, children, disabled }) {
  return (
    <div>
      <div className="mono text-[10px] uppercase tracking-[0.15em] text-stone-500 mb-1">{label}{disabled && " (locked)"}</div>
      {children}
    </div>
  );
}
