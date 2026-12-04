import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  ShieldAlert,
  ClipboardCheck,
  SlidersHorizontal,
  FileText,
  Activity,
  Settings,
  X,
} from 'lucide-react';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, section: 'Intelligence' },
  { to: '/accounts', label: 'Customer Accounts', icon: Building2, section: 'Intelligence' },
  { to: '/risk-analysis', label: 'Risk Analysis', icon: ShieldAlert, section: 'Intelligence' },
  { to: '/playbooks', label: 'Retention Playbooks', icon: ClipboardCheck, section: 'Workflows' },
  { to: '/simulator', label: 'What-If Simulator', icon: SlidersHorizontal, section: 'Workflows' },
  { to: '/briefings', label: 'Meeting Briefings', icon: FileText, section: 'Workflows' },
  { to: '/activities', label: 'Activity Center', icon: Activity, section: 'Workspace' },
  { to: '/settings', label: 'Settings', icon: Settings, section: 'Workspace' },
];

export default function Sidebar({ isOpen, onClose }) {
  const sections = ['Intelligence', 'Workflows', 'Workspace'];

  return (
    <>
      {isOpen && <div className="riq-sidebar-backdrop d-lg-none" onClick={onClose} />}
      <aside className={`riq-sidebar ${isOpen ? 'open' : ''}`} aria-label="Primary Navigation">
        <div className="riq-sidebar-brand d-flex align-items-start justify-content-between">
          <div>
            <div className="riq-wordmark">RetainIQ</div>
            <div className="riq-wordmark-sub">Spot the Signals. Save the Relationships.</div>
          </div>
          <button
            type="button"
            className="btn btn-sm text-light d-lg-none p-1 border-0"
            onClick={onClose}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="riq-nav-list">
          {sections.map((section) => (
            <React.Fragment key={section}>
              <div className="riq-nav-section-label">{section}</div>
              {NAV_ITEMS.filter((item) => item.section === section).map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={onClose}
                    className={({ isActive }) => `riq-nav-link ${isActive ? 'active' : ''}`}
                  >
                    <Icon size={16} strokeWidth={1.9} />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </React.Fragment>
          ))}
        </nav>

        <div className="riq-sidebar-footer">
          <div className="fw-semibold text-white">Customer Success Ops</div>
          <div style={{ fontSize: '11.5px', color: '#8FA3BC' }}>
            Explainable Signal Engine
          </div>
        </div>
      </aside>
    </>
  );
}
