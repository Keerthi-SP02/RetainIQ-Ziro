import threading
from datetime import date, datetime, timedelta, timezone
from database import init_schema
from models import load_all_account_contexts
from services.health_engine import calculate_health_score
from services.churn_engine import calculate_churn_probability
from services.diagnosis_agent import diagnose_account
from services.retention_agent import generate_retention_playbook

_SEED_LOCK = threading.Lock()


def _iso_offset(days_delta: int) -> str:
    return (date.today() + timedelta(days=days_delta)).isoformat()


def _ts_offset(hours_delta: int) -> str:
    return (datetime.now(timezone.utc) + timedelta(hours=hours_delta)).strftime("%Y-%m-%d %H:%M:%S")


def get_seed_accounts():
    return [
        # DEMO 1: NovaTech Solutions (Critical, 48% login drop, 2 critical + 3 high bugs, low CSAT, upcoming renewal)
        {
            "account_code": "ACC-1001",
            "company_name": "NovaTech Solutions",
            "industry": "FinTech Infrastructure",
            "segment": "Enterprise",
            "csm_name": "Ananya Deshmukh",
            "contact_name": "Siddharth Malhotra",
            "contact_role": "VP of Operations",
            "contact_email": "smalhotra@novatech-solutions.example",
            "subscription_plan": "Enterprise Annual",
            "mrr": 750000.0,
            "acv": 9000000.0,
            "contract_start_date": _iso_offset(-347),
            "renewal_date": _iso_offset(18),
            "licensed_users": 120,
            "active_users": 56,
            "previous_health_score": 74.0,
            "weekly_logins": [310, 298, 285, 292, 188, 165, 142, 121],
            "tickets": [
                {
                    "ticket_code": "TKT-4812",
                    "title": "SSO SAML assertion loop locking out finance reviewers",
                    "description": "Enterprise Okta SSO users are redirected to an expired session screen during month-end close.",
                    "priority": "Critical",
                    "status": "Open",
                    "module": "Identity & SSO",
                    "days_unresolved": 16,
                },
                {
                    "ticket_code": "TKT-4839",
                    "title": "Batch ledger export times out above 25k rows",
                    "description": "Scheduled nightly CSV/Parquet export jobs abort with 504 gateway timeout after 90 seconds.",
                    "priority": "Critical",
                    "status": "In Progress",
                    "module": "Data Export Pipeline",
                    "days_unresolved": 14,
                },
                {
                    "ticket_code": "TKT-4864",
                    "title": "Audit trail filter resets when switching workspace tabs",
                    "description": "Compliance reviewers lose active date filters across tab changes.",
                    "priority": "High",
                    "status": "Open",
                    "module": "Compliance Audit",
                    "days_unresolved": 11,
                },
                {
                    "ticket_code": "TKT-4877",
                    "title": "Webhook retry queue stalls on HTTP 429 bursts",
                    "description": "Downstream ERP webhook retries fail to respect exponential backoff headers.",
                    "priority": "High",
                    "status": "Open",
                    "module": "Integrations",
                    "days_unresolved": 9,
                },
                {
                    "ticket_code": "TKT-4891",
                    "title": "Role permission matrix fails to save custom viewer scopes",
                    "description": "Read-only auditor role reverts to default permissions after saving.",
                    "priority": "High",
                    "status": "Open",
                    "module": "Access Control",
                    "days_unresolved": 8,
                },
            ],
            "csat": {
                "latest_score": 2.6,
                "previous_score": 4.2,
                "feedback": "Export timeouts and SSO login loops are disrupting our weekly close; we need concrete engineering dates before renewal.",
            },
            "billing": {
                "invoice_number": "INV-2026-8812",
                "invoice_status": "Paid",
                "outstanding_amount": 0.0,
                "days_overdue": 0,
                "late_payments_last_12m": 0,
                "payment_history_summary": "All invoices paid on time via ACH.",
                "due_date": _iso_offset(-12),
            },
        },
        # DEMO 2: CloudSphere (Medium risk, moderate login decline, high priority tickets, softening CSAT)
        {
            "account_code": "ACC-1002",
            "company_name": "CloudSphere",
            "industry": "Cloud DevOps",
            "segment": "Mid-Market",
            "csm_name": "Rohan Kulkarni",
            "contact_name": "Priya Nair",
            "contact_role": "Director of Platform Engineering",
            "contact_email": "priya.nair@cloudsphere.example",
            "subscription_plan": "Growth Annual",
            "mrr": 340000.0,
            "acv": 4080000.0,
            "contract_start_date": _iso_offset(-311),
            "renewal_date": _iso_offset(54),
            "licensed_users": 75,
            "active_users": 41,
            "previous_health_score": 73.0,
            "weekly_logins": [210, 204, 198, 196, 174, 162, 150, 146],
            "tickets": [
                {
                    "ticket_code": "TKT-4904",
                    "title": "Terraform drift alert notifications firing duplicate Slack threads",
                    "description": "Channels receive 4–6 duplicate drift summaries per deploy run.",
                    "priority": "High",
                    "status": "Open",
                    "module": "Alerting & Webhooks",
                    "days_unresolved": 11,
                },
                {
                    "ticket_code": "TKT-4918",
                    "title": "Dashboard latency spikes on multi-cluster cost rollup",
                    "description": "Queries across >15 Kubernetes clusters take 18+ seconds to render.",
                    "priority": "High",
                    "status": "In Progress",
                    "module": "Analytics Engine",
                    "days_unresolved": 8,
                },
                {
                    "ticket_code": "TKT-4929",
                    "title": "Custom SLA tagging rules ignore staging namespace exclusions",
                    "description": "Staging workloads appear inside production SLA compliance reports.",
                    "priority": "Medium",
                    "status": "Open",
                    "module": "Reporting",
                    "days_unresolved": 6,
                },
            ],
            "csat": {
                "latest_score": 3.3,
                "previous_score": 4.0,
                "feedback": "Core product is useful, though slow rollup charts and noisy alerts are frustrating team leads.",
            },
            "billing": {
                "invoice_number": "INV-2026-8840",
                "invoice_status": "Paid",
                "outstanding_amount": 0.0,
                "days_overdue": 0,
                "late_payments_last_12m": 0,
                "payment_history_summary": "Consistent on-time credit card auto-pay.",
                "due_date": _iso_offset(-20),
            },
        },
        # DEMO 3: Apex Analytics (Healthy account, stable/growing usage, 0 critical bugs, high CSAT, paid)
        {
            "account_code": "ACC-1003",
            "company_name": "Apex Analytics",
            "industry": "Business Intelligence",
            "segment": "Enterprise",
            "csm_name": "Ananya Deshmukh",
            "contact_name": "Kavita Subramanian",
            "contact_role": "Chief Data Officer",
            "contact_email": "ksubramanian@apexanalytics.example",
            "subscription_plan": "Enterprise Annual",
            "mrr": 910000.0,
            "acv": 10920000.0,
            "contract_start_date": _iso_offset(-220),
            "renewal_date": _iso_offset(145),
            "licensed_users": 150,
            "active_users": 128,
            "previous_health_score": 89.0,
            "weekly_logins": [410, 418, 425, 430, 442, 448, 455, 464],
            "tickets": [
                {
                    "ticket_code": "TKT-4710",
                    "title": "Request additional Snowflake warehouse role mapping",
                    "description": "Completed schema permission walkthrough with solutions architect.",
                    "priority": "Low",
                    "status": "Resolved",
                    "module": "Data Connectors",
                    "days_unresolved": 0,
                }
            ],
            "csat": {
                "latest_score": 4.8,
                "previous_score": 4.6,
                "feedback": "Rollout across our regional BI teams exceeded adoption targets; executive dashboards are central to weekly reviews.",
            },
            "billing": {
                "invoice_number": "INV-2026-8701",
                "invoice_status": "Paid",
                "outstanding_amount": 0.0,
                "days_overdue": 0,
                "late_payments_last_12m": 0,
                "payment_history_summary": "Zero late payments over 24-month tenure.",
                "due_date": _iso_offset(-40),
            },
        },
        # 4. FinEdge Systems (Critical: billing friction + renewal in 24d + drop + bugs)
        {
            "account_code": "ACC-1004",
            "company_name": "FinEdge Systems",
            "industry": "Financial Services",
            "segment": "Enterprise",
            "csm_name": "Vikramaditya Nair",
            "contact_name": "Arjun Sengupta",
            "contact_role": "SVP Treasury Technology",
            "contact_email": "asengupta@finedge.example",
            "subscription_plan": "Enterprise Annual",
            "mrr": 620000.0,
            "acv": 7440000.0,
            "contract_start_date": _iso_offset(-341),
            "renewal_date": _iso_offset(24),
            "licensed_users": 95,
            "active_users": 38,
            "previous_health_score": 68.0,
            "weekly_logins": [240, 232, 224, 218, 162, 148, 132, 118],
            "tickets": [
                {
                    "ticket_code": "TKT-4845",
                    "title": "ACH reconciliation mismatch on multi-currency batches",
                    "description": "INR/USD settlement rounding introduces a ₹0.01 variance flagged by internal audit.",
                    "priority": "Critical",
                    "status": "Open",
                    "module": "Billing Reconciliation",
                    "days_unresolved": 18,
                },
                {
                    "ticket_code": "TKT-4899",
                    "title": "PDF statement watermark missing entity tax ID",
                    "description": "Generated compliance statements omit legal subsidiary registration code.",
                    "priority": "High",
                    "status": "Open",
                    "module": "Compliance Audit",
                    "days_unresolved": 12,
                },
            ],
            "csat": {
                "latest_score": 2.4,
                "previous_score": 3.8,
                "feedback": "Invoice discrepancies and unresolved reconciliation variances have stalled our renewal sign-off.",
            },
            "billing": {
                "invoice_number": "INV-2026-8790",
                "invoice_status": "Overdue",
                "outstanding_amount": 620000.0,
                "days_overdue": 34,
                "late_payments_last_12m": 3,
                "payment_history_summary": "3 delayed payments in the past 12 months due to PO approval disputes.",
                "due_date": _iso_offset(-34),
            },
        },
        # 5. BlueOrbit Technologies (Critical: low adoption + 55% usage drop + critical bug)
        {
            "account_code": "ACC-1005",
            "company_name": "BlueOrbit Technologies",
            "industry": "Supply Chain SaaS",
            "segment": "Mid-Market",
            "csm_name": "Meera Krishnan",
            "contact_name": "Karthik Rajagopal",
            "contact_role": "Head of Logistics Systems",
            "contact_email": "krajagopal@blueorbit.example",
            "subscription_plan": "Growth Annual",
            "mrr": 395000.0,
            "acv": 4740000.0,
            "contract_start_date": _iso_offset(-338),
            "renewal_date": _iso_offset(27),
            "licensed_users": 80,
            "active_users": 21,
            "previous_health_score": 64.0,
            "weekly_logins": [185, 180, 174, 168, 112, 94, 78, 68],
            "tickets": [
                {
                    "ticket_code": "TKT-4851",
                    "title": "Real-time fleet webhook listener drops payload on TLS renegotiation",
                    "description": "GPS telemetry ingestion skips updates during certificate rotation window.",
                    "priority": "Critical",
                    "status": "Open",
                    "module": "Telemetry Ingest",
                    "days_unresolved": 15,
                },
                {
                    "ticket_code": "TKT-4910",
                    "title": "Bulk CSV driver import rejects UTF-8 accented characters",
                    "description": "Regional fleet rosters fail validation on upload.",
                    "priority": "Medium",
                    "status": "Open",
                    "module": "Data Import",
                    "days_unresolved": 10,
                },
            ],
            "csat": {
                "latest_score": 2.7,
                "previous_score": 3.9,
                "feedback": "Regional dispatchers reverted to spreadsheets after telemetry drops.",
            },
            "billing": {
                "invoice_number": "INV-2026-8821",
                "invoice_status": "Overdue",
                "outstanding_amount": 395000.0,
                "days_overdue": 19,
                "late_payments_last_12m": 2,
                "payment_history_summary": "2 late payments over last 12 months.",
                "due_date": _iso_offset(-19),
            },
        },
        # 6. DataBridge Inc. (Critical: support dissatisfaction + low CSAT)
        {
            "account_code": "ACC-1006",
            "company_name": "DataBridge Inc.",
            "industry": "Data Integration",
            "segment": "Enterprise",
            "csm_name": "Rohan Kulkarni",
            "contact_name": "Neha Kapoor",
            "contact_role": "VP Data Engineering",
            "contact_email": "nkapoor@databridge.example",
            "subscription_plan": "Enterprise Annual",
            "mrr": 780000.0,
            "acv": 9360000.0,
            "contract_start_date": _iso_offset(-295),
            "renewal_date": _iso_offset(70),
            "licensed_users": 110,
            "active_users": 48,
            "previous_health_score": 71.0,
            "weekly_logins": [280, 272, 266, 260, 198, 176, 155, 144],
            "tickets": [
                {
                    "ticket_code": "TKT-4820",
                    "title": "Snowflake CDC connector stalls on schema evolution",
                    "description": "Adding nullable columns breaks incremental sync until manual reset.",
                    "priority": "Critical",
                    "status": "Open",
                    "module": "Data Connectors",
                    "days_unresolved": 19,
                },
                {
                    "ticket_code": "TKT-4860",
                    "title": "Lineage graph freezes on >500 downstream tables",
                    "description": "Browser tab consumes 4GB RAM rendering full DAG.",
                    "priority": "High",
                    "status": "Open",
                    "module": "Analytics Engine",
                    "days_unresolved": 15,
                },
                {
                    "ticket_code": "TKT-4888",
                    "title": "API key rotation endpoint returns 500 for service principals",
                    "description": "Automated secret rotation fails for CI pipelines.",
                    "priority": "High",
                    "status": "Open",
                    "module": "Identity & SSO",
                    "days_unresolved": 12,
                },
            ],
            "csat": {
                "latest_score": 2.2,
                "previous_score": 4.1,
                "feedback": "Tickets sit for weeks without actionable root-cause updates from engineering.",
            },
            "billing": {
                "invoice_number": "INV-2026-8855",
                "invoice_status": "Paid",
                "outstanding_amount": 0.0,
                "days_overdue": 0,
                "late_payments_last_12m": 0,
                "payment_history_summary": "Annual upfront payment settled.",
                "due_date": _iso_offset(-60),
            },
        },
        # 7. Vertex Digital (Medium: billing delay + slight engagement dip)
        {
            "account_code": "ACC-1007",
            "company_name": "Vertex Digital",
            "industry": "MarTech",
            "segment": "Mid-Market",
            "csm_name": "Meera Krishnan",
            "contact_name": "Aditya Joshi",
            "contact_role": "Director of Revenue Ops",
            "contact_email": "aditya@vertexdigital.example",
            "subscription_plan": "Growth Annual",
            "mrr": 270000.0,
            "acv": 3240000.0,
            "contract_start_date": _iso_offset(-344),
            "renewal_date": _iso_offset(21),
            "licensed_users": 60,
            "active_users": 36,
            "previous_health_score": 76.0,
            "weekly_logins": [160, 158, 155, 152, 142, 135, 128, 124],
            "tickets": [
                {
                    "ticket_code": "TKT-4932",
                    "title": "Attribution cohort export omits UTM campaign tags",
                    "description": "Quarterly marketing export drops nested campaign metadata.",
                    "priority": "Medium",
                    "status": "Open",
                    "module": "Data Export Pipeline",
                    "days_unresolved": 9,
                },
            ],
            "csat": {
                "latest_score": 3.7,
                "previous_score": 4.1,
                "feedback": "Good reporting features, waiting on billing entity update from finance.",
            },
            "billing": {
                "invoice_number": "INV-2026-8862",
                "invoice_status": "Overdue",
                "outstanding_amount": 270000.0,
                "days_overdue": 22,
                "late_payments_last_12m": 2,
                "payment_history_summary": "2 delayed invoice settlements following entity acquisition.",
                "due_date": _iso_offset(-22),
            },
        },
        # 8. GreenStack Software (Medium: low adoption, clean billing)
        {
            "account_code": "ACC-1008",
            "company_name": "GreenStack Software",
            "industry": "CleanTech SaaS",
            "segment": "SMB",
            "csm_name": "Vikramaditya Nair",
            "contact_name": "Shruti Iyer",
            "contact_role": "Product Operations Lead",
            "contact_email": "shruti@greenstack.example",
            "subscription_plan": "Standard Annual",
            "mrr": 145000.0,
            "acv": 1740000.0,
            "contract_start_date": _iso_offset(-280),
            "renewal_date": _iso_offset(85),
            "licensed_users": 45,
            "active_users": 16,
            "previous_health_score": 69.0,
            "weekly_logins": [110, 108, 102, 98, 76, 68, 62, 58],
            "tickets": [
                {
                    "ticket_code": "TKT-4940",
                    "title": "Onboarding checklist link returns 404 for invited analysts",
                    "description": "New seat invites land on stale workspace setup route.",
                    "priority": "High",
                    "status": "Open",
                    "module": "Onboarding",
                    "days_unresolved": 7,
                },
            ],
            "csat": {
                "latest_score": 3.5,
                "previous_score": 4.0,
                "feedback": "Several analysts haven't completed onboarding after our Q3 team reorganization.",
            },
            "billing": {
                "invoice_number": "INV-2026-8871",
                "invoice_status": "Paid",
                "outstanding_amount": 0.0,
                "days_overdue": 0,
                "late_payments_last_12m": 0,
                "payment_history_summary": "Auto-pay active and current.",
                "due_date": _iso_offset(-15),
            },
        },
        # 9. NexaCore (Healthy, renewing soon in 15 days — tests rule: don't auto-classify near renewal as critical!)
        {
            "account_code": "ACC-1009",
            "company_name": "NexaCore",
            "industry": "Cybersecurity",
            "segment": "Enterprise",
            "csm_name": "Ananya Deshmukh",
            "contact_name": "Rajeshwar Rao",
            "contact_role": "CISO",
            "contact_email": "rrao@nexacore.example",
            "subscription_plan": "Enterprise Annual",
            "mrr": 825000.0,
            "acv": 9900000.0,
            "contract_start_date": _iso_offset(-350),
            "renewal_date": _iso_offset(15),
            "licensed_users": 140,
            "active_users": 118,
            "previous_health_score": 87.0,
            "weekly_logins": [350, 355, 362, 360, 368, 374, 379, 386],
            "tickets": [],
            "csat": {
                "latest_score": 4.7,
                "previous_score": 4.6,
                "feedback": "Strong security compliance posture and responsive CSM support; renewal paperwork in legal review.",
            },
            "billing": {
                "invoice_number": "INV-2026-8803",
                "invoice_status": "Paid",
                "outstanding_amount": 0.0,
                "days_overdue": 0,
                "late_payments_last_12m": 0,
                "payment_history_summary": "On-time wire transfers.",
                "due_date": _iso_offset(-28),
            },
        },
        # 10. BrightPath Systems (Healthy)
        {
            "account_code": "ACC-1010",
            "company_name": "BrightPath Systems",
            "industry": "EdTech Enterprise",
            "segment": "Mid-Market",
            "csm_name": "Meera Krishnan",
            "contact_name": "Divya Menon",
            "contact_role": "VP Customer Operations",
            "contact_email": "dmenon@brightpath.example",
            "subscription_plan": "Growth Annual",
            "mrr": 310000.0,
            "acv": 3720000.0,
            "contract_start_date": _iso_offset(-190),
            "renewal_date": _iso_offset(175),
            "licensed_users": 85,
            "active_users": 71,
            "previous_health_score": 86.0,
            "weekly_logins": [220, 224, 228, 232, 238, 240, 245, 250],
            "tickets": [
                {
                    "ticket_code": "TKT-4952",
                    "title": "Add custom brand logo to exported executive reports",
                    "description": "Minor feature customization inquiry.",
                    "priority": "Low",
                    "status": "Open",
                    "module": "Reporting",
                    "days_unresolved": 3,
                },
            ],
            "csat": {
                "latest_score": 4.6,
                "previous_score": 4.5,
                "feedback": "Executive summary exports save our regional leads hours each week.",
            },
            "billing": {
                "invoice_number": "INV-2026-8890",
                "invoice_status": "Paid",
                "outstanding_amount": 0.0,
                "days_overdue": 0,
                "late_payments_last_12m": 0,
                "payment_history_summary": "All payments current.",
                "due_date": _iso_offset(-10),
            },
        },
        # 11. Meridian Cloud (Medium: engagement drop + 1 high ticket)
        {
            "account_code": "ACC-1011",
            "company_name": "Meridian Cloud",
            "industry": "Cloud Infrastructure",
            "segment": "Enterprise",
            "csm_name": "Rohan Kulkarni",
            "contact_name": "Nikhil Chatterjee",
            "contact_role": "Head of SRE",
            "contact_email": "nchatterjee@meridiancloud.example",
            "subscription_plan": "Enterprise Annual",
            "mrr": 560000.0,
            "acv": 6720000.0,
            "contract_start_date": _iso_offset(-250),
            "renewal_date": _iso_offset(115),
            "licensed_users": 100,
            "active_users": 52,
            "previous_health_score": 76.0,
            "weekly_logins": [260, 252, 244, 238, 206, 198, 188, 182],
            "tickets": [
                {
                    "ticket_code": "TKT-4945",
                    "title": "PagerDuty escalation policy sync delays by 12 minutes",
                    "description": "Incident webhook queue experiences lag during peak alert bursts.",
                    "priority": "High",
                    "status": "Open",
                    "module": "Alerting & Webhooks",
                    "days_unresolved": 10,
                },
                {
                    "ticket_code": "TKT-4958",
                    "title": "Prometheus exporter memory leak on v3.4 agent",
                    "description": "Sidecar pod memory climbs steadily after 72h uptime.",
                    "priority": "High",
                    "status": "Open",
                    "module": "Telemetry Ingest",
                    "days_unresolved": 6,
                },
            ],
            "csat": {
                "latest_score": 3.4,
                "previous_score": 4.1,
                "feedback": "Alert latency during incidents needs attention before Q1 SRE audit.",
            },
            "billing": {
                "invoice_number": "INV-2026-8899",
                "invoice_status": "Paid",
                "outstanding_amount": 0.0,
                "days_overdue": 0,
                "late_payments_last_12m": 0,
                "payment_history_summary": "Paid via annual wire.",
                "due_date": _iso_offset(-35),
            },
        },
        # 12. HarborPay (Healthy)
        {
            "account_code": "ACC-1012",
            "company_name": "HarborPay",
            "industry": "Payments",
            "segment": "Mid-Market",
            "csm_name": "Vikramaditya Nair",
            "contact_name": "Farhan Qureshi",
            "contact_role": "VP Risk & Compliance",
            "contact_email": "farhan@harborpay.example",
            "subscription_plan": "Growth Annual",
            "mrr": 420000.0,
            "acv": 5040000.0,
            "contract_start_date": _iso_offset(-155),
            "renewal_date": _iso_offset(210),
            "licensed_users": 70,
            "active_users": 61,
            "previous_health_score": 88.0,
            "weekly_logins": [195, 200, 202, 208, 212, 216, 220, 224],
            "tickets": [],
            "csat": {
                "latest_score": 4.9,
                "previous_score": 4.7,
                "feedback": "Best-in-class compliance workflows and fast CSM responsiveness.",
            },
            "billing": {
                "invoice_number": "INV-2026-8905",
                "invoice_status": "Paid",
                "outstanding_amount": 0.0,
                "days_overdue": 0,
                "late_payments_last_12m": 0,
                "payment_history_summary": "On-time ACH payments.",
                "due_date": _iso_offset(-8),
            },
        },
        # 13. PulseGrid (Medium: minor overdue + moderate usage decline + upcoming renewal)
        {
            "account_code": "ACC-1013",
            "company_name": "PulseGrid",
            "industry": "Energy Analytics",
            "segment": "Enterprise",
            "csm_name": "Ananya Deshmukh",
            "contact_name": "Sandeep Verma",
            "contact_role": "Director of Grid Operations",
            "contact_email": "sverma@pulsegrid.example",
            "subscription_plan": "Enterprise Annual",
            "mrr": 690000.0,
            "acv": 8280000.0,
            "contract_start_date": _iso_offset(-337),
            "renewal_date": _iso_offset(28),
            "licensed_users": 115,
            "active_users": 64,
            "previous_health_score": 72.0,
            "weekly_logins": [275, 268, 262, 255, 228, 218, 205, 198],
            "tickets": [
                {
                    "ticket_code": "TKT-4961",
                    "title": "Time-series aggregation window skips DST transition hour",
                    "description": "Hourly rollups show duplicate timestamp bucket during timezone shift.",
                    "priority": "High",
                    "status": "Open",
                    "module": "Analytics Engine",
                    "days_unresolved": 13,
                },
            ],
            "csat": {
                "latest_score": 3.6,
                "previous_score": 4.2,
                "feedback": "Team relies on PulseGrid telemetry, though time-series bug needs fixing prior to renewal.",
            },
            "billing": {
                "invoice_number": "INV-2026-8910",
                "invoice_status": "Overdue",
                "outstanding_amount": 690000.0,
                "days_overdue": 6,
                "late_payments_last_12m": 1,
                "payment_history_summary": "Invoice pending final AP batch run.",
                "due_date": _iso_offset(-6),
            },
        },
        # 14. StratosOps (Healthy)
        {
            "account_code": "ACC-1014",
            "company_name": "StratosOps",
            "industry": "Developer Tools",
            "segment": "SMB",
            "csm_name": "Meera Krishnan",
            "contact_name": "Pranav Kulkarni",
            "contact_role": "Engineering Manager",
            "contact_email": "pkulkarni@stratosops.example",
            "subscription_plan": "Standard Annual",
            "mrr": 125000.0,
            "acv": 1500000.0,
            "contract_start_date": _iso_offset(-120),
            "renewal_date": _iso_offset(245),
            "licensed_users": 35,
            "active_users": 31,
            "previous_health_score": 90.0,
            "weekly_logins": [98, 102, 105, 104, 110, 112, 115, 118],
            "tickets": [],
            "csat": {
                "latest_score": 4.7,
                "previous_score": 4.7,
                "feedback": "Fast, clean interface and super easy onboarding for new hires.",
            },
            "billing": {
                "invoice_number": "INV-2026-8918",
                "invoice_status": "Paid",
                "outstanding_amount": 0.0,
                "days_overdue": 0,
                "late_payments_last_12m": 0,
                "payment_history_summary": "Auto-pay active.",
                "due_date": _iso_offset(-5),
            },
        },
        # 15. Kinetix BioSaaS (Healthy)
        {
            "account_code": "ACC-1015",
            "company_name": "Kinetix BioSaaS",
            "industry": "Life Sciences",
            "segment": "Enterprise",
            "csm_name": "Rohan Kulkarni",
            "contact_name": "Dr. Maya Patel",
            "contact_role": "VP Clinical Informatics",
            "contact_email": "mpatel@kinetixbio.example",
            "subscription_plan": "Enterprise Annual",
            "mrr": 975000.0,
            "acv": 11700000.0,
            "contract_start_date": _iso_offset(-200),
            "renewal_date": _iso_offset(165),
            "licensed_users": 160,
            "active_users": 139,
            "previous_health_score": 92.0,
            "weekly_logins": [480, 486, 492, 498, 504, 512, 518, 525],
            "tickets": [],
            "csat": {
                "latest_score": 4.9,
                "previous_score": 4.8,
                "feedback": "Zero friction across our clinical trial analytics workspaces.",
            },
            "billing": {
                "invoice_number": "INV-2026-8924",
                "invoice_status": "Paid",
                "outstanding_amount": 0.0,
                "days_overdue": 0,
                "late_payments_last_12m": 0,
                "payment_history_summary": "All invoices paid ahead of terms.",
                "due_date": _iso_offset(-18),
            },
        },
        # 16. Cobalt Freight (Critical: overdue 38d + 44% usage drop + critical bug)
        {
            "account_code": "ACC-1016",
            "company_name": "Cobalt Freight",
            "industry": "Logistics & Freight",
            "segment": "Mid-Market",
            "csm_name": "Vikramaditya Nair",
            "contact_name": "Harish Bansal",
            "contact_role": "COO",
            "contact_email": "hbansal@cobaltfreight.example",
            "subscription_plan": "Growth Annual",
            "mrr": 360000.0,
            "acv": 4320000.0,
            "contract_start_date": _iso_offset(-316),
            "renewal_date": _iso_offset(49),
            "licensed_users": 65,
            "active_users": 24,
            "previous_health_score": 61.0,
            "weekly_logins": [172, 168, 160, 156, 114, 98, 86, 76],
            "tickets": [
                {
                    "ticket_code": "TKT-4801",
                    "title": "EDI 214 shipment status parser crashes on null carrier codes",
                    "description": "Port customs sync halts overnight batch ingestion for 40% of manifests.",
                    "priority": "Critical",
                    "status": "Open",
                    "module": "EDI Integrations",
                    "days_unresolved": 21,
                },
                {
                    "ticket_code": "TKT-4870",
                    "title": "Invoice PDF export drops detention fee line items",
                    "description": "Finance team manually edits exported PDFs before customer billing.",
                    "priority": "High",
                    "status": "Open",
                    "module": "Billing Reconciliation",
                    "days_unresolved": 14,
                },
            ],
            "csat": {
                "latest_score": 2.3,
                "previous_score": 3.6,
                "feedback": "EDI parser failures forced manual manifest entry; CFO paused invoice payment until resolved.",
            },
            "billing": {
                "invoice_number": "INV-2026-8765",
                "invoice_status": "Overdue",
                "outstanding_amount": 360000.0,
                "days_overdue": 38,
                "late_payments_last_12m": 3,
                "payment_history_summary": "Payment intentionally held pending EDI escalation fix.",
                "due_date": _iso_offset(-38),
            },
        },
    ]


