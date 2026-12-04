import React, { useState } from 'react';
import { ArrowRight, ShieldCheck, BarChart3, Workflow, Sun, Moon } from 'lucide-react';

export default function Login({ onLogin, theme, onToggleTheme }) {
  const [email, setEmail] = useState('ananya.deshmukh@retainiq.in');
  const [password, setPassword] = useState('••••••••••••');
  const [role, setRole] = useState('Lead Customer Success Manager');

  const handleSubmit = (e) => {
    e.preventDefault();
    const localName = email.split('@')[0].replace(/[._]/g, ' ');
    const displayName = localName
      .split(' ')
      .filter(Boolean)
      .map((w) => w[0].toUpperCase() + w.slice(1))
      .join(' ') || 'Ananya Deshmukh';
    const initials = displayName
      .split(' ')
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase();

    onLogin({
      email,
      name: displayName,
      initials,
      role,
    });
  };

  return (
    <div
      className="min-vh-100 d-flex flex-column align-items-center justify-content-center p-3 position-relative"
      style={{ backgroundColor: 'var(--riq-bg)' }}
    >
      <div className="position-absolute top-0 end-0 p-3">
        <button
          type="button"
          className="riq-btn riq-btn-secondary riq-btn-sm"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
        >
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          <span>{theme === 'dark' ? 'Light Theme' : 'Dark Theme'}</span>
        </button>
      </div>

      <div
        className="w-100 border rounded-3 overflow-hidden"
        style={{
          maxWidth: '940px',
          borderColor: 'var(--riq-border)',
          backgroundColor: 'var(--riq-card)',
        }}
      >
        <div className="row g-0 align-items-stretch">
          <div
            className="col-lg-6 p-4 p-lg-5 d-flex flex-column justify-content-between text-white"
            style={{ backgroundColor: 'var(--riq-sidebar-bg)' }}
          >
            <div>
              <div className="riq-wordmark mb-1" style={{ fontSize: '24px' }}>
                RetainIQ
              </div>
              <div style={{ fontSize: '13.5px', color: '#9FB1C7' }}>
                Spot the Signals. Save the Relationships.
              </div>
            </div>

            <div className="my-4">
              <h2 className="text-white fw-bold mb-3" style={{ fontSize: '24px', lineHeight: 1.3 }}>
                Explainable Customer Churn Intelligence for B2B SaaS
              </h2>
              <p style={{ fontSize: '13.5px', color: '#CBD5E1', lineHeight: 1.6 }}>
                Aggregate product engagement, support ticket aging, CSAT shifts, billing friction, and renewal proximity into deterministic retention playbooks.
              </p>

              <div className="d-flex flex-column gap-3 mt-4">
                <div className="d-flex align-items-start gap-2">
                  <BarChart3 size={17} className="mt-1 flex-shrink-0" style={{ color: '#93C5FD' }} />
                  <div style={{ fontSize: '13px', color: '#E2E8F0' }}>
                    Weighted 100-point scoring engine with transparent signal breakdowns
                  </div>
                </div>
                <div className="d-flex align-items-start gap-2">
                  <ShieldCheck size={17} className="mt-1 flex-shrink-0" style={{ color: '#6EE7B7' }} />
                  <div style={{ fontSize: '13px', color: '#E2E8F0' }}>
                    Rule-based root-cause diagnosis grounded in observed telemetry
                  </div>
                </div>
                <div className="d-flex align-items-start gap-2">
                  <Workflow size={17} className="mt-1 flex-shrink-0" style={{ color: '#FCD34D' }} />
                  <div style={{ fontSize: '13px', color: '#E2E8F0' }}>
                    Automated playbooks, What-If bug resolution simulator, and CSM briefings
                  </div>
                </div>
              </div>
            </div>

            <div style={{ fontSize: '12px', color: '#8FA3BC' }}>
              Workspace Demo · 16 B2B SaaS Accounts Pre-Loaded
            </div>
          </div>

          <div className="col-lg-6 p-4 p-lg-5 d-flex flex-column justify-content-center">
            <h3 className="fw-bold mb-1" style={{ fontSize: '20px', color: 'var(--riq-navy)' }}>
              Sign in to workspace
            </h3>
            <p className="text-muted mb-4" style={{ fontSize: '13px' }}>
              Enter your Customer Success credentials to open the portfolio intelligence console.
            </p>

            <form onSubmit={handleSubmit} className="d-flex flex-column gap-3">
              <div>
                <label className="form-label fw-semibold" style={{ fontSize: '12.5px' }}>
                  Work Email
                </label>
                <input
                  type="email"
                  required
                  className="riq-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div>
                <label className="form-label fw-semibold" style={{ fontSize: '12.5px' }}>
                  Password
                </label>
                <input
                  type="password"
                  required
                  className="riq-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <div>
                <label className="form-label fw-semibold" style={{ fontSize: '12.5px' }}>
                  Workspace Role
                </label>
                <select className="riq-select" value={role} onChange={(e) => setRole(e.target.value)}>
                  <option value="Lead Customer Success Manager">Lead Customer Success Manager</option>
                  <option value="VP of Customer Success">VP of Customer Success</option>
                  <option value="Revenue Operations Analyst">Revenue Operations Analyst</option>
                </select>
              </div>

              <button type="submit" className="riq-btn riq-btn-primary w-100 mt-2 py-2">
                <span>Sign in to RetainIQ</span>
                <ArrowRight size={15} />
              </button>
            </form>

            <div className="mt-4 pt-3 border-top text-muted" style={{ fontSize: '12px' }}>
              Suggested demo walkthrough: Inspect <strong>NovaTech Solutions</strong> from Critical Risk through Retention Playbook and What-If Simulator.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
