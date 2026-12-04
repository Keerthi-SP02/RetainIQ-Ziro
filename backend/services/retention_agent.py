import json
from datetime import date, datetime, timedelta, timezone
from services.email_generator import generate_personalized_email
from services.formatters import format_inr


def _utc_now():
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")


def log_activity(conn, account_id, company_name, event_type, title, description, severity="info"):
    conn.execute(
        """
        INSERT INTO activities (account_id, company_name, event_type, title, description, severity, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (account_id, company_name, event_type, title, description, severity, _utc_now()),
    )


def generate_retention_playbook(conn, account_ctx, health_result, diagnosis):
    now_str = _utc_now()
    account_id = account_ctx["id"]
    company = account_ctx["company_name"]
    risk_level = health_result["risk_level"]
    priority = "Urgent" if risk_level == "Critical" else ("High" if risk_level == "Medium" else "Standard")

    # Insert or update playbook record
    existing = conn.execute(
        "SELECT id FROM retention_playbooks WHERE account_id = ? ORDER BY id DESC LIMIT 1",
        (account_id,),
    ).fetchone()

    if existing:
        playbook_id = existing["id"]
        conn.execute(
            """
            UPDATE retention_playbooks
            SET status = ?, priority = ?, primary_root_cause = ?, recommended_strategy = ?, updated_at = ?
            WHERE id = ?
            """,
            (
                "Generated",
                priority,
                diagnosis["primary_root_cause"],
                diagnosis["recommended_next_action"],
                now_str,
                playbook_id,
            ),
        )
    else:
        cur = conn.execute(
            """
            INSERT INTO retention_playbooks (account_id, status, priority, primary_root_cause, recommended_strategy, generated_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                account_id,
                "Generated",
                priority,
                diagnosis["primary_root_cause"],
                diagnosis["recommended_next_action"],
                now_str,
                now_str,
            ),
        )
        playbook_id = cur.lastrowid

    # ACTION 1: Executive Review Proposal
    unresolved = [t for t in account_ctx.get("tickets", []) if t.get("status") != "Resolved"]
    top_ticket_titles = [f"{t['ticket_code']}: {t['title']} ({t['days_unresolved']}d)" for t in unresolved[:3]]
    agenda = [
        f"Review root-cause diagnosis: {diagnosis['primary_label']}",
        f"Commit engineering ETA for unresolved issues ({', '.join(top_ticket_titles) if top_ticket_titles else 'account friction items'})",
        f"Align on adoption & value-realization milestones ahead of {account_ctx['renewal_date']} renewal",
        "Confirm executive sponsor touchpoint and commercial readiness",
    ]
    attendees = [
        f"{account_ctx['csm_name']} (Account CSM)",
        "VP of Customer Success",
        "Engineering Escalation Lead",
        f"{account_ctx['contact_name']} ({account_ctx['contact_role']}, {company})",
    ]
    proposed_dt = (datetime.now(timezone.utc) + timedelta(days=2)).strftime("%Y-%m-%dT14:00")
    escalation_reason = (
        f"Health Score at {health_result['health_score']}/100 ({risk_level} Risk) with "
        f"{health_result['telemetry_summary']['engagement_change_pct']:+.1f}% engagement shift and "
        f"{health_result['support_summary']['critical_bugs']} unresolved critical bug(s)."
    )
    objective = f"De-risk {format_inr(account_ctx['acv'])} ACV renewal for {company} and lock engineering remediation commitments."

    existing_rev = conn.execute(
        "SELECT id, status, scheduled_at, proposed_datetime FROM executive_reviews WHERE account_id = ? ORDER BY id DESC LIMIT 1",
        (account_id,),
    ).fetchone()

    if existing_rev and existing_rev["status"] == "Scheduled":
        review_id = existing_rev["id"]
    elif existing_rev:
        review_id = existing_rev["id"]
        conn.execute(
            """
            UPDATE executive_reviews
            SET playbook_id = ?, owner_name = ?, objective = ?, escalation_reason = ?,
                agenda_json = ?, attendees_json = ?, priority = ?, proposed_datetime = ?, status = ?
            WHERE id = ?
            """,
            (
                playbook_id,
                account_ctx["csm_name"],
                objective,
                escalation_reason,
                json.dumps(agenda),
                json.dumps(attendees),
                priority,
                proposed_dt,
                "Proposed",
                review_id,
            ),
        )
    else:
        cur = conn.execute(
            """
            INSERT INTO executive_reviews (account_id, playbook_id, owner_name, objective, escalation_reason, agenda_json, attendees_json, priority, proposed_datetime, status, scheduled_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                account_id,
                playbook_id,
                account_ctx["csm_name"],
                objective,
                escalation_reason,
                json.dumps(agenda),
                json.dumps(attendees),
                priority,
                proposed_dt,
                "Proposed",
                None,
            ),
        )
        review_id = cur.lastrowid

    # ACTION 2: Personalized Retention Email
    email_payload = generate_personalized_email(account_ctx, health_result, diagnosis)
    existing_email = conn.execute(
        "SELECT id, status FROM email_drafts WHERE account_id = ? ORDER BY id DESC LIMIT 1",
        (account_id,),
    ).fetchone()
    if existing_email and existing_email["status"] == "Saved Draft":
        email_id = existing_email["id"]
    elif existing_email:
        email_id = existing_email["id"]
        conn.execute(
            """
            UPDATE email_drafts
            SET playbook_id = ?, recipient_name = ?, recipient_email = ?, subject = ?, body = ?, status = ?, updated_at = ?
            WHERE id = ?
            """,
            (
                playbook_id,
                email_payload["recipient_name"],
                email_payload["recipient_email"],
                email_payload["subject"],
                email_payload["body"],
                "Generated",
                now_str,
                email_id,
            ),
        )
    else:
        cur = conn.execute(
            """
            INSERT INTO email_drafts (account_id, playbook_id, recipient_name, recipient_email, subject, body, status, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                account_id,
                playbook_id,
                email_payload["recipient_name"],
                email_payload["recipient_email"],
                email_payload["subject"],
                email_payload["body"],
                "Generated",
                now_str,
            ),
        )
        email_id = cur.lastrowid

    # ACTION 3: Urgent CSM Task (avoid duplicate open playbook task)
    task_title = f"Execute {risk_level} Risk Retention Recovery for {company}"
    existing_task = conn.execute(
        "SELECT * FROM tasks WHERE account_id = ? AND status != 'Completed' AND title = ?",
        (account_id, task_title),
    ).fetchone()

    if not existing_task:
        count_row = conn.execute("SELECT COUNT(*) AS c FROM tasks").fetchone()
        task_code = f"TSK-{101 + int(count_row['c'])}"
        due_dt = (date.today() + timedelta(days=2 if risk_level == "Critical" else 5)).isoformat()
        task_desc = (
            f"Primary Root Cause: {diagnosis['primary_root_cause']} "
            f"Next Step: {diagnosis['recommended_next_action']}"
        )
        conn.execute(
            """
            INSERT INTO tasks (task_code, account_id, assigned_csm, title, description, priority, due_date, status, created_at, completed_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                task_code,
                account_id,
                account_ctx["csm_name"],
                task_title,
                task_desc,
                "Critical" if risk_level == "Critical" else "High",
                due_dt,
                "Open",
                now_str,
                None,
            ),
        )
        log_activity(
            conn,
            account_id,
            company,
            "task_created",
            f"Urgent CSM task created: {task_code}",
            f"Assigned to {account_ctx['csm_name']} · Due {due_dt}",
            "warning",
        )

    log_activity(
        conn,
        account_id,
        company,
        "executive_review_proposed",
        f"Retention playbook & executive review generated for {company}",
        f"Trigger: {diagnosis['primary_label']} (Health Score {health_result['health_score']}/100)",
        "critical" if risk_level == "Critical" else "warning",
    )

    conn.commit()
    return get_account_playbook_bundle(conn, account_id)


def get_account_playbook_bundle(conn, account_id):
    playbook = conn.execute(
        "SELECT * FROM retention_playbooks WHERE account_id = ? ORDER BY id DESC LIMIT 1",
        (account_id,),
    ).fetchone()
    review = conn.execute(
        "SELECT * FROM executive_reviews WHERE account_id = ? ORDER BY id DESC LIMIT 1",
        (account_id,),
    ).fetchone()
    email = conn.execute(
        "SELECT * FROM email_drafts WHERE account_id = ? ORDER BY id DESC LIMIT 1",
        (account_id,),
    ).fetchone()
    tasks = [
        dict(row)
        for row in conn.execute(
            "SELECT * FROM tasks WHERE account_id = ? ORDER BY id DESC",
            (account_id,),
        ).fetchall()
    ]

    review_dict = None
    if review:
        review_dict = dict(review)
        review_dict["agenda"] = json.loads(review_dict.pop("agenda_json", "[]"))
        review_dict["attendees"] = json.loads(review_dict.pop("attendees_json", "[]"))

    return {
        "playbook": dict(playbook) if playbook else None,
        "executive_review": review_dict,
        "email_draft": dict(email) if email else None,
        "tasks": tasks,
    }
