import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  SlidersHorizontal,
  ClipboardCheck,
  FileText,
  AlertCircle,
  CheckCircle2,
  Info,
} from 'lucide-react';
import { fetchAccountDetail, generateRetentionPlaybook } from '../services/api';
import { formatINR } from '../services/formatters';
import RiskBadge from '../components/RiskBadge';
import HealthScore from '../components/HealthScore';
import Loading from '../components/Loading';
import EmptyState from '../components/EmptyState';
import { WeeklyEngagementLineChart } from '../components/Charts';

export default function AccountDetails({ notify }) {
  const { accountId } = useParams();
  const navigate = useNavigate();
  const [account, setAccount] = useState(null);
  const [loading, setLoading] = useState(true);
  const [triggering, setTriggering] = useState(false);

  const loadAccount = async () => {
    setLoading(true);
    try {
      const data = await fetchAccountDetail(accountId);
      setAccount(data);
    } catch (err) {
      notify?.({
        type: 'error',
        title: 'Account Load Failed',
        message: err?.response?.data?.error || 'Could not load account intelligence report.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAccount();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId]);

  const handleGeneratePlaybook = async () => {
    setTriggering(true);
    try {
      await generateRetentionPlaybook(account.id);
      notify?.({
        type: 'success',
        title: 'Retention Playbook Generated',
        message: `Created executive review proposal, email draft, and urgent CSM task for ${account.company_name}.`,
      });
      navigate(`/playbooks?account=${account.id}`);
    } catch (err) {
      notify?.({
        type: 'error',
        title: 'Playbook Generation Failed',
        message: err?.response?.data?.error || 'Unable to generate retention playbook.',
      });
    } finally {
      setTriggering(false);
    }
  };

  if (loading) {
    return <Loading message="Running scoring engine and root-cause diagnosis..." rows={7} />;
  }

  if (!account) {
    return (
      <div className="riq-card">
        <EmptyState
          title="Account not found"
          description="The requested customer account could not be located."
          actionLabel="Back to Accounts"
          onAction={() => navigate('/accounts')}
        />
      </div>
    );
  }

  const { health_detail: health, churn_detail: churn, diagnosis } = account;
  const telemetry = health.telemetry_summary;
  const support = health.support_summary;
  const csat = account.csat || {};
  const billing = account.billing || {};
  const weeklyChartData = (account.weekly_logins || []).map((w) => ({
    week: w.week_label,
    avg_logins: w.login_count,
  }));

  const unresolvedTickets = (account.tickets || []).filter((t) => t.status !== 'Resolved');

  return (
    <div>
      <div className="mb-3">
        <button
          type="button"
          className="riq-btn riq-btn-secondary riq-btn-sm"
          onClick={() => navigate('/accounts')}
        >
          <ArrowLeft size={14} />
          <span>Back to Accounts</span>
        </button>
      </div>

      {/* A. Account Overview Header Card */}
      <div className="riq-card mb-3">
        <div className="d-flex flex-wrap align-items-start justify-content-between gap-3">
          <div>
            <div style={{ fontSize: '12px', color: 'var(--riq-muted)' }}>
              {account.account_code} · {account.industry} · {account.segment} · {account.subscription_plan}
            </div>
            <h1 className="riq-page-title mt-1 mb-1">{account.company_name}</h1>
            <div style={{ fontSize: '13px', color: 'var(--riq-text)' }}>
              CSM: <strong>{account.csm_name}</strong> · Contact: {account.contact_name} ({account.contact_role})
            </div>
          </div>

          <div className="d-flex flex-wrap gap-2">
            <button
              type="button"
              className="riq-btn riq-btn-secondary riq-btn-sm"
              onClick={() => navigate(`/simulator?account=${account.id}`)}
            >
              <SlidersHorizontal size={14} />
              <span>What-If Simulator</span>
            </button>
            <button
              type="button"
              className="riq-btn riq-btn-secondary riq-btn-sm"
              onClick={() => navigate(`/briefings?account=${account.id}`)}
            >
              <FileText size={14} />
              <span>Meeting Briefing</span>
            </button>
            <button
              type="button"
              className="riq-btn riq-btn-primary riq-btn-sm"
              disabled={triggering}
              onClick={handleGeneratePlaybook}
            >
              <ClipboardCheck size={14} />
              <span>{triggering ? 'Generating...' : 'Trigger Retention Playbook'}</span>
            </button>
          </div>
        </div>

        <div className="row g-3 mt-3 pt-3 border-top">
          <div className="col-6 col-md-2">
            <div className="riq-stat-label">Health Score</div>
            <div className="riq-stat-value font-mono-num mt-1">{account.health_score}/100</div>
            <div style={{ fontSize: '11.5px', color: 'var(--riq-muted)' }}>
              Prior cycle: {account.previous_health_score}
            </div>
          </div>
          <div className="col-6 col-md-2">
            <div className="riq-stat-label">Risk Classification</div>
            <div className="mt-2">
              <RiskBadge level={account.risk_level} />
            </div>
          </div>
          <div className="col-6 col-md-2">
            <div className="riq-stat-label">Churn Probability</div>
            <div className="riq-stat-value font-mono-num mt-1" style={{ color: account.churn_probability >= 50 ? 'var(--riq-critical)' : 'var(--riq-navy)' }}>
              {account.churn_probability}%
            </div>
            <div style={{ fontSize: '11px', color: 'var(--riq-muted)' }}>Simulated heuristic</div>
          </div>
          <div className="col-6 col-md-2">
            <div className="riq-stat-label">MRR / ACV</div>
            <div className="riq-stat-value font-mono-num mt-1" style={{ fontSize: '20px' }}>
              {formatINR(account.mrr)}
            </div>
            <div className="font-mono-num" style={{ fontSize: '11.5px', color: 'var(--riq-muted)' }}>
              {formatINR(account.acv)} ACV
            </div>
          </div>
          <div className="col-6 col-md-2">
            <div className="riq-stat-label">Renewal Date</div>
            <div className="font-mono-num fw-bold mt-2" style={{ fontSize: '15px', color: 'var(--riq-navy)' }}>
              {account.renewal_date}
            </div>
            <div style={{ fontSize: '11.5px', color: account.days_to_renewal <= 30 ? 'var(--riq-warning)' : 'var(--riq-muted)' }}>
              {Math.max(0, account.days_to_renewal)} days remaining
            </div>
          </div>
          <div className="col-6 col-md-2">
            <div className="riq-stat-label">Active Seats</div>
            <div className="font-mono-num fw-bold mt-2" style={{ fontSize: '15px', color: 'var(--riq-navy)' }}>
              {telemetry.active_users} / {telemetry.licensed_users}
            </div>
            <div style={{ fontSize: '11.5px', color: 'var(--riq-muted)' }}>
              {telemetry.seat_utilization_pct}% seat adoption
            </div>
          </div>
        </div>
      </div>

      {/* G. Agent Diagnosis & F. Health Score Breakdown */}
      <div className="row g-3 mb-3">
        <div className="col-lg-7">
          <div className="riq-card h-100">
            <div className="riq-card-header">
              <div>
                <h2 className="riq-card-title">Agent Root-Cause Diagnosis</h2>
                <p className="riq-card-subtitle">
                  Explainable rule assessment · Confidence: <strong>{diagnosis.confidence_level}</strong> ({diagnosis.confidence_score}%)
                </p>
              </div>
              <span className="font-mono-num" style={{ fontSize: '11.5px', color: 'var(--riq-muted)' }}>
                {diagnosis.primary_rule_id}
              </span>
            </div>

            <div
              className="p-3 rounded-2 mb-3"
              style={{
                backgroundColor:
                  account.risk_level === 'Critical'
                    ? 'var(--riq-critical-bg)'
                    : account.risk_level === 'Medium'
                    ? 'var(--riq-warning-bg)'
                    : 'var(--riq-success-bg)',
                border: '1px solid var(--riq-border)',
              }}
            >
              <div className="fw-bold mb-1" style={{ fontSize: '14.5px', color: 'var(--riq-navy)' }}>
                {diagnosis.primary_root_cause}
              </div>
              <div style={{ fontSize: '12.5px', color: 'var(--riq-text)' }}>
                Category: {diagnosis.primary_label}
              </div>
            </div>

            <h6 className="fw-semibold mb-2" style={{ fontSize: '13px', color: 'var(--riq-navy)' }}>
              Supporting Evidence
            </h6>
            <ul className="mb-3 ps-3" style={{ fontSize: '13px' }}>
              {(diagnosis.supporting_evidence || []).map((ev, idx) => (
                <li key={idx} className="mb-1">{ev}</li>
              ))}
            </ul>

            {diagnosis.secondary_factors && diagnosis.secondary_factors.length > 0 && (
              <div className="mb-3">
                <h6 className="fw-semibold mb-2" style={{ fontSize: '13px', color: 'var(--riq-navy)' }}>
                  Secondary Contributing Factors
                </h6>
                <div className="d-flex flex-column gap-2">
                  {diagnosis.secondary_factors.map((sf) => (
                    <div key={sf.rule_id} className="p-2 rounded-2 border" style={{ backgroundColor: 'var(--riq-bg)' }}>
                      <div className="fw-semibold" style={{ fontSize: '12.5px', color: 'var(--riq-navy)' }}>
                        {sf.label}
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--riq-muted)' }}>{sf.diagnosis}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-2 border-top d-flex align-items-start gap-2" style={{ fontSize: '12px', color: 'var(--riq-muted)' }}>
              <Info size={14} className="mt-1 flex-shrink-0" />
              <span>{diagnosis.causal_disclaimer} {churn.methodology_note}</span>
            </div>
          </div>
        </div>

        {/* F. Health Score Breakdown */}
        <div className="col-lg-5">
          <div className="riq-card h-100">
            <div className="riq-card-header">
              <div>
                <h2 className="riq-card-title">Health Score Breakdown</h2>
                <p className="riq-card-subtitle">Weighted 100-point model across 5 business dimensions</p>
              </div>
            </div>

            <div className="d-flex flex-column gap-3">
              {(health.breakdown || []).map((item) => {
                const ratio = (item.score / item.max_score) * 100;
                const barColor =
                  ratio >= 75 ? 'var(--riq-success)' : ratio >= 45 ? 'var(--riq-warning)' : 'var(--riq-critical)';
                return (
                  <div key={item.category}>
                    <div className="d-flex justify-content-between align-items-baseline mb-1">
                      <span className="fw-semibold" style={{ fontSize: '13px', color: 'var(--riq-navy)' }}>
                        {item.category}
                      </span>
                      <span className="font-mono-num fw-bold" style={{ fontSize: '13px' }}>
                        {item.score} / {item.max_score}
                      </span>
                    </div>
                    <div className="riq-progress-track mb-1">
                      <div className="riq-progress-fill" style={{ width: `${ratio}%`, backgroundColor: barColor }} />
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--riq-muted)' }}>{item.summary}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* B. Engagement Analysis & H. Recommended Retention Actions */}
      <div className="row g-3 mb-3">
        <div className="col-lg-7">
          <div className="riq-card h-100">
            <div className="riq-card-header">
              <div>
                <h2 className="riq-card-title">Product Engagement Analysis (8 Weeks)</h2>
                <p className="riq-card-subtitle">
                  Previous 4-wk avg: <strong>{telemetry.previous_login_avg}</strong> · Recent 4-wk avg: <strong>{telemetry.current_login_avg}</strong> · Shift:{' '}
                  <strong style={{ color: telemetry.engagement_change_pct < 0 ? 'var(--riq-critical)' : 'var(--riq-success)' }}>
                    {telemetry.engagement_change_pct > 0 ? '+' : ''}{telemetry.engagement_change_pct}%
                  </strong>
                </p>
              </div>
            </div>
            <WeeklyEngagementLineChart data={weeklyChartData} label="Weekly Logins" />
          </div>
        </div>

        <div className="col-lg-5">
          <div className="riq-card h-100 d-flex flex-column justify-content-between">
            <div>
              <div className="riq-card-header">
                <div>
                  <h2 className="riq-card-title">Recommended Retention Actions</h2>
                  <p className="riq-card-subtitle">Prioritized steps generated by the Retention Agent</p>
                </div>
              </div>

              <div className="d-flex flex-column gap-3">
                <div className="p-3 rounded-2 border" style={{ backgroundColor: 'var(--riq-bg)' }}>
                  <div className="fw-semibold mb-1" style={{ fontSize: '13px', color: 'var(--riq-navy)' }}>
                    Recommended Next Action
                  </div>
                  <div style={{ fontSize: '13px' }}>{diagnosis.recommended_next_action}</div>
                </div>

                <div className="d-flex flex-column gap-2" style={{ fontSize: '13px' }}>
                  <div className="d-flex justify-content-between py-2 border-bottom">
                    <span>1. Executive Escalation Review</span>
                    <span className="font-mono-num text-muted">
                      {account.playbook_bundle?.executive_review?.status || 'Ready to Propose'}
                    </span>
                  </div>
                  <div className="d-flex justify-content-between py-2 border-bottom">
                    <span>2. Personalized Recovery Outreach</span>
                    <span className="font-mono-num text-muted">
                      {account.playbook_bundle?.email_draft?.status || 'Ready to Draft'}
                    </span>
                  </div>
                  <div className="d-flex justify-content-between py-2 border-bottom">
                    <span>3. Urgent Engineering / CSM Task</span>
                    <span className="font-mono-num text-muted">
                      {(account.playbook_bundle?.tasks || []).length} tracked task(s)
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-3 d-flex gap-2">
              <button
                type="button"
                className="riq-btn riq-btn-primary riq-btn-sm flex-grow-1"
                disabled={triggering}
                onClick={handleGeneratePlaybook}
              >
                {triggering ? 'Generating Playbook...' : 'Open Retention Playbook Workflow'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* C. Support Analysis, D. CSAT Analysis, E. Billing Information */}
      <div className="row g-3">
        <div className="col-lg-7">
          <div className="riq-card h-100">
            <div className="riq-card-header">
              <div>
                <h2 className="riq-card-title">Support Ticket Analysis</h2>
                <p className="riq-card-subtitle">
                  {support.open_tickets} unresolved · {support.critical_bugs} critical · {support.high_priority_bugs} high priority · Oldest open {support.oldest_unresolved_days}d
                </p>
              </div>
            </div>

            {(account.tickets || []).length === 0 ? (
              <EmptyState title="Zero open support tickets" description="All customer support inquiries are currently resolved." />
            ) : (
              <div className="riq-table-wrap">
                <table className="riq-table">
                  <thead>
                    <tr>
                      <th>Ticket</th>
                      <th>Priority</th>
                      <th>Module</th>
                      <th>Status</th>
                      <th className="num">Days Open</th>
                    </tr>
                  </thead>
                  <tbody>
                    {account.tickets.map((tk) => (
                      <tr key={tk.id}>
                        <td>
                          <div className="fw-semibold" style={{ color: 'var(--riq-navy)' }}>
                            {tk.ticket_code}: {tk.title}
                          </div>
                          <div style={{ fontSize: '12px', color: 'var(--riq-muted)' }}>{tk.description}</div>
                        </td>
                        <td>
                          <span
                            className="fw-semibold"
                            style={{
                              color:
                                tk.priority === 'Critical'
                                  ? 'var(--riq-critical)'
                                  : tk.priority === 'High'
                                  ? 'var(--riq-warning-text)'
                                  : 'var(--riq-text)',
                            }}
                          >
                            {tk.priority}
                          </span>
                        </td>
                        <td>{tk.module}</td>
                        <td>{tk.status}</td>
                        <td className="num font-mono-num">{tk.days_unresolved}d</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {unresolvedTickets.length > 0 && (
              <div className="mt-3 pt-2 border-top d-flex justify-content-end">
                <button
                  type="button"
                  className="riq-btn riq-btn-secondary riq-btn-sm"
                  onClick={() => navigate(`/simulator?account=${account.id}`)}
                >
                  Simulate Resolving {unresolvedTickets.length} Open Ticket(s)
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="col-lg-5 d-flex flex-column gap-3">
          {/* D. CSAT Analysis */}
          <div className="riq-card">
            <div className="riq-card-header">
              <div>
                <h2 className="riq-card-title">Customer Satisfaction (CSAT)</h2>
                <p className="riq-card-subtitle">Survey trend &amp; direct customer verbatim</p>
              </div>
            </div>
            <div className="d-flex align-items-center gap-4 mb-3">
              <div>
                <div className="riq-stat-label">Latest CSAT</div>
                <div className="riq-stat-value font-mono-num">{Number(csat.latest_score).toFixed(1)} / 5.0</div>
              </div>
              <div>
                <div className="riq-stat-label">Previous</div>
                <div className="font-mono-num fw-semibold" style={{ fontSize: '18px' }}>
                  {Number(csat.previous_score).toFixed(1)} / 5.0
                </div>
              </div>
              <div>
                <div className="riq-stat-label">Delta</div>
                <div
                  className="font-mono-num fw-bold"
                  style={{
                    fontSize: '16px',
                    color: csat.latest_score - csat.previous_score < 0 ? 'var(--riq-critical)' : 'var(--riq-success)',
                  }}
                >
                  {csat.latest_score - csat.previous_score >= 0 ? '+' : ''}
                  {(csat.latest_score - csat.previous_score).toFixed(1)}
                </div>
              </div>
            </div>
            <div className="p-3 rounded-2 border" style={{ backgroundColor: 'var(--riq-bg)', fontSize: '13px' }}>
              &ldquo;{csat.feedback}&rdquo;
            </div>
          </div>

          {/* E. Billing Information */}
          <div className="riq-card">
            <div className="riq-card-header">
              <div>
                <h2 className="riq-card-title">Billing &amp; Payment Health</h2>
                <p className="riq-card-subtitle">Invoice {billing.invoice_number} · Due {billing.due_date}</p>
              </div>
              {billing.days_overdue > 0 ? (
                <span className="riq-risk-text riq-risk-critical">
                  <AlertCircle size={14} /> Overdue
                </span>
              ) : (
                <span className="riq-risk-text riq-risk-low">
                  <CheckCircle2 size={14} /> Current
                </span>
              )}
            </div>
            <div className="row g-2 mb-2">
              <div className="col-6">
                <div className="riq-stat-label">Outstanding Amount</div>
                <div className="font-mono-num fw-bold" style={{ fontSize: '17px' }}>
                  {formatINR(billing.outstanding_amount || 0)}
                </div>
              </div>
              <div className="col-6">
                <div className="riq-stat-label">Days Overdue</div>
                <div className="font-mono-num fw-bold" style={{ fontSize: '17px', color: billing.days_overdue > 0 ? 'var(--riq-critical)' : 'var(--riq-navy)' }}>
                  {billing.days_overdue} days
                </div>
              </div>
            </div>
            <div style={{ fontSize: '12.5px', color: 'var(--riq-muted)' }}>
              {billing.payment_history_summary} ({billing.late_payments_last_12m} late cycle(s) in past 12m)
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
