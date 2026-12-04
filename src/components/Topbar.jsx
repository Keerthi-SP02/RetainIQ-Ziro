import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Bell,
  Menu,
  ChevronDown,
  LogOut,
  Settings as SettingsIcon,
  Calendar,
  ArrowUpRight,
  Sun,
  Moon,
} from 'lucide-react';
import { fetchAccounts, fetchActivities } from '../services/api';
import RiskBadge from './RiskBadge';

export default function Topbar({ user, theme, onToggleTheme, onLogout, onToggleSidebar }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [accountsCache, setAccountsCache] = useState([]);
  const [showSearch, setShowSearch] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [alerts, setAlerts] = useState([]);

  const searchRef = useRef(null);
  const notifRef = useRef(null);
  const userRef = useRef(null);

  useEffect(() => {
    let active = true;
    Promise.all([fetchAccounts(), fetchActivities()])
      .then(([accData, actData]) => {
        if (!active) return;
        setAccountsCache(accData.accounts || []);
        setAlerts((actData.activities || []).slice(0, 6));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setShowSearch(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setShowNotifications(false);
      }
      if (userRef.current && !userRef.current.contains(e.target)) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredAccounts = query.trim()
    ? accountsCache.filter((a) => {
        const q = query.toLowerCase();
        return (
          a.company_name.toLowerCase().includes(q) ||
          a.industry.toLowerCase().includes(q) ||
          a.csm_name.toLowerCase().includes(q) ||
          a.account_code.toLowerCase().includes(q)
        );
      })
    : accountsCache.slice(0, 6);

  const formattedDate = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const criticalAlertCount = alerts.filter((a) => a.severity === 'critical').length;

  return (
    <header className="riq-topbar">
      <div className="d-flex align-items-center gap-3 flex-grow-1" style={{ minWidth: 0 }}>
        <button
          type="button"
          className="riq-btn riq-btn-secondary riq-btn-sm d-lg-none px-2"
          onClick={onToggleSidebar}
          aria-label="Open navigation menu"
        >
          <Menu size={17} />
        </button>

        <div className="d-lg-none fw-bold" style={{ color: 'var(--riq-navy)', fontFamily: 'var(--riq-font-display)' }}>
          RetainIQ
        </div>

        <div className="riq-topbar-search d-none d-sm-block" ref={searchRef}>
          <Search size={15} className="riq-topbar-search-icon" />
          <input
            type="text"
            value={query}
            onFocus={() => setShowSearch(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setShowSearch(true);
            }}
            placeholder="Search accounts, CSMs, or industries..."
            aria-label="Global account search"
          />
          {showSearch && (
            <div className="riq-search-dropdown">
              <div className="px-3 py-2 border-bottom text-muted" style={{ fontSize: '11.5px', fontWeight: 600 }}>
                {query.trim() ? `Matching Accounts (${filteredAccounts.length})` : 'Quick Jump to Accounts'}
              </div>
              {filteredAccounts.length === 0 ? (
                <div className="p-3 text-muted" style={{ fontSize: '13px' }}>
                  No accounts match &ldquo;{query}&rdquo;.
                </div>
              ) : (
                filteredAccounts.slice(0, 8).map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    className="riq-menu-item border-bottom px-3 py-2 d-flex align-items-center justify-content-between"
                    onClick={() => {
                      setShowSearch(false);
                      setQuery('');
                      navigate(`/accounts/${acc.id}`);
                    }}
                  >
                    <div>
                      <div className="fw-semibold" style={{ fontSize: '13px', color: 'var(--riq-navy)' }}>
                        {acc.company_name}
                      </div>
                      <div style={{ fontSize: '11.5px', color: 'var(--riq-muted)' }}>
                        {acc.csm_name} · Score {acc.health_score}/100
                      </div>
                    </div>
                    <RiskBadge level={acc.risk_level} />
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      <div className="d-flex align-items-center gap-2 flex-shrink-0">
        <div className="d-none d-md-flex align-items-center gap-2 text-muted me-2" style={{ fontSize: '12.5px', whiteSpace: 'nowrap' }}>
          <Calendar size={14} />
          <span>{formattedDate}</span>
        </div>

        {/* Light / Dark Theme Toggle */}
        <button
          type="button"
          className="riq-btn riq-btn-secondary riq-btn-sm px-2"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          title={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        {/* Notifications Popover */}
        <div className="position-relative" ref={notifRef}>
          <button
            type="button"
            className="riq-btn riq-btn-secondary riq-btn-sm position-relative px-2"
            onClick={() => setShowNotifications((v) => !v)}
            aria-label="View risk alerts"
          >
            <Bell size={16} />
            {criticalAlertCount > 0 && (
              <span className="font-mono-num" style={{ fontSize: '11px', color: 'var(--riq-critical)', fontWeight: 700 }}>
                {criticalAlertCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="riq-popover">
              <div className="px-3 py-2 border-bottom d-flex align-items-center justify-content-between">
                <span className="fw-semibold" style={{ fontSize: '13px', color: 'var(--riq-navy)' }}>
                  Recent Signal Alerts
                </span>
                <button
                  type="button"
                  className="btn btn-link btn-sm p-0 text-decoration-none"
                  style={{ fontSize: '12px', color: 'var(--riq-primary)' }}
                  onClick={() => {
                    setShowNotifications(false);
                    navigate('/activities');
                  }}
                >
                  View all <ArrowUpRight size={12} />
                </button>
              </div>
              <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
                {alerts.length === 0 ? (
                  <div className="p-3 text-muted" style={{ fontSize: '12.5px' }}>No recent alerts.</div>
                ) : (
                  alerts.map((al) => (
                    <div
                      key={al.id}
                      className="px-3 py-2 border-bottom riq-menu-item"
                      style={{ cursor: al.account_id ? 'pointer' : 'default' }}
                      onClick={() => {
                        if (al.account_id) {
                          setShowNotifications(false);
                          navigate(`/accounts/${al.account_id}`);
                        }
                      }}
                    >
                      <div className="fw-semibold" style={{ fontSize: '12.5px', color: 'var(--riq-navy)' }}>
                        {al.title}
                      </div>
                      <div style={{ fontSize: '11.5px', color: 'var(--riq-muted)' }}>
                        {al.company_name || 'Portfolio'} · {al.created_at}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile Menu */}
        <div className="position-relative" ref={userRef}>
          <button
            type="button"
            className="riq-btn riq-btn-secondary riq-btn-sm d-flex align-items-center gap-2"
            onClick={() => setShowUserMenu((v) => !v)}
          >
            <span
              className="d-inline-flex align-items-center justify-content-center fw-bold text-white"
              style={{
                width: '22px',
                height: '22px',
                borderRadius: '5px',
                backgroundColor: 'var(--riq-primary)',
                fontSize: '11px',
              }}
            >
              {user?.initials || 'AD'}
            </span>
            <span className="d-none d-md-inline">{user?.name || 'Ananya Deshmukh'}</span>
            <ChevronDown size={14} />
          </button>

          {showUserMenu && (
            <div className="riq-popover" style={{ width: '220px' }}>
              <div className="px-3 py-2 border-bottom">
                <div className="fw-semibold" style={{ fontSize: '13px', color: 'var(--riq-navy)' }}>
                  {user?.name || 'Ananya Deshmukh'}
                </div>
                <div style={{ fontSize: '11.5px', color: 'var(--riq-muted)' }}>
                  {user?.role || 'Lead Customer Success Manager'}
                </div>
              </div>
              <button
                type="button"
                className="riq-menu-item px-3 py-2 d-flex align-items-center gap-2"
                style={{ fontSize: '13px' }}
                onClick={() => {
                  setShowUserMenu(false);
                  navigate('/settings');
                }}
              >
                <SettingsIcon size={14} />
                <span>Workspace Settings</span>
              </button>
              <button
                type="button"
                className="riq-menu-item border-top px-3 py-2 d-flex align-items-center gap-2"
                style={{ fontSize: '13px', color: 'var(--riq-critical)' }}
                onClick={() => {
                  setShowUserMenu(false);
                  onLogout();
                }}
              >
                <LogOut size={14} />
                <span>Sign out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