def seed_database(conn, reset=False):
    with _SEED_LOCK:
        _seed_database_impl(conn, reset=reset)


def _seed_database_impl(conn, reset=False):
    init_schema(conn)

    if reset:
        for table in [
            "activities",
            "tasks",
            "email_drafts",
            "executive_reviews",
            "retention_playbooks",
            "billing_records",
            "csat_records",
            "tickets",
            "weekly_logins",
            "accounts",
            "agent_settings",
        ]:
            conn.execute(f"DELETE FROM {table}")
        conn.execute(
            "DELETE FROM sqlite_sequence WHERE name IN ('accounts','weekly_logins','tickets','csat_records','billing_records','retention_playbooks','email_drafts','executive_reviews','tasks','activities')"
        )
        conn.commit()

    existing_count = conn.execute("SELECT COUNT(*) AS c FROM accounts").fetchone()["c"]
    if existing_count > 0:
        return

    # Seed default settings
    default_settings = {
        "low_risk_threshold": "75",
        "medium_risk_threshold": "45",
        "auto_generate_playbooks": "true",
        "renewal_alert_window_days": "30",
        "csm_default_owner": "Ananya Deshmukh",
    }
    for k, v in default_settings.items():
        conn.execute("INSERT OR REPLACE INTO agent_settings (key, value) VALUES (?, ?)", (k, v))

    now_ts = _ts_offset(0)
    for acc in get_seed_accounts():
        cur = conn.execute(
            """
            INSERT INTO accounts (
                account_code, company_name, industry, segment, csm_name,
                contact_name, contact_role, contact_email, subscription_plan,
                mrr, acv, contract_start_date, renewal_date,
                licensed_users, active_users, previous_health_score, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                acc["account_code"],
                acc["company_name"],
                acc["industry"],
                acc["segment"],
                acc["csm_name"],
                acc["contact_name"],
                acc["contact_role"],
                acc["contact_email"],
                acc["subscription_plan"],
                acc["mrr"],
                acc["acv"],
                acc["contract_start_date"],
                acc["renewal_date"],
                acc["licensed_users"],
                acc["active_users"],
                acc["previous_health_score"],
                now_ts,
            ),
        )
        account_id = cur.lastrowid

        for idx, count in enumerate(acc["weekly_logins"]):
            week_num = idx + 1
            week_label = f"W{week_num}"
            conn.execute(
                "INSERT INTO weekly_logins (account_id, week_index, week_label, login_count) VALUES (?, ?, ?, ?)",
                (account_id, week_num, week_label, count),
            )

        for tk in acc["tickets"]:
            created_dt = _iso_offset(-int(tk["days_unresolved"]))
            conn.execute(
                """
                INSERT INTO tickets (ticket_code, account_id, title, description, priority, status, module, created_date, days_unresolved)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    tk["ticket_code"],
                    account_id,
                    tk["title"],
                    tk["description"],
                    tk["priority"],
                    tk["status"],
                    tk["module"],
                    created_dt,
                    tk["days_unresolved"],
                ),
            )

        conn.execute(
            """
            INSERT INTO csat_records (account_id, latest_score, previous_score, feedback, recorded_date)
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                account_id,
                acc["csat"]["latest_score"],
                acc["csat"]["previous_score"],
                acc["csat"]["feedback"],
                _iso_offset(-4),
            ),
        )

        b = acc["billing"]
        conn.execute(
            """
            INSERT INTO billing_records (
                account_id, invoice_number, invoice_status, outstanding_amount,
                days_overdue, late_payments_last_12m, payment_history_summary, due_date
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                account_id,
                b["invoice_number"],
                b["invoice_status"],
                b["outstanding_amount"],
                b["days_overdue"],
                b["late_payments_last_12m"],
                b["payment_history_summary"],
                b["due_date"],
            ),
        )

    conn.commit()

    # Seed realistic baseline activities and initial tasks + pre-generated playbook for FinEdge so Playbooks/Activity pages feel alive immediately
    contexts = load_all_account_contexts(conn)
    by_name = {c["company_name"]: c for c in contexts}

    # Pre-generate playbook for FinEdge Systems (so NovaTech stays ready for live demo trigger OR can be viewed/regenerated!)
    if "FinEdge Systems" in by_name:
        fe = by_name["FinEdge Systems"]
        fe_h = calculate_health_score(fe)
        fe_d = diagnose_account(fe, fe_h)
        generate_retention_playbook(conn, fe, fe_h, fe_d)

    # Seed varied historical activities across the portfolio
    historical_activities = [
        (
            by_name.get("NovaTech Solutions", {}).get("id"),
            "NovaTech Solutions",
            "risk_detected",
            "Critical churn risk signal detected for NovaTech Solutions",
            "Weekly logins declined 48.0% alongside 2 unresolved critical bugs (TKT-4812, TKT-4839).",
            "critical",
            _ts_offset(-3),
        ),
        (
            by_name.get("NovaTech Solutions", {}).get("id"),
            "NovaTech Solutions",
            "health_score_changed",
            "NovaTech Solutions health score dropped from 74 to 38",
            "CSAT dropped to 2.6/5.0 ahead of 18-day renewal window.",
            "critical",
            _ts_offset(-5),
        ),
        (
            by_name.get("Cobalt Freight", {}).get("id"),
            "Cobalt Freight",
            "payment_overdue",
            "Invoice INV-2026-8765 is 38 days overdue (₹3,60,000)",
            "Customer CFO paused settlement pending EDI 214 parser fix (TKT-4801).",
            "critical",
            _ts_offset(-8),
        ),
        (
            by_name.get("CloudSphere", {}).get("id"),
            "CloudSphere",
            "ticket_identified",
            "Aged high-priority ticket flagged on CloudSphere",
            "TKT-4904 (Terraform drift duplicate alerts) unresolved for 11 days.",
            "warning",
            _ts_offset(-14),
        ),
        (
            by_name.get("Apex Analytics", {}).get("id"),
            "Apex Analytics",
            "ticket_resolved",
            "Ticket TKT-4710 resolved for Apex Analytics",
            "Snowflake warehouse role mapping completed; account health remains 94/100.",
            "success",
            _ts_offset(-26),
        ),
        (
            by_name.get("HarborPay", {}).get("id"),
            "HarborPay",
            "health_improved",
            "HarborPay health score improved from 88 to 95",
            "Weekly logins up 10.2% with 4.9/5.0 CSAT.",
            "success",
            _ts_offset(-36),
        ),
        (
            by_name.get("BlueOrbit Technologies", {}).get("id"),
            "BlueOrbit Technologies",
            "risk_detected",
            "Low seat utilization & telemetry drop flagged for BlueOrbit Technologies",
            "Active seat adoption fell to 26% (21/80 seats) with critical webhook ticket open 15 days.",
            "critical",
            _ts_offset(-44),
        ),
    ]

    for acc_id, comp, ev_type, title, desc, sev, ts in historical_activities:
        if acc_id:
            conn.execute(
                """
                INSERT INTO activities (account_id, company_name, event_type, title, description, severity, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (acc_id, comp, ev_type, title, desc, sev, ts),
            )

    # Seed one completed task and one overdue task so task filtering (overdue, completed, critical) works out of the box
    if "CloudSphere" in by_name:
        cs = by_name["CloudSphere"]
        conn.execute(
            """
            INSERT OR IGNORE INTO tasks (task_code, account_id, assigned_csm, title, description, priority, due_date, status, created_at, completed_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                "TSK-098",
                cs["id"],
                cs["csm_name"],
                "Run QBR enablement check-in with CloudSphere engineering leads",
                "Address multi-cluster rollup latency feedback and review active seat adoption.",
                "High",
                _iso_offset(-2),
                "Open",
                _ts_offset(-72),
                None,
            ),
        )
    if "Apex Analytics" in by_name:
        ax = by_name["Apex Analytics"]
        conn.execute(
            """
            INSERT OR IGNORE INTO tasks (task_code, account_id, assigned_csm, title, description, priority, due_date, status, created_at, completed_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                "TSK-095",
                ax["id"],
                ax["csm_name"],
                "Confirm Snowflake connector rollout sign-off",
                "Verified regional BI team seat onboarding and closed TKT-4710.",
                "Medium",
                _iso_offset(-5),
                "Completed",
                _ts_offset(-120),
                _ts_offset(-26),
            ),
        )

    conn.commit()
