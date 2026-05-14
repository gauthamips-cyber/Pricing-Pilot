import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "./AuthContext.jsx";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("admin123");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await login(username, password);
      navigate("/", { replace: true });
    } catch (err) {
      setError(err.message || "login failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-stone-50 flex items-center justify-center" style={{ fontFamily: "system-ui, -apple-system, 'Segoe UI', Arial, sans-serif" }}>
      <div className="w-full max-w-md">
        <div className="brand-bar mb-6" />
        <div className="flex items-center gap-4 mb-8 px-2">
          <img src="/brand/ICICI Lombard Logo.jpg" alt="ICICI Lombard" className="h-12" />
          <div>
            <div className="mono text-[10px] tracking-[0.2em] uppercase text-stone-500">Underwriting · Pricing</div>
            <h1 className="display text-2xl font-extrabold leading-none mt-1">ICICI Lombard Pricing Studio</h1>
          </div>
        </div>
        <form onSubmit={submit} className="card p-6 space-y-4" style={{ background: "#fafaf9" }}>
          <div>
            <label className="mono text-[10px] uppercase tracking-[0.15em] text-stone-500">Username</label>
            <input
              className="w-full border border-stone-900 bg-white px-3 py-2 mt-1 mono text-sm"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoFocus
            />
          </div>
          <div>
            <label className="mono text-[10px] uppercase tracking-[0.15em] text-stone-500">Password</label>
            <input
              type="password"
              className="w-full border border-stone-900 bg-white px-3 py-2 mt-1 mono text-sm"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {error && <div className="mono text-xs text-red-700">{error}</div>}
          <button
            type="submit"
            disabled={busy}
            className="w-full bg-red-700 text-stone-50 mono text-xs uppercase tracking-[0.15em] py-3 hover:bg-red-600 transition disabled:opacity-50"
          >
            {busy ? "Signing in…" : "Sign in"}
          </button>
          <div className="mono text-[10px] text-stone-500 leading-relaxed">
            Demo logins:
            <div>· admin / admin123</div>
            <div>· manager1 / manager123</div>
            <div>· employee1 / employee123</div>
            <div>· sales1 / sales123</div>
          </div>
        </form>
      </div>
    </div>
  );
}
