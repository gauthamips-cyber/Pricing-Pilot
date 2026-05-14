import React from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import Chatbot from "./Chatbot.jsx";

const navTabs = [
  { to: "/", label: "Home", end: true },
  { to: "/portfolios", label: "Portfolios" },
  { to: "/compare", label: "Compare" },
  { to: "/requests", label: "Requests" },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900" style={{ fontFamily: "system-ui, -apple-system, 'Segoe UI', Arial, sans-serif" }}>
      <style>{`
        :root { --brand-red:#B11116; --brand-red-dark:#8C0D11; --brand-blue:#005B75; --brand-blue-dark:#003E50; --brand-orange:#F37021; }
        .mono { font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace; }
        .display { font-family: system-ui, -apple-system, 'Segoe UI', Arial, sans-serif; }
        .card { border: 1px solid var(--brand-blue); background: #fafaf9; }
        .card-flat { border: 1px solid #e7e5e4; background: #fff; }
        .pill { border: 1px solid var(--brand-blue); padding: 2px 8px; font-size: 11px; letter-spacing: 0.05em; text-transform: uppercase; }
        .brand-bar { height: 6px; background: linear-gradient(to right, var(--brand-red) 0%, var(--brand-red) 60%, var(--brand-blue) 60%, var(--brand-blue) 100%); }
        .text-brand-red { color: var(--brand-red); }
        .text-brand-blue { color: var(--brand-blue); }
        .bg-brand-red { background: var(--brand-red); }
        .bg-brand-blue { background: var(--brand-blue); }
        input[type=range] { accent-color: var(--brand-red); }
        .nav-tab { padding: 8px 14px; font-family: ui-monospace, Menlo, monospace; font-size: 11px; letter-spacing: 0.15em; text-transform: uppercase; border-bottom: 2px solid transparent; color: #57534e; }
        .nav-tab:hover { color: #1c1917; }
        .nav-tab.active { color: var(--brand-red); border-bottom-color: var(--brand-red); }
      `}</style>

      <div className="brand-bar" />
      <header className="border-b border-stone-300 bg-white">
        <div className="max-w-[1500px] mx-auto px-6 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <img src="/brand/ICICI Lombard Logo.jpg" alt="ICICI Lombard" className="h-10" />
            <div className="border-l border-stone-300 pl-4">
              <div className="mono text-[9px] uppercase tracking-[0.2em] text-stone-500">Underwriting · Pricing</div>
              <div className="display text-base font-extrabold leading-none">Pricing Studio</div>
            </div>
          </div>
          <nav className="flex items-center">
            {navTabs.map((t) => (
              <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => `nav-tab ${isActive ? "active" : ""}`}>
                {t.label}
              </NavLink>
            ))}
            {user?.role === "admin" && (
              <NavLink to="/admin/users" className={({ isActive }) => `nav-tab ${isActive ? "active" : ""}`}>
                Admin
              </NavLink>
            )}
          </nav>
          <div className="flex items-center gap-3">
            <div className="text-right hidden md:block">
              <div className="mono text-xs text-stone-900">{user?.name}</div>
              <div className="mono text-[10px] uppercase tracking-[0.15em] text-stone-500">{user?.role}</div>
            </div>
            <button
              onClick={() => {
                logout();
                navigate("/login");
              }}
              className="mono text-[11px] uppercase tracking-[0.15em] py-1.5 px-3 border border-stone-900 hover:bg-stone-900 hover:text-stone-50 transition"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1500px] mx-auto px-6 py-8">
        <Outlet />
      </main>

      <Chatbot />
    </div>
  );
}
