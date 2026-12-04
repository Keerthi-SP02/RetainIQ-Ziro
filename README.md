# RetainIQ — Customer Churn Intelligence & Retention Agent

> **Spot the Signals. Save the Relationships.**

RetainIQ is an explainable, rule-based B2B SaaS Customer Health Intelligence and Retention Agent platform. It aggregates product usage telemetry, support ticket aging, CSAT survey shifts, billing delays, and contract renewal windows into transparent health scores, root-cause diagnoses, automated retention playbooks, non-destructive What-If simulations, and printable CSM meeting briefings.

> **Technical Note:** RetainIQ uses an explainable, deterministic rule-based scoring and diagnostic agent rather than a statistical machine-learning prediction model. Its churn probability metric is a transparent simulated heuristic estimate designed for Customer Success triage.

---

## Key Capabilities

- **Weighted Health Scoring Engine (`0–100`)**: Product Engagement (30 pts), Support Ticket Health (25 pts), Customer Satisfaction (20 pts), Billing Health (15 pts), and Renewal Proximity Readiness (10 pts).
- **Explainable Root-Cause Diagnosis Agent**: Evaluates 5 causal heuristic rules (Product Experience, Support Dissatisfaction, Billing Friction, Low Adoption, Renewal Risk) with ranked secondary factors, supporting evidence, and confidence levels.
- **Automated Retention Playbook Workflow**:
  1. Proposed & schedulable Executive Escalation Review
  2. Jinja2-rendered personalized recovery email (editable draft + copy, never auto-sent)
  3. SQLite-backed Urgent CSM Task creation, priority filtering, and completion tracking
- **What-If Retention Simulator**: Non-destructive in-memory simulator calculating how resolving specific bugs changes Health Score, Risk Classification, and Churn Probability.
- **CSM Meeting Briefing Generator**: 12-section executive briefing sheet with browser Print and pure-Python PDF export.

---

## Project Structure

```text
├── backend/
│   ├── app.py                   # Flask + Flask-CORS production entrypoint
│   ├── local_server.py          # Zero-dependency Python HTTP wrapper for local sandbox
│   ├── config.py                # Environment configuration
│   ├── database.py              # SQLite schema & connection helper
│   ├── models.py                # Account context loaders & models
│   ├── seed_data.py             # 16 realistic B2B SaaS accounts (NovaTech, CloudSphere, Apex, etc.)
│   ├── routes/                  # Modular Flask blueprints & shared API handlers
│   ├── services/                # Scoring, churn heuristic, diagnosis, retention, simulator, PDF briefing
│   ├── templates/               # Jinja2 retention email template
│   └── requirements.txt
├── src/
│   ├── components/              # Sidebar, Topbar, StatCard, RiskBadge, HealthScore, DataTable, Charts
│   ├── pages/                   # Login, Dashboard, Accounts, AccountDetails, RiskAnalysis, Playbooks, Simulator, Briefings, Activities, Settings
│   ├── services/api.js          # Axios client using VITE_API_URL
│   └── styles/                  # global.css, dashboard.css, components.css
├── vercel.json                  # Vercel React Router SPA fallback
├── render.yaml                  # Render Flask backend service config
└── .env.example                 # Frontend environment variable template
```

---

## Local Development

### 1. Unified Preview (Node + Python 3)
```bash
npm install
npm run dev
```

### 2. Standalone Flask Backend + Vite Frontend
**Backend:**
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python app.py
```

**Frontend:**
```bash
cp .env.example .env
# Set VITE_API_URL=http://localhost:5000
npm install
npm run dev
```

---

## Deployment Guide

### Backend on Render
1. Push this repository to GitHub.
2. In Render, create a **New Web Service** (or import `render.yaml`).
3. Set **Root Directory** to `backend`.
4. **Build Command:** `pip install -r requirements.txt`
5. **Start Command:** `gunicorn app:app --bind 0.0.0.0:$PORT`
6. Set environment variables:
   - `FLASK_ENV=production`
   - `CORS_ORIGINS=https://your-vercel-app.vercel.app`
   - `DATABASE_PATH=/tmp/retainiq.db` (or attach a Render Persistent Disk path)
7. Note on SQLite persistence: Render's default container filesystem is ephemeral. For this demonstration app, SQLite initializes and seeds automatically on startup; attach a Render Persistent Disk if you need edits, tasks, and drafts to survive redeployments.

### Frontend on Vercel
1. Import the repository into Vercel (uses root `package.json` and `vercel.json`).
2. **Build Command:** `npm run build`
3. **Output Directory:** `dist`
4. Add Environment Variable:
   - `VITE_API_URL=https://your-render-backend.onrender.com`
5. Deploy — `vercel.json` handles React Router fallback routing automatically.

---

## Demonstration Walkthrough (NovaTech Solutions)
1. Start on **Overview Dashboard** and locate **NovaTech Solutions** in Critical Risk (`Health ~37/100`, `48%` login decline, `2` critical + `3` high bugs, `18` days to renewal).
2. Click **NovaTech Solutions** to inspect the **Health Score Breakdown** and **Agent Root-Cause Diagnosis** (`RULE_1_PRODUCT_EXPERIENCE`).
3. Click **Trigger Retention Playbook** to generate an Executive Review schedule, Jinja2 personalized recovery email draft, and Urgent CSM Task.
4. Open **What-If Simulator**, select NovaTech's unresolved bugs, and demonstrate the live score jump from Critical (`37`) to Medium (`65`) without altering stored account data.
5. Open **Meeting Briefings** to review or download the 12-section PDF pre-meeting brief.
