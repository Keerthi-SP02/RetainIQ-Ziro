import axios from 'axios';

function resolveBaseUrl() {
  const configured = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
  if (!configured) return '';

  if (typeof window !== 'undefined') {
    const pointsToLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(configured);
    const pageIsLocal =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

    // Never allow a localhost VITE_API_URL to hijack a hosted origin (Cloud Run / Vercel)
    // or the unified port-3000 server that already proxies /api/* to Python.
    if (pointsToLocalhost && (!pageIsLocal || window.location.port === '3000')) {
      return '';
    }
  }

  return configured;
}

const RAW_BASE_URL = resolveBaseUrl();

const api = axios.create({
  baseURL: RAW_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export function getApiBaseUrl() {
  return RAW_BASE_URL;
}

export async function fetchHealth() {
  const { data } = await api.get('/api/health');
  return data;
}

export async function fetchDashboard(params = {}) {
  const { data } = await api.get('/api/dashboard', { params });
  return data;
}

export async function fetchAccounts(params = {}) {
  const { data } = await api.get('/api/accounts', { params });
  return data;
}

export async function fetchAccountDetail(accountId) {
  const { data } = await api.get(`/api/accounts/${accountId}`);
  return data;
}

export async function fetchAccountHealth(accountId) {
  const { data } = await api.get(`/api/accounts/${accountId}/health`);
  return data;
}

export async function fetchAccountDiagnosis(accountId) {
  const { data } = await api.get(`/api/accounts/${accountId}/diagnosis`);
  return data;
}

export async function fetchAccountBriefing(accountId) {
  const { data } = await api.get(`/api/accounts/${accountId}/briefing`);
  return data;
}

export function getBriefingPdfUrl(accountId) {
  return `${RAW_BASE_URL}/api/accounts/${accountId}/briefing/pdf`;
}

export async function fetchRiskAnalysis() {
  const { data } = await api.get('/api/risk-analysis');
  return data;
}

export async function fetchPlaybooks() {
  const { data } = await api.get('/api/retention/playbooks');
  return data;
}

export async function generateRetentionPlaybook(accountId) {
  const { data } = await api.post(`/api/retention/generate/${accountId}`);
  return data;
}

export async function saveRetentionEmail(accountId, payload) {
  const { data } = await api.post(`/api/retention/email/${accountId}`, payload);
  return data;
}

export async function scheduleExecutiveReview(accountId, payload) {
  const { data } = await api.post(`/api/retention/schedule-review/${accountId}`, payload);
  return data;
}

export async function fetchTasks(params = {}) {
  const { data } = await api.get('/api/tasks', { params });
  return data;
}

export async function createTask(payload) {
  const { data } = await api.post('/api/tasks', payload);
  return data;
}

export async function updateTask(taskId, payload) {
  const { data } = await api.put(`/api/tasks/${taskId}`, payload);
  return data;
}

export async function simulateRetention(accountId, resolvedTicketIds) {
  const { data } = await api.post(`/api/simulate/${accountId}`, {
    resolved_ticket_ids: resolvedTicketIds,
  });
  return data;
}

export async function fetchActivities(params = {}) {
  const { data } = await api.get('/api/activities', { params });
  return data;
}

export async function fetchSettings() {
  const { data } = await api.get('/api/settings');
  return data;
}

export async function updateSettings(payload) {
  const { data } = await api.put('/api/settings', payload);
  return data;
}

export async function resetDemoData() {
  const { data } = await api.post('/api/demo/reset');
  return data;
}

export default api;
