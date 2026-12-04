import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchActivities } from '../services/api';
import Loading from '../components/Loading';
import EmptyState from '../components/EmptyState';

const EVENT_LABELS = {
  All: 'All Event Types',
  risk_detected: 'Risk Detected',
  health_score_changed: 'Health Score Changed',
  ticket_identified: 'New Unresolved Ticket',
  ticket_resolved: 'Ticket Resolved',
  payment_overdue: 'Payment Overdue',
  retention_email_drafted: 'Retention Email Drafted',
  executive_review_proposed: 'Executive Review Proposed',
  executive_review_scheduled: 'Executive Review Scheduled',
  task_created: 'CSM Task Created',
  task_completed: 'CSM Task Completed',
  health_improved: 'Account Health Improved',
};

export default function ActivityCenter({ notify }) {
  const navigate = useNavigate();
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [eventType, setEventType] = useState('All');
  const [severity, setSeverity] = useState('All');

  useEffect(() => {
    setLoading(true);
    fetchActivities({ event_type: eventType, severity })
      .then((res) => setActivities(res.activities || []))
      .catch((err) => {
        notify?.({
          type: 'error',
          title: 'Activity Load Error',
          message: err?.response?.data?.error || 'Could not load activity timeline.',
        });
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventType, severity]);

  return (
    <div>
      <div className="riq-page-header">
        <div>
          <h1 className="riq-page-title">Activity Center</h1>
          <p className="riq-page-subtitle">
            Chronological audit log of detected risk signals, billing alerts, retention playbooks, and completed CSM actions.
          </p>
        </div>

        <div className="d-flex flex-wrap gap-2">
          <select
            className="riq-select"
            style={{ width: 'auto', minWidth: '190px' }}
            value={eventType}
            onChange={(e) => setEventType(e.target.value)}
          >
            {Object.entries(EVENT_LABELS).map(([k, label]) => (
              <option key={k} value={k}>{label}</option>
            ))}
          </select>

          <select
            className="riq-select"
            style={{ width: 'auto', minWidth: '140px' }}
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
          >
            <option value="All">All Severities</option>
            <option value="critical">Critical</option>
            <option value="warning">Warning</option>
            <option value="success">Positive / Completed</option>
            <option value="info">Informational</option>
          </select>
        </div>
      </div>

      <div className="riq-card">
        {loading ? (
          <Loading message="Loading activity timeline..." rows={5} />
        ) : activities.length === 0 ? (
          <EmptyState
            title="No matching activity entries"
            description="Adjust event type or severity filters, or trigger a playbook workflow."
            actionLabel="Reset Filters"
            onAction={() => {
              setEventType('All');
              setSeverity('All');
            }}
          />
        ) : (
          <div className="d-flex flex-column">
            {activities.map((act, idx) => {
              const sevColor =
                act.severity === 'critical'
                  ? 'var(--riq-critical)'
                  : act.severity === 'warning'
                  ? 'var(--riq-warning-text)'
                  : act.severity === 'success'
                  ? 'var(--riq-success)'
                  : 'var(--riq-primary)';
              return (
                <div
                  key={act.id}
                  className={`py-3 ${idx < activities.length - 1 ? 'border-bottom' : ''} d-flex flex-wrap justify-content-between align-items-start gap-2`}
                >
                  <div>
                    <div className="d-flex align-items-center gap-2">
                      <span className="fw-semibold" style={{ fontSize: '12px', color: sevColor }}>
                        {EVENT_LABELS[act.event_type] || act.event_type}
                      </span>
                      <span style={{ color: 'var(--riq-muted)' }}>·</span>
                      <span className="font-mono-num" style={{ fontSize: '12px', color: 'var(--riq-muted)' }}>
                        {act.created_at}
                      </span>
                    </div>
                    <div className="fw-semibold mt-1" style={{ fontSize: '14px', color: 'var(--riq-navy)' }}>
                      {act.title}
                    </div>
                    <div style={{ fontSize: '13px', color: 'var(--riq-text)' }}>
                      {act.description}
                    </div>
                  </div>
                  {act.account_id && (
                    <button
                      type="button"
                      className="riq-btn riq-btn-secondary riq-btn-sm"
                      onClick={() => navigate(`/accounts/${act.account_id}`)}
                    >
                      {act.company_name || 'View Account'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
