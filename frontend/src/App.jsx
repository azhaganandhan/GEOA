import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { useEffect, useState } from "react";
import QuickInputsPage from "./pages/QuickInputsPage.jsx";
import QuickResultsPage from "./pages/QuickResultsPage.jsx";
import AdvancedInputsPage from "./pages/AdvancedInputsPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";

const STORAGE_KEY = "geoa-session-id";

function Layout({ children, sessionId }) {
  const navItems = [
    { to: "/", label: "Quick Inputs" },
    { to: "/quick-results", label: "Show Quick Results" },
    { to: "/advanced-inputs", label: "Advanced Inputs" },
    { to: "/dashboard", label: "Detailed Results / Summary" },
  ];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-top">
          <div>
            <p className="eyebrow">Green Energy Open Access</p>
            <h1>Demand Profile Tool</h1>
            <p className="sidebar-copy">
              Capture quick assumptions first, then override them with one uniform advanced slot profile when needed.
            </p>
          </div>

          <nav className="sidebar-nav" aria-label="Primary">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  isActive ? "sidebar-link sidebar-link-active" : "sidebar-link"
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="status-card">
          <span className="status-label">Session</span>
          <strong>{sessionId || "Not created yet"}</strong>
        </div>
      </aside>
      <main className="content">{children}</main>
    </div>
  );
}

export default function App() {
  const [sessionId, setSessionId] = useState(() => localStorage.getItem(STORAGE_KEY) || "");

  useEffect(() => {
    if (sessionId) {
      localStorage.setItem(STORAGE_KEY, sessionId);
      return;
    }
    localStorage.removeItem(STORAGE_KEY);
  }, [sessionId]);

  return (
    <Layout sessionId={sessionId}>
      <Routes>
        <Route path="/" element={<QuickInputsPage onSessionCreated={setSessionId} />} />
        <Route path="/quick-results" element={<QuickResultsPage sessionId={sessionId} />} />
        <Route path="/advanced-inputs" element={<AdvancedInputsPage sessionId={sessionId} />} />
        <Route path="/dashboard" element={<DashboardPage sessionId={sessionId} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}