import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ArrowRight } from 'lucide-react';
import { fetchAccounts } from '../services/api';
import { formatINR } from '../services/formatters';
import RiskBadge from '../components/RiskBadge';
import HealthScore from '../components/HealthScore';
import DataTable from '../components/DataTable';
import Loading from '../components/Loading';
import EmptyState from '../components/EmptyState';

export default function Accounts({ notify }) {
  const navigate = useNavigate();
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [riskLevel, setRiskLevel] = useState('All');
  const [segment, setSegment] = useState('All');
  const [renewalPeriod, setRenewalPeriod] = useState('All');
  const [sortBy, setSortBy] = useState('health_asc');

  const loadAccounts = async () => {
    setLoading(true);
    try {
      const res = await fetchAccounts({
        search,
        risk_level: riskLevel,
        segment,
        renewal_period: renewalPeriod,
        sort_by: sortBy,
      });
      setAccounts(res.accounts || []);
    } catch (err) {
      notify?.({
        type: 'error',
        title: 'Accounts Fetch Error',
        message: err?.response?.data?.error || 'Could not load customer accounts.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadAccounts();
    }, 180);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, riskLevel, segment, renewalPeriod, sortBy]);

  const columns = [
    {
      key: 'company_name',
      label: 'Customer Account',
      render: (row) => (
        <div>
          <div className="fw-semibold" style={{ color: 'var(--riq-navy)' }}>{row.company_name}</div>
          <div style={{ fontSize: '11.5px', color: 'var(--riq-muted)' }}>
            {row.account_code} · {row.industry} · {row.segment}
          </div>
        </div>
      ),
    },
    {
      key: 'csm_name',
      label: 'Account CSM',
      render: (row) => (
        <div>
          <div style={{ fontSize: '13px' }}>{row.csm_name}</div>
          <div style={{ fontSize: '11.5px', color: 'var(--riq-muted)' }}>{row.subscription_plan}</div>
        </div>
      ),
    },
    {
      key: 'mrr',
      label: 'MRR / ACV',
      align: 'right',
      render: (row) => (
        <div>
          <div className="font-mono-num fw-semibold">{formatINR(row.mrr)}</div>
          <div className="font-mono-num" style={{ fontSize: '11.5px', color: 'var(--riq-muted)' }}>
            {formatINR(row.acv)} ACV
          </div>
        </div>
      ),
    },
    {
      key: 'engagement_change_pct',
      label: 'Usage Trend',
      align: 'right',
      render: (row) => (
        <div>
          <div
            className="font-mono-num fw-semibold"
            style={{ color: row.engagement_change_pct < -15 ? 'var(--riq-critical)' : row.engagement_change_pct >= 0 ? 'var(--riq-success)' : 'var(--riq-text)' }}
          >
            {row.engagement_change_pct > 0 ? '+' : ''}{row.engagement_change_pct}%
          </div>
          <div className="font-mono-num" style={{ fontSize: '11.5px', color: 'var(--riq-muted)' }}>
            {row.active_users}/{row.licensed_users} seats
          </div>
        </div>
      ),
    },
    {
      key: 'open_tickets',
      label: 'Tickets / CSAT',
      align: 'right',
      render: (row) => (
        <div>
          <div className="font-mono-num">{row.open_tickets} open ({row.critical_bugs} crit)</div>
          <div className="font-mono-num" style={{ fontSize: '11.5px', color: 'var(--riq-muted)' }}>
            CSAT {Number(row.latest_csat).toFixed(1)}/5.0
          </div>
        </div>
      ),
    },
    {
      key: 'renewal_date',
      label: 'Renewal',
      render: (row) => (
        <div>
          <div className="font-mono-num" style={{ fontSize: '12.5px' }}>{row.renewal_date}</div>
          <div style={{ fontSize: '11.5px', color: row.days_to_renewal <= 30 ? 'var(--riq-warning)' : 'var(--riq-muted)' }}>
            {Math.max(0, row.days_to_renewal)}d left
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
      label: 'Churn Risk',
      align: 'right',
      render: (row) => <span className="font-mono-num fw-semibold">{row.churn_probability}%</span>,
    },
    {
      key: 'risk_level',
      label: 'Classification',
      render: (row) => <RiskBadge level={row.risk_level} />,
    },
    {
      key: 'inspect',
      label: '',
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
          <span>Details</span>
          <ArrowRight size={13} />
        </button>
      ),
    },
  ];

  return (
    <div>
      <div className="riq-page-header">
        <div>
          <h1 className="riq-page-title">Customer Accounts</h1>
          <p className="riq-page-subtitle">
            Complete B2B SaaS account directory with multi-signal telemetry, billing status, and dynamic health scoring.
          </p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="riq-card mb-3">
        <div className="row g-2 align-items-center">
          <div className="col-md-4 position-relative">
            <Search size={15} style={{ position: 'absolute', left: '22px', top: '50%', transform: 'translateY(-50%)', color: 'var(--riq-muted)' }} />
            <input
              type="text"
              className="riq-input"
              style={{ paddingLeft: '34px' }}
              placeholder="Search company, industry, CSM, or ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="col-6 col-md-2">
            <select className="riq-select" value={riskLevel} onChange={(e) => setRiskLevel(e.target.value)}>
              <option value="All">All Risks</option>
              <option value="Critical">Critical Risk</option>
              <option value="Medium">Medium Risk</option>
              <option value="Low">Low Risk</option>
            </select>
          </div>

          <div className="col-6 col-md-2">
            <select className="riq-select" value={segment} onChange={(e) => setSegment(e.target.value)}>
              <option value="All">All Segments</option>
              <option value="Enterprise">Enterprise</option>
              <option value="Mid-Market">Mid-Market</option>
              <option value="SMB">SMB</option>
            </select>
          </div>

          <div className="col-6 col-md-2">
            <select className="riq-select" value={renewalPeriod} onChange={(e) => setRenewalPeriod(e.target.value)}>
              <option value="All">Any Renewal</option>
              <option value="30">Within 30 Days</option>
              <option value="60">Within 60 Days</option>
              <option value="90">Within 90 Days</option>
            </select>
          </div>

          <div className="col-6 col-md-2">
            <select className="riq-select" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
              <option value="health_asc">Health: Lowest First</option>
              <option value="health_desc">Health: Highest First</option>
              <option value="churn_desc">Highest Churn Risk</option>
              <option value="mrr_desc">Highest MRR</option>
              <option value="renewal_asc">Nearest Renewal</option>
              <option value="name_asc">Name (A–Z)</option>
            </select>
          </div>
        </div>
      </div>

      <div className="riq-card">
        {loading ? (
          <Loading message="Loading customer directory..." rows={6} />
        ) : (
          <DataTable
            columns={columns}
            rows={accounts}
            onRowClick={(row) => navigate(`/accounts/${row.id}`)}
            emptyState={
              <EmptyState
                title="No customer accounts found"
                description="Try clearing search keywords or resetting segment/risk filters."
                actionLabel="Clear Filters"
                onAction={() => {
                  setSearch('');
                  setRiskLevel('All');
                  setSegment('All');
                  setRenewalPeriod('All');
                }}
              />
            }
          />
        )}
      </div>
    </div>
  );
}
