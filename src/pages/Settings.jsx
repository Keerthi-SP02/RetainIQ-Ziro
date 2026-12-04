import React, { useEffect, useState } from 'react';
import { Save, RotateCcw, Sun, Moon } from 'lucide-react';
import { fetchSettings, updateSettings, resetDemoData } from '../services/api';
import ConfirmModal from '../components/ConfirmModal';
import Loading from '../components/Loading';

export default function Settings({ notify, theme, onSetTheme }) {
  const [settings, setSettings] = useState({
    low_risk_threshold: '75',
    medium_risk_threshold: '45',
    renewal_alert_window_days: '30',
    auto_generate_playbooks: 'true',
    csm_default_owner: 'Ananya Deshmukh',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    fetchSettings()
      .then((res) => {
        if (res.settings) setSettings((prev) => ({ ...prev, ...res.settings }));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSettings(settings);
      notify?.({
        type: 'success',
        title: 'Settings Saved',
        message: 'Scoring classification thresholds and agent preferences updated.',
      });
    } catch (err) {
      notify?.({
        type: 'error',
        title: 'Save Error',
        message: err?.response?.data?.error || 'Could not update settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmReset = async () => {
    setResetting(true);
    try {
      await resetDemoData();
      setShowResetModal(false);
      notify?.({
        type: 'success',
        title: 'Demo Data Reset',
        message: 'Restored all 16 B2B SaaS accounts, tasks, and activity logs to clean baseline.',
      });
    } catch (err) {
      notify?.({
        type: 'error',
        title: 'Reset Failed',
        message: err?.response?.data?.error || 'Could not reset demo data.',
      });
    } finally {
      setResetting(false);
    }
  };

  if (loading) {
    return <Loading message="Loading workspace configuration..." rows={4} />;
  }

  return (
    <div style={{ maxWidth: '820px' }}>
      <div className="riq-page-header">
        <div>
          <h1 className="riq-page-title">Settings</h1>
          <p className="riq-page-subtitle">
            Configure appearance theme, deterministic health scoring thresholds, agent preferences, and demo dataset state.
          </p>
        </div>
      </div>

      {/* Appearance / Theme Selection */}
      <div className="riq-card mb-3">
        <div className="riq-card-header">
          <div>
            <h2 className="riq-card-title">Interface Theme</h2>
            <p className="riq-card-subtitle">
              Choose between Light and Dark mode. Preference is saved automatically for this browser.
            </p>
          </div>
        </div>
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
          <div style={{ fontSize: '13px', color: 'var(--riq-text)' }}>
            Active mode: <strong>{theme === 'dark' ? 'Dark Theme' : 'Light Theme'}</strong>
          </div>
          <div className="riq-segmented">
            <button
              type="button"
              className={`riq-segmented-btn d-inline-flex align-items-center gap-2 ${theme === 'light' ? 'active' : ''}`}
              onClick={() => onSetTheme?.('light')}
            >
              <Sun size={14} />
              <span>Light</span>
            </button>
            <button
              type="button"
              className={`riq-segmented-btn d-inline-flex align-items-center gap-2 ${theme === 'dark' ? 'active' : ''}`}
              onClick={() => onSetTheme?.('dark')}
            >
              <Moon size={14} />
              <span>Dark</span>
            </button>
          </div>
        </div>
      </div>

      <form onSubmit={handleSave} className="riq-card mb-3">
        <div className="riq-card-header">
          <div>
            <h2 className="riq-card-title">Health Scoring &amp; Agent Thresholds</h2>
            <p className="riq-card-subtitle">
              Weighted model: Product Engagement (30) · Support (25) · CSAT (20) · Billing (15) · Renewal Readiness (10)
            </p>
          </div>
        </div>

        <div className="row g-3">
          <div className="col-md-6">
            <label className="form-label fw-semibold" style={{ fontSize: '12.5px' }}>
              Healthy (Low Risk) Minimum Score
            </label>
            <input
              type="number"
              min="50"
              max="95"
              className="riq-input font-mono-num"
              value={settings.low_risk_threshold}
              onChange={(e) => setSettings({ ...settings, low_risk_threshold: e.target.value })}
            />
          </div>
          <div className="col-md-6">
            <label className="form-label fw-semibold" style={{ fontSize: '12.5px' }}>
              Medium Risk Minimum Score
            </label>
            <input
              type="number"
              min="20"
              max="70"
              className="riq-input font-mono-num"
              value={settings.medium_risk_threshold}
              onChange={(e) => setSettings({ ...settings, medium_risk_threshold: e.target.value })}
            />
          </div>
          <div className="col-md-6">
            <label className="form-label fw-semibold" style={{ fontSize: '12.5px' }}>
              Renewal Alert Window (Days)
            </label>
            <input
              type="number"
              min="7"
              max="90"
              className="riq-input font-mono-num"
              value={settings.renewal_alert_window_days}
              onChange={(e) => setSettings({ ...settings, renewal_alert_window_days: e.target.value })}
            />
          </div>
          <div className="col-md-6">
            <label className="form-label fw-semibold" style={{ fontSize: '12.5px' }}>
              Default Escalation Owner
            </label>
            <input
              type="text"
              className="riq-input"
              value={settings.csm_default_owner}
              onChange={(e) => setSettings({ ...settings, csm_default_owner: e.target.value })}
            />
          </div>
          <div className="col-12">
            <div className="form-check">
              <input
                id="auto-playbooks"
                type="checkbox"
                className="form-check-input"
                checked={settings.auto_generate_playbooks === 'true'}
                onChange={(e) => setSettings({ ...settings, auto_generate_playbooks: e.target.checked ? 'true' : 'false' })}
              />
              <label htmlFor="auto-playbooks" className="form-check-label" style={{ fontSize: '13px' }}>
                Flag Critical Risk accounts automatically for Retention Playbook generation
              </label>
            </div>
          </div>
        </div>

        <div className="mt-4 pt-3 border-top d-flex justify-content-end">
          <button type="submit" className="riq-btn riq-btn-primary btn-sm" disabled={saving}>
            <Save size={14} />
            <span>{saving ? 'Saving...' : 'Save Configuration'}</span>
          </button>
        </div>
      </form>

      <div className="riq-card">
        <div className="riq-card-header">
          <div>
            <h2 className="riq-card-title">Demo Environment Controls</h2>
            <p className="riq-card-subtitle">
              Reset SQLite database records back to the 16 seeded B2B SaaS demonstration accounts.
            </p>
          </div>
        </div>
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
          <div style={{ fontSize: '13px', color: 'var(--riq-text)', maxWidth: '520px' }}>
            Restores NovaTech Solutions, CloudSphere, Apex Analytics, and all 13 companion accounts, clearing custom drafts, scheduled reviews, and completed tasks.
          </div>
          <button
            type="button"
            className="riq-btn riq-btn-danger riq-btn-sm"
            disabled={resetting}
            onClick={() => setShowResetModal(true)}
          >
            <RotateCcw size={14} />
            <span>Reset Demo Data</span>
          </button>
        </div>
      </div>

      <ConfirmModal
        open={showResetModal}
        title="Reset RetainIQ Demo Data?"
        message="This will restore all 16 B2B SaaS accounts, tasks, drafts, and activity logs to the initial demonstration baseline."
        confirmLabel={resetting ? 'Resetting...' : 'Reset Demo Data'}
        danger
        onConfirm={handleConfirmReset}
        onCancel={() => setShowResetModal(false)}
      />
    </div>
  );
}
