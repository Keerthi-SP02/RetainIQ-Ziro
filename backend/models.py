from dataclasses import dataclass, asdict
from typing import List, Optional


@dataclass
class TicketModel:
    id: int
    ticket_code: str
    account_id: int
    title: str
    description: str
    priority: str
    status: str
    module: str
    created_date: str
    days_unresolved: int

    def to_dict(self):
        return asdict(self)


@dataclass
class AccountContext:
    id: int
    account_code: str
    company_name: str
    industry: str
    segment: str
    csm_name: str
    contact_name: str
    contact_role: str
    contact_email: str
    subscription_plan: str
    mrr: float
    acv: float
    contract_start_date: str
    renewal_date: str
    licensed_users: int
    active_users: int
    previous_health_score: float
    weekly_logins: List[dict]
    tickets: List[dict]
    csat: dict
    billing: dict

    def to_dict(self):
        return asdict(self)


def load_account_context(conn, account_id: int) -> Optional[dict]:
    acc = conn.execute("SELECT * FROM accounts WHERE id = ?", (account_id,)).fetchone()
    if not acc:
        return None
    logins = [
        dict(row)
        for row in conn.execute(
            "SELECT week_index, week_label, login_count FROM weekly_logins WHERE account_id = ? ORDER BY week_index ASC",
            (account_id,),
        ).fetchall()
    ]
    tickets = [
        dict(row)
        for row in conn.execute(
            "SELECT * FROM tickets WHERE account_id = ? ORDER BY CASE priority WHEN 'Critical' THEN 1 WHEN 'High' THEN 2 WHEN 'Medium' THEN 3 ELSE 4 END, days_unresolved DESC",
            (account_id,),
        ).fetchall()
    ]
    csat_row = conn.execute(
        "SELECT * FROM csat_records WHERE account_id = ? ORDER BY id DESC LIMIT 1",
        (account_id,),
    ).fetchone()
    billing_row = conn.execute(
        "SELECT * FROM billing_records WHERE account_id = ? ORDER BY id DESC LIMIT 1",
        (account_id,),
    ).fetchone()

    ctx = dict(acc)
    ctx["weekly_logins"] = logins
    ctx["tickets"] = tickets
    ctx["csat"] = dict(csat_row) if csat_row else {
        "latest_score": 4.0,
        "previous_score": 4.0,
        "feedback": "No feedback recorded.",
        "recorded_date": "",
    }
    ctx["billing"] = dict(billing_row) if billing_row else {
        "invoice_number": "N/A",
        "invoice_status": "Paid",
        "outstanding_amount": 0.0,
        "days_overdue": 0,
        "late_payments_last_12m": 0,
        "payment_history_summary": "On-time payment history.",
        "due_date": "",
    }
    return ctx


def load_all_account_contexts(conn) -> List[dict]:
    rows = conn.execute("SELECT id FROM accounts ORDER BY id ASC").fetchall()
    return [load_account_context(conn, row["id"]) for row in rows]
