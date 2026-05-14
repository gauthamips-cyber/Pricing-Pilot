import React from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "./auth/AuthContext.jsx";
import LoginPage from "./auth/LoginPage.jsx";
import Layout from "./components/Layout.jsx";
import HomePage from "./pages/HomePage.jsx";
import PortfoliosListPage from "./pages/PortfoliosListPage.jsx";
import PortfolioPage from "./pages/PortfolioPage.jsx";
import ComparePage from "./pages/ComparePage.jsx";
import AdminUsersPage from "./pages/AdminUsersPage.jsx";
import RequestsPage from "./pages/RequestsPage.jsx";
import RequestDetailPage from "./pages/RequestDetailPage.jsx";
import NewRequestPage from "./pages/NewRequestPage.jsx";

function Gate({ children, role }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) {
    return <div className="min-h-screen flex items-center justify-center mono text-xs text-stone-500">Loading…</div>;
  }
  if (!user) return <Navigate to="/login" state={{ from: loc }} replace />;
  if (role && user.role !== role) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <Gate>
                <Layout />
              </Gate>
            }
          >
            <Route index element={<HomePage />} />
            <Route path="portfolios" element={<PortfoliosListPage />} />
            <Route path="portfolios/:id" element={<PortfolioPage />} />
            <Route path="compare" element={<ComparePage />} />
            <Route path="requests" element={<RequestsPage />} />
            <Route path="requests/new" element={<NewRequestPage />} />
            <Route path="requests/:id" element={<RequestDetailPage />} />
            <Route
              path="admin/users"
              element={
                <Gate role="admin">
                  <AdminUsersPage />
                </Gate>
              }
            />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
