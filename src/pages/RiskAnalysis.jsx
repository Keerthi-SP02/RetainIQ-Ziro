import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { fetchRiskAnalysis } from '../services/api';
import { formatINR } from '../services/formatters';
import StatCard from '../components/StatCard';
import RiskBadge from '../components/RiskBadge';
import HealthScore from '../components/HealthScore';
import Loading from '../components/Loading';
import EmptyState from '../components/EmptyState';

export default function RiskAnalysis({ notify }) {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cohort, setCohort] = useState('all');
  const [riskFilter, setRiskFilter] = useState('All');

  useEffect(() => {
    setLoading(true);
    fetchRiskAnalysis()
      .then((res) => setData(res))
      .catch((err) => {
        notify?.({
          type: 'error',
          title: 'Risk Analysis Error',
          message: err?.response?.data?.error || 'Could not load risk cohort data.',
        });
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) {
    return <Loading message="Aggregating portfolio churn risk cohorts..." rows={6} />;
  }

  const dist = data?.distribution || { Low: 0, Medium: 0, Critical: 0 };
  const cohorts = data?.cohorts || {};

  let rows = data?.accounts || [];
  if (cohort === 'declining') rows = cohorts.declining_engagement || [];
  else if (cohort === 'overdue') rows = cohorts.overdue_invoices || [];
  else if (cohort === 'critical_bugs') rows = cohorts.unresolved_critical_bugs || [];
  else if (cohort === 'renewing') rows = cohorts.renewing_in_30_days || [];

  if (riskFilter !== 'All') {
    rows = rows.filter((r) => r.risk_level === riskFilter);
  }

  return (
    <div>
      <div className="riq-page-header">
        <div>
          <h1 className="riq-page-title">Churn Risk Analysis</h1>
          <p className="riq-page-subtitle">
            Cohort breakdown of declining engagement, overdue billing, unresolved critical bugs, and near-term renewals with account-level causal explanations.
          </p>
        </div>
      </div>

      <div className="row g-3 mb-3">
        <div className="col-6 col-md-3">
          <StatCard label="Critical Risk Tier" value={dist.Critical} deltaText="Immediate playbook required" trend="bad" accentColor="var(--riq-critical)" />
        </div>
        <div className="col-6 col-md-3">
          <StatCard label="Medium Risk Tier" value={dist.Medium} deltaText="Proactive CSM intervention" trend="neutral" accentColor="var(--riq-warning-text)" />
        </div>
        <div className="col-6 col-md-3">
          <StatCard label="Declining Usage (≥10%)" value={(cohorts.declining_engagement || []).length} deltaText="4-week login drop" trend="bad" />
        </div>
        <div className="col-6 col-md-3">
          <StatCard label="Overdue Invoices" value={(cohorts.overdue_invoices || []).length} deltaText="Active billing friction" trend="bad" />
        </div>
      </div>

      {/* Cohort Segmented Filter */}
      <div className="riq-card mb-3">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div className="riq-segmented flex-wrap">
            <button type="button" className={`riq-segmented-btn ${cohort === 'all' ? 'active' : ''}`} onClick={() => setCohort('all')}>
              All Accounts ({(data?.accounts || []).length})
            </button>
            <button type="button" className={`riq-segmented-btn ${cohort === 'declining' ? 'active' : ''}`} onClick={() => setCohort('declining')}>
              Declining Engagement ({(cohorts.declining_engagement || []).length})
            </button>
            <button type="button" className={`riq-segmented-btn ${cohort === 'critical_bugs' ? 'active' : ''}`} onClick={() => setCohort('critical_bugs')}>
              Critical Bugs ({(cohorts.unresolved_critical_bugs || []).length})
            </button>
            <button type="button" className={`riq-segmented-btn ${cohort === 'overdue' ? 'active' : ''}`} onClick={() => setCohort('overdue')}>
              Overdue Billing ({(cohorts.overdue_invoices || []).length})
            </button>
            <button type="button" className={`riq-segmented-btn ${cohort === 'renewing' ? 'active' : ''}`} onClick={() => setCohort('renewing')}>
              Renewing ≤ 30d ({(cohorts.renewing_in_30_days || []).length})
            </button>
          </div>

          <select
            className="riq-select"
            style={{ width: 'auto', minWidth: '150px' }}
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value)}
          >
            <option value="All">All Classifications</option>
            <option value="Critical">Critical Only</option>
            <option value="Medium">Medium Only</option>
            <option value="Low">Low Only</option>
          </select>
        </div>
      </div>

      <div className="riq-card">
        {rows.length === 0 ? (
          <EmptyState
            title="No accounts in this risk cohort"
            description="Select another cohort tab or reset the classification filter."
            actionLabel="Show All Accounts"
            onAction={() => {
              setCohort('all');
              setRiskFilter('All');
            }}
          />
        ) : (
          <div className="riq-table-wrap">
            <table className="riq-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Risk Level</th>
                  <th>Health</th>
                  <th className="num">Churn Prob.</th>
                  <th>Primary Risk Explanation</th>
                  <th className="num">Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((acc) => (
                  <tr key={acc.id} className="clickable" onClick={() => navigate(`/accounts/${acc.id}`)}>
                    <td>
                      <div className="fw-semibold" style={{ color: 'var(--riq-navy)' }}>{acc.company_name}</div>
                      <div style={{ fontSize: '11.5px', color: 'var(--riq-muted)' }}>
                        {formatINR(acc.acv)} ACV · Renews in {Math.max(0, acc.days_to_renewal)}d
                      </div>
                    </td>
                    <td><RiskBadge level={acc.risk_level} /></td>
                    <td><HealthScore score={acc.health_score} /></td>
                    <td className="num font-mono-num fw-semibold">{acc.churn_probability}%</td>
                    <td style={{ maxWidth: '420px' }}>
                      <div className="fw-semibold" style={{ fontSize: '12.5px', color: 'var(--riq-navy)' }}>
                        {acc.primary_root_cause}
                      </div>
                      <div style={{ fontSize: '11.5px', color: 'var(--riq-muted)' }}>
                        Usage {acc.engagement_change_pct > 0 ? '+' : ''}{acc.engagement_change_pct}% · {acc.open_tickets} open ticket(s) · CSAT {Number(acc.latest_csat).toFixed(1)}/5.0
                        {acc.days_overdue > 0 ? ` · ${acc.days_overdue}d overdue` : ''}
                      </div>
                    </td>
                    <td className="num">
                      <button
                        type="button"
                        className="riq-btn riq-btn-secondary riq-btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/accounts/${acc.id}`);
                        }}
                      >
                        <span>Open</span>
                        <ArrowRight size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
