import React, { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Topbar from './components/Topbar';
import Toast from './components/Toast';

import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Accounts from './pages/Accounts';
import AccountDetails from './pages/AccountDetails';
import RiskAnalysis from './pages/RiskAnalysis';
import RetentionPlaybooks from './pages/RetentionPlaybooks';
import WhatIfSimulator from './pages/WhatIfSimulator';
import MeetingBriefings from './pages/MeetingBriefings';
import ActivityCenter from './pages/ActivityCenter';
import Settings from './pages/Settings';

const DEFAULT_USER = {
  email: 'ananya.deshmukh@retainiq.in',
  name: 'Ananya Deshmukh',
  initials: 'AD',
  role: 'Lead Customer Success Manager',
};

function loadStoredUser() {
  try {
    const raw = localStorage.getItem('retainiq_user');
    if (raw === 'null') return null;
    if (!raw) return DEFAULT_USER;
    const parsed = JSON.parse(raw);
    if (parsed?.email === 'elena.rostova@retainiq.io') {
      localStorage.setItem('retainiq_user', JSON.stringify(DEFAULT_USER));
      return DEFAULT_USER;
    }
    return parsed;
  } catch {
    return DEFAULT_USER;
  }
}

function loadInitialTheme() {
  try {
    const saved = localStorage.getItem('retainiq_theme');
    if (saved === 'dark' || saved === 'light') return saved;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // fallback
  }
  return 'light';
}

export default function App() {
  const [user, setUser] = useState(loadStoredUser);
  const [theme, setTheme] = useState(loadInitialTheme);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('retainiq_theme', theme);
    } catch {
      // ignore storage failure
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const notify = useCallback(({ type = 'success', title, message }) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, type, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const handleLogin = (userData) => {
    localStorage.setItem('retainiq_user', JSON.stringify(userData));
    setUser(userData);
  };

  const handleLogout = () => {
    localStorage.setItem('retainiq_user', 'null');
    setUser(null);
  };

  return (
    <BrowserRouter>
      <Toast toasts={toasts} onDismiss={dismissToast} />
      <Routes>
        <Route
          path="/login"
          element={
            user ? (
              <Navigate to="/dashboard" replace />
            ) : (
              <Login onLogin={handleLogin} theme={theme} onToggleTheme={toggleTheme} />
            )
          }
        />

        <Route
          path="/*"
          element={
            !user ? (
              <Navigate to="/login" replace />
            ) : (
              <div className="riq-shell">
                <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
                <div className="riq-main-wrapper">
                  <Topbar
                    user={user}
                    theme={theme}
                    onToggleTheme={toggleTheme}
                    onLogout={handleLogout}
                    onToggleSidebar={() => setSidebarOpen((v) => !v)}
                  />
                  <main className="riq-content">
                    <Routes>
                      <Route path="/" element={<Navigate to="/dashboard" replace />} />
                      <Route path="/dashboard" element={<Dashboard notify={notify} />} />
                      <Route path="/accounts" element={<Accounts notify={notify} />} />
                      <Route path="/accounts/:accountId" element={<AccountDetails notify={notify} />} />
                      <Route path="/risk-analysis" element={<RiskAnalysis notify={notify} />} />
                      <Route path="/playbooks" element={<RetentionPlaybooks notify={notify} />} />
                      <Route path="/simulator" element={<WhatIfSimulator notify={notify} />} />
                      <Route path="/briefings" element={<MeetingBriefings notify={notify} />} />
                      <Route path="/activities" element={<ActivityCenter notify={notify} />} />
                      <Route
                        path="/settings"
                        element={<Settings notify={notify} theme={theme} onSetTheme={setTheme} />}
                      />
                      <Route path="*" element={<Navigate to="/dashboard" replace />} />
                    </Routes>
                  </main>
                </div>
              </div>
            )
          }
        />
      </Routes>
    </BrowserRouter>
  );
}
