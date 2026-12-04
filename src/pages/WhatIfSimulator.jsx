import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RotateCcw, ArrowRight, CheckSquare, Square, Info } from 'lucide-react';
import { fetchAccounts, fetchAccountDetail, simulateRetention } from '../services/api';
import RiskBadge from '../components/RiskBadge';
import Loading from '../components/Loading';
import EmptyState from '../components/EmptyState';
import { SimulationComparisonChart } from '../components/Charts';

export default function WhatIfSimulator({ notify }) {
  const [searchParams] = useSearchParams();
  const [accounts, setAccounts] = useState([]);
  const [selectedAccountId, setSelectedAccountId] = useState(null);
  const [accountDetail, setAccountDetail] = useState(null);
  const [selectedTicketIds, setSelectedTicketIds] = useState([]);
  const [simulation, setSimulation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState(false);

  useEffect(() => {
    fetchAccounts({ sort_by: 'health_asc' })
      .then((res) => {
        const list = res.accounts || [];
        setAccounts(list);
        const paramId = Number(searchParams.get('account'));
        const preferred =
          list.find((a) => a.id === paramId) ||
          list.find((a) => a.company_name === 'NovaTech Solutions') ||
          list[0];
        if (preferred) {
          setSelectedAccountId(preferred.id);
        } else {
          setLoading(false);
        }
      })
      .catch((err) => {
        setLoading(false);
        notify?.({
          type: 'error',
          title: 'Load Error',
          message: err?.response?.data?.error || 'Could not load accounts for simulator.',
        });
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedAccountId) return;
    setLoading(true);
    fetchAccountDetail(selectedAccountId)
      .then(async (detail) => {
        setAccountDetail(detail);
        const unresolved = (detail.tickets || []).filter((t) => t.status !== 'Resolved');
        // Pre-select critical bugs on initial load so user sees immediate impact, or empty
        const defaultSelected = unresolved.filter((t) => t.priority === 'Critical').map((t) => t.id);
        setSelectedTicketIds(defaultSelected);
        const simRes = await simulateRetention(selectedAccountId, defaultSelected);
        setSimulation(simRes);
      })
      .catch((err) => {
        notify?.({
          type: 'error',
          title: 'Simulator Error',
          message: err?.response?.data?.error || 'Could not initialize simulator.',
        });
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAccountId]);

  const runSim = async (ticketIds) => {
    if (!selectedAccountId) return;
    setSelectedTicketIds(ticketIds);
    setSimulating(true);
    try {
      const res = await simulateRetention(selectedAccountId, ticketIds);
      setSimulation(res);
    } catch (err) {
      notify?.({
        type: 'error',
        title: 'Simulation Failed',
        message: err?.response?.data?.error || 'Could not run simulation.',
      });
    } finally {
      setSimulating(false);
    }
  };

  const toggleTicket = (ticketId) => {
    const exists = selectedTicketIds.includes(ticketId);
    const next = exists
      ? selectedTicketIds.filter((id) => id !== ticketId)
      : [...selectedTicketIds, ticketId];
    runSim(next);
  };

  if (loading && !accountDetail) {
    return <Loading message="Initializing non-destructive What-If Simulator..." rows={6} />;
  }

  const openTickets = (accountDetail?.tickets || []).filter((t) => t.status !== 'Resolved');
  const current = simulation?.current_state;
  const simulated = simulation?.simulated_state;
  const comp = simulation?.comparison;

  return (
    <div>
      <div className="riq-page-header">
        <div>
          <h1 className="riq-page-title">What-If Retention Simulator</h1>
          <p className="riq-page-subtitle">
            Model how resolving specific product bugs impacts Health Score, Risk Classification, and Churn Probability without altering live account data.
          </p>
        </div>

        <div className="d-flex flex-wrap align-items-center gap-2">
          <select
            className="riq-select"
            style={{ width: 'auto', minWidth: '240px' }}
            value={selectedAccountId || ''}
            onChange={(e) => setSelectedAccountId(Number(e.target.value))}
            aria-label="Select account to simulate"
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.company_name} ({a.risk_level} · {a.health_score}/100)
              </option>
            ))}
          </select>

          <button
            type="button"
            className="riq-btn riq-btn-secondary riq-btn-sm"
            onClick={() => runSim([])}
            disabled={simulating}
          >
            <RotateCcw size={14} />
            <span>Reset Simulation</span>
          </button>
        </div>
      </div>

      {/* Before vs After Summary Strip */}
      {current && simulated && (
        <div className="row g-3 mb-3 align-items-stretch">
          <div className="col-md-5">
            <div className="riq-card h-100">
              <div className="riq-stat-label mb-1">Current State (Live Baseline)</div>
              <div className="d-flex align-items-baseline justify-content-between mb-2">
                <div className="riq-stat-value font-mono-num" style={{ fontSize: '30px' }}>
                  {current.health_score} <span style={{ fontSize: '15px', color: 'var(--riq-muted)' }}>/ 100</span>
                </div>
                <RiskBadge level={current.risk_level} />
              </div>
              <div style={{ fontSize: '13px', color: 'var(--riq-text)' }}>
                Churn Probability: <strong className="font-mono-num">{current.churn_probability}%</strong> ·{' '}
                {current.open_tickets} open ticket(s) ({current.critical_bugs} critical, {current.high_priority_bugs} high)
              </div>
            </div>
          </div>

          <div className="col-md-2 d-flex align-items-center justify-content-center">
            <div className="riq-card w-100 text-center py-3">
              <div className="riq-stat-label">Impact Delta</div>
              <div
                className="font-mono-num fw-bold mt-1"
                style={{ fontSize: '20px', color: comp.score_delta > 0 ? 'var(--riq-success)' : 'var(--riq-muted)' }}
              >
                {comp.score_delta >= 0 ? '+' : ''}{comp.score_delta} pts
              </div>
              <div className="font-mono-num" style={{ fontSize: '12px', color: 'var(--riq-primary)' }}>
                +{comp.improvement_pct}% health
              </div>
              <div className="font-mono-num mt-1" style={{ fontSize: '11.5px', color: comp.churn_probability_delta < 0 ? 'var(--riq-success)' : 'var(--riq-muted)' }}>
                {comp.churn_probability_delta}% churn prob.
              </div>
            </div>
          </div>

          <div className="col-md-5">
            <div className="riq-card h-100" style={{ backgroundColor: 'var(--riq-surface-sim)' }}>
              <div className="riq-stat-label mb-1">Simulated State ({simulation.resolved_tickets_count} Bug(s) Resolved)</div>
              <div className="d-flex align-items-baseline justify-content-between mb-2">
                <div className="riq-stat-value font-mono-num" style={{ fontSize: '30px', color: 'var(--riq-primary)' }}>
                  {simulated.health_score} <span style={{ fontSize: '15px', color: 'var(--riq-muted)' }}>/ 100</span>
                </div>
                <RiskBadge level={simulated.risk_level} />
              </div>
              <div style={{ fontSize: '13px', color: 'var(--riq-text)' }}>
                Simulated Churn Probability: <strong className="font-mono-num">{simulated.churn_probability}%</strong> ·{' '}
                {simulated.open_tickets} remaining issue(s)
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="row g-3">
        {/* Ticket Selector */}
        <div className="col-lg-6">
          <div className="riq-card h-100">
            <div className="riq-card-header flex-wrap">
              <div>
                <h2 className="riq-card-title">Select Unresolved Tickets to Simulate Fixing</h2>
                <p className="riq-card-subtitle">
                  {openTickets.length} unresolved ticket(s) on {accountDetail?.company_name}
                </p>
              </div>
              {openTickets.length > 0 && (
                <div className="d-flex gap-2">
                  <button
                    type="button"
                    className="riq-btn riq-btn-secondary riq-btn-sm"
                    onClick={() => runSim(openTickets.filter((t) => t.priority === 'Critical').map((t) => t.id))}
                  >
                    Critical Only
                  </button>
                  <button
                    type="button"
                    className="riq-btn riq-btn-primary riq-btn-sm"
                    onClick={() => runSim(openTickets.map((t) => t.id))}
                  >
                    Resolve All
                  </button>
                </div>
              )}
            </div>

            {openTickets.length === 0 ? (
              <EmptyState
                title="No unresolved tickets to simulate"
                description="This account has zero open support bugs. Choose an at-risk account such as NovaTech Solutions or FinEdge Systems."
              />
            ) : (
              <div className="d-flex flex-column gap-2">
                {openTickets.map((tk) => {
                  const checked = selectedTicketIds.includes(tk.id);
                  return (
                    <button
                      key={tk.id}
                      type="button"
                      onClick={() => toggleTicket(tk.id)}
                      className={`riq-ticket-option ${checked ? 'selected' : ''}`}
                    >
                      <span className="mt-1" style={{ color: checked ? 'var(--riq-primary)' : 'var(--riq-muted)' }}>
                        {checked ? <CheckSquare size={18} /> : <Square size={18} />}
                      </span>
                      <div className="flex-grow-1">
                        <div className="d-flex justify-content-between align-items-center gap-2">
                          <span className="fw-semibold" style={{ fontSize: '13px', color: 'var(--riq-navy)' }}>
                            {tk.ticket_code}: {tk.title}
                          </span>
                          <span
                            className="fw-semibold"
                            style={{
                              fontSize: '12px',
                              color: tk.priority === 'Critical' ? 'var(--riq-critical)' : tk.priority === 'High' ? 'var(--riq-warning-text)' : 'var(--riq-muted)',
                            }}
                          >
                            {tk.priority}
                          </span>
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--riq-muted)', marginTop: '3px' }}>
                          {tk.module} · Open {tk.days_unresolved} days
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Comparison Chart + Remaining Issues */}
        <div className="col-lg-6 d-flex flex-column gap-3">
          <div className="riq-card">
            <div className="riq-card-header">
              <div>
                <h2 className="riq-card-title">Dimension-by-Dimension Score Comparison</h2>
                <p className="riq-card-subtitle">
                  Risk transition: <strong className="font-mono-num">{comp?.risk_transition}</strong>
                </p>
              </div>
            </div>
            <SimulationComparisonChart data={comp?.category_deltas || []} />
          </div>

          <div className="riq-card">
            <div className="riq-card-header">
              <div>
                <h2 className="riq-card-title">Remaining Unresolved Issues &amp; Guardrail</h2>
              </div>
            </div>
            <div style={{ fontSize: '13px', color: 'var(--riq-text)' }} className="mb-2">
              {simulation?.remaining_unresolved_tickets?.length === 0 ? (
                <span>All open support issues would be cleared under this scenario. Note that usage recovery and CSAT recovery still require CSM enablement follow-through.</span>
              ) : (
                <span>
                  {simulation?.remaining_unresolved_tickets?.length} issue(s) would still remain open:{' '}
                  {simulation?.remaining_unresolved_tickets?.map((t) => t.ticket_code).join(', ')}.
                </span>
              )}
            </div>
            <div className="d-flex align-items-start gap-2 pt-2 border-top" style={{ fontSize: '12px', color: 'var(--riq-muted)' }}>
              <Info size={14} className="mt-1 flex-shrink-0" />
              <span>{simulation?.simulation_disclaimer}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
