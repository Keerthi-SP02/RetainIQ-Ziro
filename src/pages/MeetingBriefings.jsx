import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Printer, Download } from 'lucide-react';
import { fetchAccounts, fetchAccountBriefing, getBriefingPdfUrl } from '../services/api';
import { formatINR } from '../services/formatters';
import RiskBadge from '../components/RiskBadge';
import Loading from '../components/Loading';

export default function MeetingBriefings({ notify }) {
  const [searchParams] = useSearchParams();
  const [accounts, setAccounts] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [briefing, setBriefing] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAccounts({ sort_by: 'health_asc' })
      .then((res) => {
        const list = res.accounts || [];
        setAccounts(list);
        const paramId = Number(searchParams.get('account'));
        const chosen =
          list.find((a) => a.id === paramId) ||
          list.find((a) => a.company_name === 'NovaTech Solutions') ||
          list[0];
        if (chosen) setSelectedId(chosen.id);
        else setLoading(false);
      })
      .catch((err) => {
        setLoading(false);
        notify?.({
          type: 'error',
          title: 'Load Error',
          message: err?.response?.data?.error || 'Could not load accounts.',
        });
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    setLoading(true);
    fetchAccountBriefing(selectedId)
      .then((res) => setBriefing(res))
      .catch((err) => {
        notify?.({
          type: 'error',
          title: 'Briefing Error',
          message: err?.response?.data?.error || 'Could not generate CSM briefing.',
        });
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  if (loading && !briefing) {
    return <Loading message="Compiling 12-point pre-meeting CSM briefing..." rows={7} />;
  }

  const profile = briefing?.customer_profile || {};
  const health = briefing?.current_account_health || {};
  const eng = briefing?.engagement_decline_summary || {};
  const csat = briefing?.customer_feedback_and_csat || {};
  const billing = briefing?.billing_concerns || {};
  const renewal = briefing?.contract_renewal || {};
  const root = briefing?.primary_root_cause || {};

  return (
    <div>
      <div className="riq-page-header no-print">
        <div>
          <h1 className="riq-page-title">CSM Meeting Briefing Generator</h1>
          <p className="riq-page-subtitle">
            Structured 12-section executive pre-meeting brief compiled dynamically from live customer signals.
          </p>
        </div>

        <div className="d-flex flex-wrap align-items-center gap-2">
          <select
            className="riq-select"
            style={{ width: 'auto', minWidth: '240px' }}
            value={selectedId || ''}
            onChange={(e) => setSelectedId(Number(e.target.value))}
            aria-label="Select account for briefing"
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.company_name} ({a.risk_level} · {a.health_score}/100)
              </option>
            ))}
          </select>

          <button type="button" className="riq-btn riq-btn-secondary riq-btn-sm" onClick={() => window.print()}>
            <Printer size={14} />
            <span>Print Briefing</span>
          </button>

          {selectedId && (
            <a
              href={getBriefingPdfUrl(selectedId)}
              target="_blank"
              rel="noreferrer"
              className="riq-btn riq-btn-primary riq-btn-sm"
            >
              <Download size={14} />
              <span>Download PDF</span>
            </a>
          )}
        </div>
      </div>

      {briefing && (
        <div className="riq-card p-4" style={{ maxWidth: '980px' }}>
          {/* Briefing Header */}
          <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 pb-3 mb-4 border-bottom">
            <div>
              <div style={{ fontSize: '12px', color: 'var(--riq-muted)' }}>
                RetainIQ Pre-Meeting Briefing Sheet · Generated {briefing.generated_date}
              </div>
              <h2 className="fw-bold mt-1 mb-1" style={{ fontSize: '22px', color: 'var(--riq-navy)' }}>
                {profile.company_name}
              </h2>
              <div style={{ fontSize: '13px', color: 'var(--riq-text)' }}>
                {profile.account_code} · {profile.industry} · {profile.segment} · {profile.subscription_plan}
              </div>
            </div>
            <div className="text-end">
              <RiskBadge level={health.risk_level} />
              <div className="font-mono-num fw-bold mt-1" style={{ fontSize: '18px', color: 'var(--riq-navy)' }}>
                Health: {health.health_score}/100
              </div>
              <div className="font-mono-num" style={{ fontSize: '12px', color: 'var(--riq-muted)' }}>
                Heuristic Churn Prob: {health.churn_probability}%
              </div>
            </div>
          </div>

          <div className="row g-4">
            {/* 1. Customer Profile & 8. Renewal Date */}
            <div className="col-md-6">
              <h6 className="fw-bold mb-2" style={{ color: 'var(--riq-primary)' }}>1. Customer Profile &amp; 8. Contract Renewal</h6>
              <div className="d-flex flex-column gap-1" style={{ fontSize: '13px' }}>
                <div><strong>Account CSM:</strong> {profile.csm_name}</div>
                <div><strong>Primary Contact:</strong> {profile.primary_contact}</div>
                <div><strong>Email:</strong> {profile.contact_email}</div>
                <div><strong>Commercials:</strong> <span className="font-mono-num">{formatINR(profile.mrr || 0)} MRR / {formatINR(profile.acv || 0)} ACV</span></div>
                <div><strong>Renewal Date:</strong> <span className="font-mono-num">{renewal.renewal_date} ({Math.max(0, renewal.days_remaining)} days left)</span></div>
              </div>
            </div>

            {/* 2. Health & 3. Engagement */}
            <div className="col-md-6">
              <h6 className="fw-bold mb-2" style={{ color: 'var(--riq-primary)' }}>2. Account Health &amp; 3. Engagement Summary</h6>
              <div className="d-flex flex-column gap-1" style={{ fontSize: '13px' }}>
                <div><strong>Current Health:</strong> <span className="font-mono-num">{health.health_score}/100</span> (Prior cycle: {health.previous_health_score})</div>
                <div><strong>Login Velocity:</strong> <span className="font-mono-num">{eng.previous_login_avg} → {eng.current_login_avg}</span> avg/wk ({eng.engagement_change_pct > 0 ? '+' : ''}{eng.engagement_change_pct}%)</div>
                <div><strong>Seat Utilization:</strong> <span className="font-mono-num">{eng.active_users} / {eng.licensed_users}</span> ({eng.seat_utilization_pct}%)</div>
              </div>
            </div>

            {/* 4. Main Frustration Points */}
            <div className="col-md-6">
              <h6 className="fw-bold mb-2" style={{ color: 'var(--riq-primary)' }}>4. Main Frustration Points</h6>
              <ul className="mb-0 ps-3" style={{ fontSize: '13px' }}>
                {(briefing.main_frustration_points || []).map((pt, i) => (
                  <li key={i} className="mb-1">{pt}</li>
                ))}
              </ul>
            </div>

            {/* 5. Unresolved Critical Tickets */}
            <div className="col-md-6">
              <h6 className="fw-bold mb-2" style={{ color: 'var(--riq-primary)' }}>5. Unresolved Critical &amp; Key Tickets</h6>
              {(briefing.unresolved_critical_tickets || []).length === 0 ? (
                <div style={{ fontSize: '13px', color: 'var(--riq-muted)' }}>No unresolved critical or high-priority tickets.</div>
              ) : (
                <ul className="mb-0 ps-3" style={{ fontSize: '13px' }}>
                  {briefing.unresolved_critical_tickets.map((tk) => (
                    <li key={tk.ticket_code} className="mb-1">
                      <strong>[{tk.priority}] {tk.ticket_code}:</strong> {tk.title} ({tk.days_unresolved}d open · {tk.module})
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* 6. CSAT & 7. Billing */}
            <div className="col-md-6">
              <h6 className="fw-bold mb-2" style={{ color: 'var(--riq-primary)' }}>6. Customer Feedback &amp; CSAT</h6>
              <div style={{ fontSize: '13px' }}>
                <div><strong>CSAT:</strong> <span className="font-mono-num">{Number(csat.latest_score || 0).toFixed(1)}/5.0</span> (Prior {Number(csat.previous_score || 0).toFixed(1)})</div>
                <div className="mt-1 fst-italic">&ldquo;{csat.feedback}&rdquo;</div>
              </div>
            </div>

            <div className="col-md-6">
              <h6 className="fw-bold mb-2" style={{ color: 'var(--riq-primary)' }}>7. Billing Concerns</h6>
              <div style={{ fontSize: '13px' }}>
                <div><strong>Invoice {billing.invoice_number}:</strong> {billing.invoice_status} · <span className="font-mono-num">{formatINR(billing.outstanding_amount || 0)}</span> ({billing.days_overdue}d overdue)</div>
                <div className="mt-1" style={{ color: 'var(--riq-muted)' }}>{billing.payment_history_summary}</div>
              </div>
            </div>

            {/* 9. Primary Root Cause */}
            <div className="col-12">
              <div className="p-3 rounded-2 border" style={{ backgroundColor: 'var(--riq-bg)' }}>
                <h6 className="fw-bold mb-1" style={{ color: 'var(--riq-navy)' }}>
                  9. Primary Root Cause ({root.confidence_level} Confidence)
                </h6>
                <div className="fw-semibold mb-2" style={{ fontSize: '13.5px' }}>{root.diagnosis}</div>
                <ul className="mb-0 ps-3" style={{ fontSize: '12.5px' }}>
                  {(root.supporting_evidence || []).map((ev, i) => (
                    <li key={i}>{ev}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* 10. Discussion Questions */}
            <div className="col-md-6">
              <h6 className="fw-bold mb-2" style={{ color: 'var(--riq-primary)' }}>10. Suggested Discussion Questions</h6>
              <ol className="mb-0 ps-3" style={{ fontSize: '13px' }}>
                {(briefing.suggested_discussion_questions || []).map((q, i) => (
                  <li key={i} className="mb-1">{q}</li>
                ))}
              </ol>
            </div>

            {/* 11. Strategy & 12. Immediate Commitments */}
            <div className="col-md-6">
              <h6 className="fw-bold mb-2" style={{ color: 'var(--riq-primary)' }}>11. Retention Strategy &amp; 12. Immediate Commitments</h6>
              <p className="mb-2" style={{ fontSize: '13px' }}>{briefing.recommended_retention_strategy}</p>
              <ul className="mb-0 ps-3" style={{ fontSize: '13px' }}>
                {(briefing.immediate_commitments || []).map((c, i) => (
                  <li key={i} className="mb-1">{c}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
