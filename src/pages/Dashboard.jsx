import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { fetchDashboard } from '../services/api';
import { formatINRCompact } from '../services/formatters';
import StatCard from '../components/StatCard';
import RiskBadge from '../components/RiskBadge';
import HealthScore from '../components/HealthScore';
import DataTable from '../components/DataTable';
import Loading from '../components/Loading';
import EmptyState from '../components/EmptyState';
import {
  HealthDistributionDonut,
  WeeklyEngagementLineChart,
  ChurnRiskBarChart,
  RevenueAtRiskBarChart,
} from '../components/Charts';

export default function Dashboard({ notify }) {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    risk_level: 'All',
    renewal_period: 'All',
    segment: 'All',
  });

  const loadDashboard = async (activeFilters = filters) => {
    setLoading(true);
    try {
      const res = await fetchDashboard(activeFilters);
      setData(res);
    } catch (err) {
      notify?.({
        type: 'error',
        title: 'Dashboard Load Error',
        message: err?.response?.data?.error || 'Could not load portfolio dashboard metrics.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard(filters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.risk_level, filters.renewal_period, filters.segment]);

  if (loading && !data) {
    return <Loading message="Calculating portfolio health and churn signals..." rows={6} />;
  }

  const summary = data?.summary || {};
  const charts = data?.charts || {};
  const activities = data?.recent_activities || [];
  const tableRows = data?.critical_accounts_table || [];
  const segments = data?.available_segments || ['Enterprise', 'Mid-Market', 'SMB'];

  const tableColumns = [
    {
      key: 'company_name',
      label: 'Customer Name',
      render: (row) => (
        <div>
          <div className="fw-semibold" style={{ color: 'var(--riq-navy)' }}>{row.company_name}</div>
          <div style={{ fontSize: '11.5px', color: 'var(--riq-muted)' }}>
            {row.csm_name} · {row.segment}
          </div>
        </div>
      ),
    },
    {
      key: 'health_score',
      label: 'Health Score',
      render: (row) => <HealthScore score={row.health_score} />,
    },
    {
      key: 'churn_probability',
      label: 'Churn Prob.',
      align: 'right',
      render: (row) => <span className="font-mono-num fw-semibold">{row.churn_probability}%</span>,
    },
    {
      key: 'open_tickets',
      label: 'Open Tickets',
      align: 'right',
      render: (row) => (
        <span className="font-mono-num">
          {row.open_tickets}
          {row.critical_bugs > 0 && (
            <span style={{ color: 'var(--riq-critical)', fontSize: '11.5px' }}> ({row.critical_bugs} crit)</span>
          )}
        </span>
      ),
    },
    {
      key: 'payment_status',
      label: 'Payment Status',
      render: (row) => (
        <span style={{ color: row.days_overdue > 0 ? 'var(--riq-critical)' : 'var(--riq-text)', fontWeight: row.days_overdue > 0 ? 600 : 400 }}>
          {row.days_overdue > 0 ? `Overdue (${row.days_overdue}d)` : row.payment_status}
        </span>
      ),
    },
    {
      key: 'renewal_date',
      label: 'Renewal Date',
      render: (row) => (
        <div>
          <div className="font-mono-num" style={{ fontSize: '12.5px' }}>{row.renewal_date}</div>
          <div style={{ fontSize: '11.5px', color: row.days_to_renewal <= 30 ? 'var(--riq-warning)' : 'var(--riq-muted)' }}>
            in {Math.max(0, row.days_to_renewal)} days
          </div>
        </div>
      ),
    },
    {
      key: 'risk_level',
      label: 'Risk Level',
      render: (row) => <RiskBadge level={row.risk_level} />,
    },
    {
      key: 'action',
      label: 'Action',
      align: 'right',
      render: (row) => (
        <button
          type="button"
          className="riq-btn riq-btn-secondary riq-btn-sm"
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/accounts/${row.id}`);
          }}
        >
          <span>Inspect</span>
          <ArrowRight size={13} />
        </button>
      ),
    },
  ];

  return (
    <div>
      <div className="riq-page-header">
        <div>
          <h1 className="riq-page-title">Portfolio Churn Intelligence</h1>
          <p className="riq-page-subtitle">
            Explainable health monitoring, engagement velocity, and renewal exposure across active B2B accounts.
          </p>
        </div>

        <div className="d-flex flex-wrap align-items-center gap-2">
          <select
            className="riq-select"
            style={{ width: 'auto', minWidth: '140px' }}
            value={filters.risk_level}
            onChange={(e) => setFilters({ ...filters, risk_level: e.target.value })}
            aria-label="Filter by risk level"
          >
            <option value="All">All Risk Levels</option>
            <option value="Critical">Critical Risk</option>
            <option value="Medium">Medium Risk</option>
            <option value="Low">Low Risk</option>
          </select>

          <select
            className="riq-select"
            style={{ width: 'auto', minWidth: '150px' }}
            value={filters.renewal_period}
            onChange={(e) => setFilters({ ...filters, renewal_period: e.target.value })}
            aria-label="Filter by renewal period"
          >
            <option value="All">All Renewal Windows</option>
            <option value="30">Renewing ≤ 30 Days</option>
            <option value="60">Renewing ≤ 60 Days</option>
            <option value="90">Renewing ≤ 90 Days</option>
          </select>

          <select
            className="riq-select"
            style={{ width: 'auto', minWidth: '140px' }}
            value={filters.segment}
            onChange={(e) => setFilters({ ...filters, segment: e.target.value })}
            aria-label="Filter by segment"
          >
            <option value="All">All Segments</option>
            {segments.map((seg) => (
              <option key={seg} value={seg}>{seg}</option>
            ))}
          </select>

          <button
            type="button"
            className="riq-btn riq-btn-secondary riq-btn-sm"
            onClick={() => loadDashboard(filters)}
            title="Refresh dashboard"
          >
            <RefreshCw size={14} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* 6 Executive KPI Summary Cards */}
      <div className="riq-kpi-grid">
        <StatCard
          label="Total Customer Accounts"
          value={summary.total_accounts ?? 0}
          deltaText="Active B2B portfolio"
          trend="neutral"
        />
        <StatCard
          label="Healthy Accounts"
          value={summary.healthy_accounts ?? 0}
          deltaText={`${summary.healthy_delta >= 0 ? '+' : ''}${summary.healthy_delta ?? 0} vs prior cycle`}
          trend={summary.healthy_delta >= 0 ? 'good' : 'bad'}
          accentColor="var(--riq-success)"
        />
        <StatCard
          label="Medium Risk Accounts"
          value={summary.medium_risk_accounts ?? 0}
          deltaText={`${summary.medium_delta >= 0 ? '+' : ''}${summary.medium_delta ?? 0} vs prior cycle`}
          trend={summary.medium_delta <= 0 ? 'good' : 'bad'}
          accentColor="var(--riq-warning-text)"
        />
        <StatCard
          label="Critical Risk Accounts"
          value={summary.critical_risk_accounts ?? 0}
          deltaText={`${summary.critical_delta >= 0 ? '+' : ''}${summary.critical_delta ?? 0} vs prior cycle`}
          trend={summary.critical_delta <= 0 ? 'good' : 'bad'}
          accentColor="var(--riq-critical)"
        />
        <StatCard
          label="Renewing in 30 Days"
          value={summary.renewing_in_30_days ?? 0}
          deltaText="Near-term renewals"
          trend="neutral"
        />
        <StatCard
          label="Potential Revenue at Risk"
          value={formatINRCompact(summary.potential_revenue_at_risk || 0)}
          deltaText={`${formatINRCompact(summary.critical_revenue_at_risk || 0)} in Critical ACV`}
          trend="bad"
          accentColor="var(--riq-navy)"
        />
      </div>

      {/* Dashboard Charts (A, B, C, D) */}
      <div className="riq-charts-grid">
        <div className="riq-card">
          <div className="riq-card-header">
            <div>
              <h2 className="riq-card-title">Customer Health Distribution</h2>
              <p className="riq-card-subtitle">Portfolio breakdown across Low, Medium, and Critical risk tiers</p>
            </div>
          </div>
          <div className="row align-items-center">
            <div className="col-sm-7">
              <HealthDistributionDonut data={charts.health_distribution || []} />
            </div>
            <div className="col-sm-5 d-flex flex-column gap-3">
              {(charts.health_distribution || []).map((item) => (
                <div key={item.name} className="d-flex align-items-center justify-content-between pb-2 border-bottom">
                  <div className="d-flex align-items-center gap-2">
                    <span
                      style={{
                        width: '10px',
                        height: '10px',
                        borderRadius: '2px',
                        backgroundColor: item.color,
                        display: 'inline-block',
                      }}
                    />
                    <span style={{ fontSize: '13px', fontWeight: 500 }}>{item.name}</span>
                  </div>
                  <span className="font-mono-num fw-bold">{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="riq-card">
          <div className="riq-card-header">
            <div>
              <h2 className="riq-card-title">Weekly Engagement Trends</h2>
              <p className="riq-card-subtitle">Average weekly account login activity across the last 8 weeks</p>
            </div>
          </div>
          <WeeklyEngagementLineChart data={charts.weekly_engagement_trends || []} />
        </div>

        <div className="riq-card">
          <div className="riq-card-header">
            <div>
              <h2 className="riq-card-title">Churn Risk by Customer</h2>
              <p className="riq-card-subtitle">Simulated heuristic churn probability across highest-risk accounts</p>
            </div>
          </div>
          <ChurnRiskBarChart data={charts.churn_risk_by_customer || []} />
        </div>

        <div className="riq-card">
          <div className="riq-card-header">
            <div>
              <h2 className="riq-card-title">Revenue at Risk (ACV)</h2>
              <p className="riq-card-subtitle">Annual contract value exposed across Medium and Critical accounts</p>
            </div>
          </div>
          <RevenueAtRiskBarChart data={charts.revenue_at_risk_by_account || []} />
        </div>
      </div>

      {/* Bottom Row: Critical Accounts Table + Recent Activities */}
      <div className="row g-3">
        <div className="col-xl-8">
          <div className="riq-card h-100">
            <div className="riq-card-header">
              <div>
                <h2 className="riq-card-title">Priority &amp; At-Risk Accounts</h2>
                <p className="riq-card-subtitle">Click any account row to open its full health breakdown and diagnosis</p>
              </div>
              <button
                type="button"
                className="riq-btn riq-btn-secondary riq-btn-sm"
                onClick={() => navigate('/accounts')}
              >
                All Accounts
              </button>
            </div>
            <DataTable
              columns={tableColumns}
              rows={tableRows}
              onRowClick={(row) => navigate(`/accounts/${row.id}`)}
              emptyState={
                <EmptyState
                  title="No accounts match active filters"
                  description="Try clearing the risk level, renewal window, or segment filters."
                  actionLabel="Reset Filters"
                  onAction={() => setFilters({ risk_level: 'All', renewal_period: 'All', segment: 'All' })}
                />
              }
            />
          </div>
        </div>

        <div className="col-xl-4">
          <div className="riq-card h-100">
            <div className="riq-card-header">
              <div>
                <h2 className="riq-card-title">Recent Activities</h2>
                <p className="riq-card-subtitle">Detected signals, resolved issues, and retention actions</p>
              </div>
              <button
                type="button"
                className="riq-btn riq-btn-secondary riq-btn-sm"
                onClick={() => navigate('/activities')}
              >
                Timeline
              </button>
            </div>
            {activities.length === 0 ? (
              <EmptyState title="No recent activities" description="Triggered signals and retention workflows appear here." />
            ) : (
              <div className="d-flex flex-column gap-3">
                {activities.slice(0, 7).map((act) => (
                  <div
                    key={act.id}
                    className="pb-2 border-bottom"
                    style={{ cursor: act.account_id ? 'pointer' : 'default' }}
                    onClick={() => act.account_id && navigate(`/accounts/${act.account_id}`)}
                  >
                    <div className="fw-semibold" style={{ fontSize: '13px', color: 'var(--riq-navy)' }}>
                      {act.title}
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--riq-text)', marginTop: '2px' }}>
                      {act.description}
                    </div>
                    <div className="font-mono-num" style={{ fontSize: '11px', color: 'var(--riq-muted)', marginTop: '3px' }}>
                      {act.company_name || 'Portfolio'} · {act.created_at}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
