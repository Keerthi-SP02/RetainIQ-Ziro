import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  CalendarCheck,
  Mail,
  Copy,
  Save,
  CheckSquare,
  Plus,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import {
  fetchPlaybooks,
  generateRetentionPlaybook,
  saveRetentionEmail,
  scheduleExecutiveReview,
  fetchTasks,
  createTask,
  updateTask,
} from '../services/api';
import RiskBadge from '../components/RiskBadge';
import Loading from '../components/Loading';
import EmptyState from '../components/EmptyState';

export default function RetentionPlaybooks({ notify }) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [playbooks, setPlaybooks] = useState([]);
  const [selectedAccountId, setSelectedAccountId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  // Email draft form state
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);

  // Executive review scheduling state
  const [proposedDt, setProposedDt] = useState('');
  const [scheduling, setScheduling] = useState(false);

  // Tasks state
  const [tasks, setTasks] = useState([]);
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState('Critical');
  const [newTaskDue, setNewTaskDue] = useState(() => new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10));

  const loadAll = async (preferredId = null) => {
    setLoading(true);
    try {
      const [pbRes, tRes] = await Promise.all([
        fetchPlaybooks(),
        fetchTasks({ priority: priorityFilter, overdue_only: overdueOnly }),
      ]);
      const items = pbRes.playbooks || [];
      setPlaybooks(items);
      setTasks(tRes.tasks || []);

      const paramId = Number(preferredId || searchParams.get('account'));
      const chosen =
        items.find((i) => i.account_id === paramId) ||
        items.find((i) => i.company_name === 'NovaTech Solutions') ||
        items[0];
      if (chosen) {
        setSelectedAccountId(chosen.account_id);
        setEmailSubject(chosen.email_draft?.subject || '');
        setEmailBody(chosen.email_draft?.body || '');
        setProposedDt(chosen.executive_review?.proposed_datetime || '');
      }
    } catch (err) {
      notify?.({
        type: 'error',
        title: 'Playbook Load Error',
        message: err?.response?.data?.error || 'Could not load retention playbooks.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refreshTasks = async (prio = priorityFilter, overdue = overdueOnly) => {
    try {
      const res = await fetchTasks({ priority: prio, overdue_only: overdue });
      setTasks(res.tasks || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    refreshTasks(priorityFilter, overdueOnly);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [priorityFilter, overdueOnly]);

  const currentItem = playbooks.find((p) => p.account_id === Number(selectedAccountId));

  const handleSelectAccount = (id) => {
    const nextId = Number(id);
    setSelectedAccountId(nextId);
    const match = playbooks.find((p) => p.account_id === nextId);
    if (match) {
      setEmailSubject(match.email_draft?.subject || '');
      setEmailBody(match.email_draft?.body || '');
      setProposedDt(match.executive_review?.proposed_datetime || '');
    }
  };

  const handleGenerate = async () => {
    if (!currentItem) return;
    setGenerating(true);
    try {
      const res = await generateRetentionPlaybook(currentItem.account_id);
      notify?.({
        type: 'success',
        title: 'Retention Playbook Ready',
        message: `Generated review proposal, personalized Jinja2 email, and CSM task for ${currentItem.company_name}.`,
      });
      await loadAll(currentItem.account_id);
      if (res.email_draft) {
        setEmailSubject(res.email_draft.subject);
        setEmailBody(res.email_draft.body);
      }
      if (res.executive_review) {
        setProposedDt(res.executive_review.proposed_datetime || '');
      }
    } catch (err) {
      notify?.({
        type: 'error',
        title: 'Generation Failed',
        message: err?.response?.data?.error || 'Could not generate playbook.',
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleScheduleReview = async (e) => {
    e.preventDefault();
    if (!currentItem || !proposedDt) return;
    setScheduling(true);
    try {
      await scheduleExecutiveReview(currentItem.account_id, { proposed_datetime: proposedDt });
      notify?.({
        type: 'success',
        title: 'Executive Review Scheduled',
        message: `Marked review as Scheduled for ${currentItem.company_name}.`,
      });
      await loadAll(currentItem.account_id);
    } catch (err) {
      notify?.({
        type: 'error',
        title: 'Scheduling Failed',
        message: err?.response?.data?.error || 'Could not schedule review.',
      });
    } finally {
      setScheduling(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!currentItem) return;
    setSavingEmail(true);
    try {
      await saveRetentionEmail(currentItem.account_id, {
        subject: emailSubject,
        body: emailBody,
        status: 'Saved Draft',
      });
      notify?.({
        type: 'success',
        title: 'Draft Saved',
        message: `Saved personalized outreach draft for ${currentItem.company_name} in SQLite.`,
      });
      await loadAll(currentItem.account_id);
    } catch (err) {
      notify?.({
        type: 'error',
        title: 'Save Failed',
        message: err?.response?.data?.error || 'Could not save email draft.',
      });
    } finally {
      setSavingEmail(false);
    }
  };

  const handleCopyEmail = async () => {
    const full = `Subject: ${emailSubject}\n\n${emailBody}`;
    try {
      await navigator.clipboard.writeText(full);
      notify?.({
        type: 'success',
        title: 'Copied to Clipboard',
        message: 'Retention email subject and body copied.',
      });
    } catch {
      notify?.({
        type: 'error',
        title: 'Copy Unavailable',
        message: 'Please copy directly from the editor.',
      });
    }
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!currentItem || !newTaskTitle.trim()) return;
    try {
      await createTask({
        account_id: currentItem.account_id,
        title: newTaskTitle.trim(),
        priority: newTaskPriority,
        due_date: newTaskDue,
        assigned_csm: currentItem.csm_name,
      });
      setNewTaskTitle('');
      notify?.({
        type: 'success',
        title: 'CSM Task Created',
        message: `Assigned urgent task to ${currentItem.csm_name}.`,
      });
      await refreshTasks();
    } catch (err) {
      notify?.({
        type: 'error',
        title: 'Task Creation Failed',
        message: err?.response?.data?.error || 'Could not create task.',
      });
    }
  };

  const handleUpdateTaskStatus = async (task, nextStatus) => {
    try {
      await updateTask(task.id, { status: nextStatus });
      notify?.({
        type: 'success',
        title: 'Task Updated',
        message: `${task.task_code} marked as ${nextStatus}.`,
      });
      await refreshTasks();
    } catch (err) {
      notify?.({
        type: 'error',
        title: 'Task Update Failed',
        message: err?.response?.data?.error || 'Could not update task.',
      });
    }
  };

  if (loading && playbooks.length === 0) {
    return <Loading message="Loading retention workflows and tasks..." rows={6} />;
  }

  const review = currentItem?.executive_review;
  const emailDraft = currentItem?.email_draft;

  return (
    <div>
      <div className="riq-page-header">
        <div>
          <h1 className="riq-page-title">Automated Retention Playbooks</h1>
          <p className="riq-page-subtitle">
            Generate structured executive reviews, personalized Jinja2 outreach drafts, and tracked CSM recovery tasks.
          </p>
        </div>

        <div className="d-flex flex-wrap align-items-center gap-2">
          <select
            className="riq-select"
            style={{ width: 'auto', minWidth: '240px' }}
            value={selectedAccountId || ''}
            onChange={(e) => handleSelectAccount(e.target.value)}
            aria-label="Select customer account"
          >
            {playbooks.map((pb) => (
              <option key={pb.account_id} value={pb.account_id}>
                {pb.company_name} ({pb.risk_level} · {pb.health_score}/100)
              </option>
            ))}
          </select>

          <button
            type="button"
            className="riq-btn riq-btn-primary btn-sm"
            disabled={generating || !currentItem}
            onClick={handleGenerate}
          >
            <Sparkles size={15} />
            <span>{generating ? 'Generating...' : 'Generate Retention Playbook'}</span>
          </button>
        </div>
      </div>

      {currentItem && (
        <div className="riq-card mb-3">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
            <div>
              <div className="d-flex align-items-center gap-3">
                <h2 className="riq-card-title" style={{ fontSize: '17px' }}>{currentItem.company_name}</h2>
                <RiskBadge level={currentItem.risk_level} />
                <span className="font-mono-num text-muted" style={{ fontSize: '12.5px' }}>
                  Health {currentItem.health_score}/100 · Churn {currentItem.churn_probability}%
                </span>
              </div>
              <div className="mt-1" style={{ fontSize: '13px', color: 'var(--riq-text)' }}>
                Primary Trigger: <strong>{currentItem.primary_root_cause}</strong> · Owner: {currentItem.csm_name}
              </div>
            </div>
            <button
              type="button"
              className="riq-btn riq-btn-secondary riq-btn-sm"
              onClick={() => navigate(`/accounts/${currentItem.account_id}`)}
            >
              <span>Inspect Account</span>
              <ExternalLink size={13} />
            </button>
          </div>
        </div>
      )}

      {/* Action 1 & Action 2 */}
      <div className="row g-3 mb-3">
        {/* ACTION 1: EXECUTIVE REVIEW */}
        <div className="col-lg-5">
          <div className="riq-card h-100">
            <div className="riq-card-header">
              <div>
                <h2 className="riq-card-title d-flex align-items-center gap-2">
                  <CalendarCheck size={16} />
                  <span>Action 1: Executive Review</span>
                </h2>
                <p className="riq-card-subtitle">
                  Workflow Status:{' '}
                  <strong style={{ color: review?.status === 'Scheduled' ? 'var(--riq-success)' : 'var(--riq-primary)' }}>
                    {review?.status || 'Not Generated'}
                  </strong>
                  {review?.scheduled_at ? ` · Confirmed ${review.scheduled_at}` : ''}
                </p>
              </div>
            </div>

            {!review ? (
              <EmptyState
                title="No executive review generated yet"
                description="Click 'Generate Retention Playbook' above to assemble an escalation agenda and attendee list."
                actionLabel="Generate Playbook"
                onAction={handleGenerate}
              />
            ) : (
              <div className="d-flex flex-column gap-3">
                <div>
                  <div className="riq-stat-label">Meeting Objective</div>
                  <div className="fw-semibold" style={{ fontSize: '13px', color: 'var(--riq-navy)' }}>
                    {review.objective}
                  </div>
                </div>
                <div>
                  <div className="riq-stat-label">Reason for Escalation</div>
                  <div style={{ fontSize: '12.5px' }}>{review.escalation_reason}</div>
                </div>
                <div>
                  <div className="riq-stat-label">Suggested Agenda</div>
                  <ul className="mb-0 ps-3" style={{ fontSize: '12.5px' }}>
                    {(review.agenda || []).map((ag, i) => (
                      <li key={i} className="mb-1">{ag}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="riq-stat-label">Recommended Attendees</div>
                  <div style={{ fontSize: '12.5px', color: 'var(--riq-text)' }}>
                    {(review.attendees || []).join(' · ')}
                  </div>
                </div>

                <form onSubmit={handleScheduleReview} className="pt-2 border-top d-flex flex-column gap-2">
                  <label className="form-label fw-semibold mb-0" style={{ fontSize: '12.5px' }}>
                    Proposed Date &amp; Time (Simulated Calendar Workflow)
                  </label>
                  <div className="d-flex gap-2">
                    <input
                      type="datetime-local"
                      required
                      className="riq-input"
                      value={proposedDt}
                      onChange={(e) => setProposedDt(e.target.value)}
                    />
                    <button type="submit" className="riq-btn riq-btn-primary riq-btn-sm" disabled={scheduling}>
                      {scheduling ? 'Saving...' : review.status === 'Scheduled' ? 'Update Time' : 'Mark Scheduled'}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>

        {/* ACTION 2: PERSONALIZED RETENTION EMAIL */}
        <div className="col-lg-7">
          <div className="riq-card h-100">
            <div className="riq-card-header">
              <div>
                <h2 className="riq-card-title d-flex align-items-center gap-2">
                  <Mail size={16} />
                  <span>Action 2: Personalized Retention Email</span>
                </h2>
                <p className="riq-card-subtitle">
                  Rendered via Jinja2 from account telemetry · State:{' '}
                  <strong style={{ color: emailDraft?.status === 'Saved Draft' ? 'var(--riq-success)' : 'var(--riq-primary)' }}>
                    {emailDraft?.status || 'Not Generated'}
                  </strong>
                </p>
              </div>
              {emailDraft && (
                <span className="font-mono-num" style={{ fontSize: '11.5px', color: 'var(--riq-muted)' }}>
                  To: {emailDraft.recipient_email}
                </span>
              )}
            </div>

            {!emailDraft ? (
              <EmptyState
                title="No retention email generated yet"
                description="Generate the retention playbook to draft an empathetic, account-specific outreach email."
                actionLabel="Generate Email Draft"
                onAction={handleGenerate}
              />
            ) : (
              <div className="d-flex flex-column gap-2">
                <div>
                  <label className="form-label fw-semibold mb-1" style={{ fontSize: '12px' }}>
                    Email Subject
                  </label>
                  <input
                    type="text"
                    className="riq-input"
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                  />
                </div>
                <div>
                  <label className="form-label fw-semibold mb-1" style={{ fontSize: '12px' }}>
                    Email Body (Review &amp; customize before sending manually)
                  </label>
                  <textarea
                    rows={12}
                    className="riq-textarea"
                    style={{ lineHeight: 1.5 }}
                    value={emailBody}
                    onChange={(e) => setEmailBody(e.target.value)}
                  />
                </div>
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 pt-2">
                  <span style={{ fontSize: '12px', color: 'var(--riq-muted)' }}>
                    Manual review enforced — RetainIQ never sends customer emails automatically.
                  </span>
                  <div className="d-flex gap-2">
                    <button type="button" className="riq-btn riq-btn-secondary riq-btn-sm" onClick={handleCopyEmail}>
                      <Copy size={14} />
                      <span>Copy Email</span>
                    </button>
                    <button
                      type="button"
                      className="riq-btn riq-btn-primary riq-btn-sm"
                      disabled={savingEmail}
                      onClick={handleSaveDraft}
                    >
                      <Save size={14} />
                      <span>{savingEmail ? 'Saving...' : 'Mark as Draft'}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ACTION 3: URGENT CSM TASK MANAGER */}
      <div className="riq-card">
        <div className="riq-card-header flex-wrap">
          <div>
            <h2 className="riq-card-title d-flex align-items-center gap-2">
              <CheckSquare size={16} />
              <span>Action 3: CSM Retention Task Queue</span>
            </h2>
            <p className="riq-card-subtitle">Persisted in SQLite with priority filtering and overdue tracking</p>
          </div>

          <div className="d-flex flex-wrap align-items-center gap-2">
            <select
              className="riq-select"
              style={{ width: 'auto', minWidth: '130px' }}
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
            >
              <option value="All">All Priorities</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
            </select>

            <button
              type="button"
              className={`riq-btn riq-btn-sm ${overdueOnly ? 'riq-btn-danger' : 'riq-btn-secondary'}`}
              onClick={() => setOverdueOnly((v) => !v)}
            >
              {overdueOnly ? 'Showing Overdue Only' : 'Filter Overdue'}
            </button>
          </div>
        </div>

        {/* Quick Task Creation Form */}
        <form onSubmit={handleCreateTask} className="row g-2 mb-3 pb-3 border-bottom align-items-end">
          <div className="col-md-6">
            <label className="form-label fw-semibold mb-1" style={{ fontSize: '12px' }}>
              Add Urgent Task for {currentItem?.company_name || 'Selected Account'}
            </label>
            <input
              type="text"
              className="riq-input"
              placeholder="e.g., Confirm engineering hotfix ETA for SSO assertion bug..."
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
            />
          </div>
          <div className="col-6 col-md-2">
            <label className="form-label fw-semibold mb-1" style={{ fontSize: '12px' }}>Priority</label>
            <select className="riq-select" value={newTaskPriority} onChange={(e) => setNewTaskPriority(e.target.value)}>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
            </select>
          </div>
          <div className="col-6 col-md-2">
            <label className="form-label fw-semibold mb-1" style={{ fontSize: '12px' }}>Due Date</label>
            <input type="date" className="riq-input" value={newTaskDue} onChange={(e) => setNewTaskDue(e.target.value)} />
          </div>
          <div className="col-md-2">
            <button type="submit" className="riq-btn riq-btn-primary w-100">
              <Plus size={14} />
              <span>Create Task</span>
            </button>
          </div>
        </form>

        {tasks.length === 0 ? (
          <EmptyState title="No tasks match active filters" description="Create a new task above or clear your priority/overdue filters." />
        ) : (
          <div className="riq-table-wrap">
            <table className="riq-table">
              <thead>
                <tr>
                  <th>Task</th>
                  <th>Customer</th>
                  <th>Assigned CSM</th>
                  <th>Priority</th>
                  <th>Due Date</th>
                  <th>Status</th>
                  <th className="num">Update</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map((t) => (
                  <tr key={t.id}>
                    <td style={{ maxWidth: '340px' }}>
                      <div className="fw-semibold" style={{ color: 'var(--riq-navy)' }}>
                        {t.task_code}: {t.title}
                      </div>
                      <div style={{ fontSize: '11.5px', color: 'var(--riq-muted)' }}>{t.description}</div>
                    </td>
                    <td>{t.company_name}</td>
                    <td>{t.assigned_csm}</td>
                    <td>
                      <span
                        className="fw-semibold"
                        style={{ color: t.priority === 'Critical' ? 'var(--riq-critical)' : t.priority === 'High' ? 'var(--riq-warning-text)' : 'var(--riq-text)' }}
                      >
                        {t.priority}
                      </span>
                    </td>
                    <td>
                      <span className="font-mono-num" style={{ color: t.is_overdue ? 'var(--riq-critical)' : 'var(--riq-text)', fontWeight: t.is_overdue ? 700 : 400 }}>
                        {t.due_date}
                        {t.is_overdue ? ' (Overdue)' : ''}
                      </span>
                    </td>
                    <td>
                      <span style={{ color: t.status === 'Completed' ? 'var(--riq-success)' : 'var(--riq-navy)', fontWeight: 600 }}>
                        {t.status}
                      </span>
                    </td>
                    <td className="num">
                      <div className="d-inline-flex gap-1">
                        {t.status === 'Open' && (
                          <button
                            type="button"
                            className="riq-btn riq-btn-secondary riq-btn-sm"
                            onClick={() => handleUpdateTaskStatus(t, 'In Progress')}
                          >
                            Start
                          </button>
                        )}
                        {t.status !== 'Completed' ? (
                          <button
                            type="button"
                            className="riq-btn riq-btn-primary riq-btn-sm"
                            onClick={() => handleUpdateTaskStatus(t, 'Completed')}
                          >
                            Complete
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="riq-btn riq-btn-secondary riq-btn-sm"
                            onClick={() => handleUpdateTaskStatus(t, 'Open')}
                          >
                            Reopen
                          </button>
                        )}
                      </div>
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
