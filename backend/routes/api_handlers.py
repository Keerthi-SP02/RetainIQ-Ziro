from datetime import date, datetime, timezone
import json
from database import get_connection
from models import load_account_context, load_all_account_contexts
from seed_data import seed_database
from services.health_engine import calculate_health_score
from services.churn_engine import calculate_churn_probability
from services.diagnosis_agent import diagnose_account
from services.retention_agent import (
    generate_retention_playbook,
    get_account_playbook_bundle,
    log_activity,
)
from services.simulation_engine import run_what_if_simulation
from services.briefing_generator import generate_meeting_briefing, render_briefing_pdf_bytes


def _get_settings(conn):
    rows = conn.execute("SELECT key, value FROM agent_settings").fetchall()
    return {row["key"]: row["value"] for row in rows}


def _enrich_account(ctx, settings=None):
    health = calculate_health_score(ctx, settings)
    churn = calculate_churn_probability(ctx, health)
    diagnosis = diagnose_account(ctx, health)
    return {
        "id": ctx["id"],
        "account_code": ctx["account_code"],
        "company_name": ctx["company_name"],
        "industry": ctx["industry"],
        "segment": ctx["segment"],
        "csm_name": ctx["csm_name"],
        "contact_name": ctx["contact_name"],
        "contact_role": ctx["contact_role"],
        "contact_email": ctx["contact_email"],
        "subscription_plan": ctx["subscription_plan"],
        "mrr": ctx["mrr"],
        "acv": ctx["acv"],
        "contract_start_date": ctx["contract_start_date"],
        "renewal_date": ctx["renewal_date"],
        "days_to_renewal": health["days_to_renewal"],
        "licensed_users": ctx["licensed_users"],
        "active_users": ctx["active_users"],
        "previous_health_score": ctx["previous_health_score"],
        "health_score": health["health_score"],
        "health_score_delta": round(health["health_score"] - ctx["previous_health_score"], 1),
        "risk_level": health["risk_level"],
        "churn_probability": churn["churn_probability"],
        "churn_methodology_note": churn["methodology_note"],
        "open_tickets": health["support_summary"]["open_tickets"],
        "critical_bugs": health["support_summary"]["critical_bugs"],
        "high_priority_bugs": health["support_summary"]["high_priority_bugs"],
        "engagement_change_pct": health["telemetry_summary"]["engagement_change_pct"],
        "seat_utilization_pct": health["telemetry_summary"]["seat_utilization_pct"],
        "latest_csat": health["csat_summary"]["latest_score"],
        "previous_csat": health["csat_summary"]["previous_score"],
        "payment_status": health["billing_summary"]["invoice_status"],
        "days_overdue": health["billing_summary"]["days_overdue"],
        "outstanding_amount": health["billing_summary"]["outstanding_amount"],
        "primary_root_cause": diagnosis["primary_root_cause"],
        "primary_root_cause_label": diagnosis["primary_label"],
        "confidence_level": diagnosis["confidence_level"],
        "weekly_logins": ctx["weekly_logins"],
        "health_detail": health,
        "churn_detail": churn,
        "diagnosis": diagnosis,
    }


def handle_health():
    return 200, {"status": "ok", "service": "retainiq-python-backend"}


def handle_dashboard(params=None):
    params = params or {}
    risk_filter = params.get("risk_level", "All")
    renewal_filter = params.get("renewal_period", "All")
    segment_filter = params.get("segment", "All")

    conn = get_connection()
    try:
        settings = _get_settings(conn)
        contexts = load_all_account_contexts(conn)
        enriched = [_enrich_account(ctx, settings) for ctx in contexts]

        # Apply optional dashboard filters
        filtered = enriched
        if risk_filter and risk_filter != "All":
            filtered = [a for a in filtered if a["risk_level"].lower() == risk_filter.lower()]
        if segment_filter and segment_filter != "All":
            filtered = [a for a in filtered if a["segment"].lower() == segment_filter.lower()]
        if renewal_filter and renewal_filter != "All":
            if renewal_filter == "30":
                filtered = [a for a in filtered if a["days_to_renewal"] <= 30]
            elif renewal_filter == "60":
                filtered = [a for a in filtered if a["days_to_renewal"] <= 60]
            elif renewal_filter == "90":
                filtered = [a for a in filtered if a["days_to_renewal"] <= 90]

        total_accounts = len(filtered)
        healthy_accounts = [a for a in filtered if a["risk_level"] == "Low"]
        medium_accounts = [a for a in filtered if a["risk_level"] == "Medium"]
        critical_accounts = [a for a in filtered if a["risk_level"] == "Critical"]
        renewing_30 = [a for a in filtered if a["days_to_renewal"] <= 30]
        at_risk_accounts = [a for a in filtered if a["risk_level"] in ("Critical", "Medium")]
        revenue_at_risk = sum(a["acv"] for a in at_risk_accounts)
        critical_revenue_at_risk = sum(a["acv"] for a in critical_accounts)

        # Weekly engagement portfolio average over 8 weeks
        weekly_series = []
        for idx in range(8):
            week_label = f"W{idx + 1}"
            total_logins = sum(
                a["weekly_logins"][idx]["login_count"]
                for a in filtered
                if idx < len(a["weekly_logins"])
            )
            avg_logins = round(total_logins / total_accounts, 1) if total_accounts else 0.0
            weekly_series.append(
                {"week": week_label, "total_logins": total_logins, "avg_logins": avg_logins}
            )

        # Churn risk by customer (top 8 by churn probability)
        top_risk_accounts = sorted(
            filtered,
            key=lambda a: (a["churn_probability"], -a["health_score"]),
            reverse=True,
        )[:8]

        churn_by_customer = [
            {
                "id": a["id"],
                "company_name": a["company_name"],
                "churn_probability": a["churn_probability"],
                "health_score": a["health_score"],
                "risk_level": a["risk_level"],
            }
            for a in top_risk_accounts
        ]

        # Revenue at risk by account (top 8 at-risk ACV)
        rev_risk_sorted = sorted(
            at_risk_accounts,
            key=lambda a: a["acv"],
            reverse=True,
        )[:8]
        revenue_at_risk_chart = [
            {
                "id": a["id"],
                "company_name": a["company_name"],
                "acv": a["acv"],
                "mrr": a["mrr"],
                "risk_level": a["risk_level"],
            }
            for a in rev_risk_sorted
        ]

        # Recent activities
        activities = [
            dict(r)
            for r in conn.execute(
                "SELECT * FROM activities ORDER BY created_at DESC, id DESC LIMIT 10"
            ).fetchall()
        ]

        # Critical & high-attention accounts table
        table_accounts = sorted(
            [a for a in filtered if a["risk_level"] in ("Critical", "Medium")] or filtered,
            key=lambda a: (
                0 if a["risk_level"] == "Critical" else (1 if a["risk_level"] == "Medium" else 2),
                a["health_score"],
            ),
        )

        # Previous period comparisons derived from stored previous_health_score
        prev_healthy = sum(1 for a in filtered if a["previous_health_score"] >= 75)
        prev_critical = sum(1 for a in filtered if a["previous_health_score"] < 45)
        prev_medium = sum(1 for a in filtered if 45 <= a["previous_health_score"] < 75)

        return 200, {
            "summary": {
                "total_accounts": total_accounts,
                "healthy_accounts": len(healthy_accounts),
                "healthy_delta": len(healthy_accounts) - prev_healthy,
                "medium_risk_accounts": len(medium_accounts),
                "medium_delta": len(medium_accounts) - prev_medium,
                "critical_risk_accounts": len(critical_accounts),
                "critical_delta": len(critical_accounts) - prev_critical,
                "renewing_in_30_days": len(renewing_30),
                "potential_revenue_at_risk": revenue_at_risk,
                "critical_revenue_at_risk": critical_revenue_at_risk,
            },
            "charts": {
                "health_distribution": [
                    {"name": "Low Risk", "value": len(healthy_accounts), "color": "#268568"},
                    {"name": "Medium Risk", "value": len(medium_accounts), "color": "#D99A32"},
                    {"name": "Critical Risk", "value": len(critical_accounts), "color": "#C84C55"},
                ],
                "weekly_engagement_trends": weekly_series,
                "churn_risk_by_customer": churn_by_customer,
                "revenue_at_risk_by_account": revenue_at_risk_chart,
            },
            "recent_activities": activities,
            "critical_accounts_table": [
                {
                    "id": a["id"],
                    "account_code": a["account_code"],
                    "company_name": a["company_name"],
                    "csm_name": a["csm_name"],
                    "segment": a["segment"],
                    "mrr": a["mrr"],
                    "acv": a["acv"],
                    "health_score": a["health_score"],
                    "churn_probability": a["churn_probability"],
                    "open_tickets": a["open_tickets"],
                    "critical_bugs": a["critical_bugs"],
                    "payment_status": a["payment_status"],
                    "days_overdue": a["days_overdue"],
                    "renewal_date": a["renewal_date"],
                    "days_to_renewal": a["days_to_renewal"],
                    "risk_level": a["risk_level"],
                }
                for a in table_accounts
            ],
            "available_segments": sorted(list({a["segment"] for a in enriched})),
        }
    finally:
        conn.close()


def handle_accounts(params=None):
    params = params or {}
    search = (params.get("search") or "").strip().lower()
    risk_level = params.get("risk_level", "All")
    segment = params.get("segment", "All")
    renewal_period = params.get("renewal_period", "All")
    sort_by = params.get("sort_by", "health_asc")

    conn = get_connection()
    try:
        settings = _get_settings(conn)
        contexts = load_all_account_contexts(conn)
        accounts = [_enrich_account(ctx, settings) for ctx in contexts]

        if search:
            accounts = [
                a
                for a in accounts
                if search in a["company_name"].lower()
                or search in a["industry"].lower()
                or search in a["csm_name"].lower()
                or search in a["account_code"].lower()
            ]
        if risk_level and risk_level != "All":
            accounts = [a for a in accounts if a["risk_level"].lower() == risk_level.lower()]
        if segment and segment != "All":
            accounts = [a for a in accounts if a["segment"].lower() == segment.lower()]
        if renewal_period and renewal_period != "All":
            days_limit = int(renewal_period)
            accounts = [a for a in accounts if a["days_to_renewal"] <= days_limit]

        if sort_by == "health_asc":
            accounts.sort(key=lambda a: a["health_score"])
        elif sort_by == "health_desc":
            accounts.sort(key=lambda a: a["health_score"], reverse=True)
        elif sort_by == "churn_desc":
            accounts.sort(key=lambda a: a["churn_probability"], reverse=True)
        elif sort_by == "mrr_desc":
            accounts.sort(key=lambda a: a["mrr"], reverse=True)
        elif sort_by == "renewal_asc":
            accounts.sort(key=lambda a: a["days_to_renewal"])
        elif sort_by == "name_asc":
            accounts.sort(key=lambda a: a["company_name"])

        return 200, {"accounts": accounts, "total": len(accounts)}
    finally:
        conn.close()


def handle_account_detail(account_id):
    conn = get_connection()
    try:
        settings = _get_settings(conn)
        ctx = load_account_context(conn, int(account_id))
        if not ctx:
            return 404, {"error": f"Account {account_id} not found."}
        enriched = _enrich_account(ctx, settings)
        enriched["tickets"] = ctx["tickets"]
        enriched["csat"] = ctx["csat"]
        enriched["billing"] = ctx["billing"]
        enriched["playbook_bundle"] = get_account_playbook_bundle(conn, ctx["id"])
        enriched["activities"] = [
            dict(r)
            for r in conn.execute(
                "SELECT * FROM activities WHERE account_id = ? ORDER BY created_at DESC, id DESC LIMIT 12",
                (ctx["id"],),
            ).fetchall()
        ]
        return 200, enriched
    finally:
        conn.close()


def handle_account_health(account_id):
    conn = get_connection()
    try:
        settings = _get_settings(conn)
        ctx = load_account_context(conn, int(account_id))
        if not ctx:
            return 404, {"error": f"Account {account_id} not found."}
        health = calculate_health_score(ctx, settings)
        churn = calculate_churn_probability(ctx, health)
        return 200, {
            "account_id": ctx["id"],
            "company_name": ctx["company_name"],
            "health": health,
            "churn": churn,
        }
    finally:
        conn.close()


def handle_account_diagnosis(account_id):
    conn = get_connection()
    try:
        settings = _get_settings(conn)
        ctx = load_account_context(conn, int(account_id))
        if not ctx:
            return 404, {"error": f"Account {account_id} not found."}
        health = calculate_health_score(ctx, settings)
        diagnosis = diagnose_account(ctx, health)
        return 200, {
            "account_id": ctx["id"],
            "company_name": ctx["company_name"],
            "health_score": health["health_score"],
            "risk_level": health["risk_level"],
            "diagnosis": diagnosis,
        }
    finally:
        conn.close()


def handle_account_briefing(account_id):
    conn = get_connection()
    try:
        settings = _get_settings(conn)
        ctx = load_account_context(conn, int(account_id))
        if not ctx:
            return 404, {"error": f"Account {account_id} not found."}
        health = calculate_health_score(ctx, settings)
        churn = calculate_churn_probability(ctx, health)
        diagnosis = diagnose_account(ctx, health)
        briefing = generate_meeting_briefing(ctx, health, churn, diagnosis)
        return 200, briefing
    finally:
        conn.close()


def handle_account_briefing_pdf(account_id):
    status, payload = handle_account_briefing(account_id)
    if status != 200:
        return status, payload, "application/json"
    pdf_bytes = render_briefing_pdf_bytes(payload)
    company_slug = payload["customer_profile"]["company_name"].lower().replace(" ", "_")
    return 200, pdf_bytes, f"application/pdf;filename={company_slug}_briefing.pdf"


def handle_risk_analysis():
    conn = get_connection()
    try:
        settings = _get_settings(conn)
        contexts = load_all_account_contexts(conn)
        accounts = [_enrich_account(ctx, settings) for ctx in contexts]

        distribution = {
            "Low": sum(1 for a in accounts if a["risk_level"] == "Low"),
            "Medium": sum(1 for a in accounts if a["risk_level"] == "Medium"),
            "Critical": sum(1 for a in accounts if a["risk_level"] == "Critical"),
        }

        highest_risk = sorted(accounts, key=lambda a: (a["churn_probability"], -a["health_score"]), reverse=True)
        declining_engagement = sorted(
            [a for a in accounts if a["engagement_change_pct"] <= -10],
            key=lambda a: a["engagement_change_pct"],
        )
        overdue_invoices = sorted(
            [a for a in accounts if a["days_overdue"] > 0],
            key=lambda a: a["days_overdue"],
            reverse=True,
        )
        critical_bug_accounts = sorted(
            [a for a in accounts if a["critical_bugs"] > 0],
            key=lambda a: a["critical_bugs"],
            reverse=True,
        )
        renewing_30 = sorted(
            [a for a in accounts if a["days_to_renewal"] <= 30],
            key=lambda a: a["days_to_renewal"],
        )

        return 200, {
            "distribution": distribution,
            "accounts": highest_risk,
            "cohorts": {
                "declining_engagement": declining_engagement,
                "overdue_invoices": overdue_invoices,
                "unresolved_critical_bugs": critical_bug_accounts,
                "renewing_in_30_days": renewing_30,
            },
        }
    finally:
        conn.close()


def handle_retention_playbooks_list():
    conn = get_connection()
    try:
        settings = _get_settings(conn)
        contexts = load_all_account_contexts(conn)
        items = []
        for ctx in contexts:
            health = calculate_health_score(ctx, settings)
            churn = calculate_churn_probability(ctx, health)
            diagnosis = diagnose_account(ctx, health)
            bundle = get_account_playbook_bundle(conn, ctx["id"])
            items.append({
                "account_id": ctx["id"],
                "account_code": ctx["account_code"],
                "company_name": ctx["company_name"],
                "csm_name": ctx["csm_name"],
                "contact_name": ctx["contact_name"],
                "contact_email": ctx["contact_email"],
                "mrr": ctx["mrr"],
                "acv": ctx["acv"],
                "renewal_date": ctx["renewal_date"],
                "health_score": health["health_score"],
                "risk_level": health["risk_level"],
                "churn_probability": churn["churn_probability"],
                "primary_root_cause": diagnosis["primary_root_cause"],
                "playbook": bundle["playbook"],
                "executive_review": bundle["executive_review"],
                "email_draft": bundle["email_draft"],
                "tasks": bundle["tasks"],
            })
        items.sort(key=lambda i: (0 if i["risk_level"] == "Critical" else (1 if i["risk_level"] == "Medium" else 2), i["health_score"]))
        return 200, {"playbooks": items}
    finally:
        conn.close()


def handle_generate_retention(account_id):
    conn = get_connection()
    try:
        settings = _get_settings(conn)
        ctx = load_account_context(conn, int(account_id))
        if not ctx:
            return 404, {"error": f"Account {account_id} not found."}
        health = calculate_health_score(ctx, settings)
        diagnosis = diagnose_account(ctx, health)
        bundle = generate_retention_playbook(conn, ctx, health, diagnosis)
        return 200, {
            "message": f"Retention playbook generated for {ctx['company_name']}.",
            "account_id": ctx["id"],
            "company_name": ctx["company_name"],
            **bundle,
        }
    finally:
        conn.close()


def handle_save_retention_email(account_id, body):
    conn = get_connection()
    try:
        ctx = load_account_context(conn, int(account_id))
        if not ctx:
            return 404, {"error": f"Account {account_id} not found."}

        subject = (body.get("subject") or "").strip()
        email_body = (body.get("body") or "").strip()
        status = (body.get("status") or "Saved Draft").strip()
        if not subject or not email_body:
            return 400, {"error": "Email subject and body are required."}

        now_str = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")
        existing = conn.execute(
            "SELECT id FROM email_drafts WHERE account_id = ? ORDER BY id DESC LIMIT 1",
            (ctx["id"],),
        ).fetchone()
        if existing:
            conn.execute(
                "UPDATE email_drafts SET subject = ?, body = ?, status = ?, updated_at = ? WHERE id = ?",
                (subject, email_body, status, now_str, existing["id"]),
            )
        else:
            conn.execute(
                """
                INSERT INTO email_drafts (account_id, playbook_id, recipient_name, recipient_email, subject, body, status, updated_at)
                VALUES (?, NULL, ?, ?, ?, ?, ?, ?)
                """,
                (ctx["id"], ctx["contact_name"], ctx["contact_email"], subject, email_body, status, now_str),
            )

        log_activity(
            conn,
            ctx["id"],
            ctx["company_name"],
            "retention_email_drafted",
            f"Retention email saved as draft for {ctx['company_name']}",
            f"Recipient: {ctx['contact_name']} ({ctx['contact_email']}) · Subject: {subject}",
            "info",
        )
        conn.commit()
        bundle = get_account_playbook_bundle(conn, ctx["id"])
        return 200, {"message": "Retention email saved as draft.", "email_draft": bundle["email_draft"]}
    finally:
        conn.close()


def handle_schedule_review(account_id, body):
    conn = get_connection()
    try:
        ctx = load_account_context(conn, int(account_id))
        if not ctx:
            return 404, {"error": f"Account {account_id} not found."}

        proposed_dt = (body.get("proposed_datetime") or "").strip()
        if not proposed_dt:
            return 400, {"error": "Please select a proposed date and time."}

        now_str = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")
        existing = conn.execute(
            "SELECT id FROM executive_reviews WHERE account_id = ? ORDER BY id DESC LIMIT 1",
            (ctx["id"],),
        ).fetchone()

        if existing:
            conn.execute(
                "UPDATE executive_reviews SET proposed_datetime = ?, status = 'Scheduled', scheduled_at = ? WHERE id = ?",
                (proposed_dt, now_str, existing["id"]),
            )
        else:
            conn.execute(
                """
                INSERT INTO executive_reviews (account_id, playbook_id, owner_name, objective, escalation_reason, agenda_json, attendees_json, priority, proposed_datetime, status, scheduled_at)
                VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, 'Scheduled', ?)
                """,
                (
                    ctx["id"],
                    ctx["csm_name"],
                    f"Executive retention review for {ctx['company_name']}",
                    "Scheduled manually by CSM",
                    json.dumps(["Review account health signals", "Confirm engineering commitments"]),
                    json.dumps([ctx["csm_name"], ctx["contact_name"]]),
                    "High",
                    proposed_dt,
                    now_str,
                ),
            )

        log_activity(
            conn,
            ctx["id"],
            ctx["company_name"],
            "executive_review_scheduled",
            f"Executive review scheduled for {ctx['company_name']}",
            f"Confirmed for {proposed_dt.replace('T', ' ')} · Owner: {ctx['csm_name']}",
            "success",
        )
        conn.commit()
        bundle = get_account_playbook_bundle(conn, ctx["id"])
        return 200, {"message": "Executive review marked as scheduled.", "executive_review": bundle["executive_review"]}
    finally:
        conn.close()


def handle_get_tasks(params=None):
    params = params or {}
    priority = params.get("priority", "All")
    status = params.get("status", "All")
    overdue_only = str(params.get("overdue_only", "false")).lower() == "true"

    conn = get_connection()
    try:
        rows = conn.execute(
            """
            SELECT t.*, a.company_name
            FROM tasks t
            JOIN accounts a ON a.id = t.account_id
            ORDER BY CASE t.status WHEN 'Open' THEN 1 WHEN 'In Progress' THEN 2 ELSE 3 END,
                     CASE t.priority WHEN 'Critical' THEN 1 WHEN 'High' THEN 2 WHEN 'Medium' THEN 3 ELSE 4 END,
                     t.due_date ASC
            """
        ).fetchall()
        today_str = date.today().isoformat()
        tasks = []
        for r in rows:
            item = dict(r)
            item["is_overdue"] = item["status"] != "Completed" and item["due_date"] < today_str
            tasks.append(item)

        if priority and priority != "All":
            tasks = [t for t in tasks if t["priority"].lower() == priority.lower()]
        if status and status != "All":
            tasks = [t for t in tasks if t["status"].lower() == status.lower()]
        if overdue_only:
            tasks = [t for t in tasks if t["is_overdue"]]

        return 200, {"tasks": tasks}
    finally:
        conn.close()


def handle_create_task(body):
    conn = get_connection()
    try:
        account_id = int(body.get("account_id", 0))
        ctx = load_account_context(conn, account_id)
        if not ctx:
            return 404, {"error": "Valid account_id is required."}

        title = (body.get("title") or "").strip()
        if not title:
            return 400, {"error": "Task title is required."}

        description = (body.get("description") or "Retention follow-up action.").strip()
        priority = body.get("priority") or "High"
        due_date = body.get("due_date") or date.today().isoformat()
        assigned_csm = body.get("assigned_csm") or ctx["csm_name"]

        count_row = conn.execute("SELECT COUNT(*) AS c FROM tasks").fetchone()
        task_code = f"TSK-{101 + int(count_row['c'])}"
        now_str = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")

        cur = conn.execute(
            """
            INSERT INTO tasks (task_code, account_id, assigned_csm, title, description, priority, due_date, status, created_at, completed_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'Open', ?, NULL)
            """,
            (task_code, account_id, assigned_csm, title, description, priority, due_date, now_str),
        )
        task_id = cur.lastrowid
        log_activity(
            conn,
            account_id,
            ctx["company_name"],
            "task_created",
            f"CSM task created: {task_code}",
            f"{title} · Assigned to {assigned_csm} (Due {due_date})",
            "info",
        )
        conn.commit()
        created = conn.execute(
            "SELECT t.*, a.company_name FROM tasks t JOIN accounts a ON a.id = t.account_id WHERE t.id = ?",
            (task_id,),
        ).fetchone()
        return 201, {"task": dict(created)}
    finally:
        conn.close()


def handle_update_task(task_id, body):
    conn = get_connection()
    try:
        existing = conn.execute(
            "SELECT t.*, a.company_name FROM tasks t JOIN accounts a ON a.id = t.account_id WHERE t.id = ?",
            (int(task_id),),
        ).fetchone()
        if not existing:
            return 404, {"error": f"Task {task_id} not found."}

        new_status = body.get("status", existing["status"])
        new_priority = body.get("priority", existing["priority"])
        new_due = body.get("due_date", existing["due_date"])
        now_str = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")
        completed_at = now_str if new_status == "Completed" else None

        conn.execute(
            "UPDATE tasks SET status = ?, priority = ?, due_date = ?, completed_at = ? WHERE id = ?",
            (new_status, new_priority, new_due, completed_at, int(task_id)),
        )

        if new_status == "Completed" and existing["status"] != "Completed":
            log_activity(
                conn,
                existing["account_id"],
                existing["company_name"],
                "task_completed",
                f"CSM task completed: {existing['task_code']}",
                f"Completed \"{existing['title']}\" by {existing['assigned_csm']}",
                "success",
            )

        conn.commit()
        updated = conn.execute(
            "SELECT t.*, a.company_name FROM tasks t JOIN accounts a ON a.id = t.account_id WHERE t.id = ?",
            (int(task_id),),
        ).fetchone()
        return 200, {"task": dict(updated)}
    finally:
        conn.close()


def handle_simulate(account_id, body):
    conn = get_connection()
    try:
        settings = _get_settings(conn)
        ctx = load_account_context(conn, int(account_id))
        if not ctx:
            return 404, {"error": f"Account {account_id} not found."}
        resolved_ids = body.get("resolved_ticket_ids", [])
        result = run_what_if_simulation(ctx, resolved_ids, settings)
        return 200, result
    finally:
        conn.close()


def handle_activities(params=None):
    params = params or {}
    event_type = params.get("event_type", "All")
    severity = params.get("severity", "All")
    account_id = params.get("account_id")

    conn = get_connection()
    try:
        query = "SELECT * FROM activities WHERE 1=1"
        args = []
        if event_type and event_type != "All":
            query += " AND event_type = ?"
            args.append(event_type)
        if severity and severity != "All":
            query += " AND severity = ?"
            args.append(severity.lower())
        if account_id:
            query += " AND account_id = ?"
            args.append(int(account_id))
        query += " ORDER BY created_at DESC, id DESC LIMIT 100"

        rows = conn.execute(query, tuple(args)).fetchall()
        return 200, {"activities": [dict(r) for r in rows]}
    finally:
        conn.close()


def handle_get_settings():
    conn = get_connection()
    try:
        return 200, {"settings": _get_settings(conn)}
    finally:
        conn.close()


def handle_update_settings(body):
    conn = get_connection()
    try:
        allowed_keys = {
            "low_risk_threshold",
            "medium_risk_threshold",
            "auto_generate_playbooks",
            "renewal_alert_window_days",
            "csm_default_owner",
        }
        for k, v in body.items():
            if k in allowed_keys:
                conn.execute("INSERT OR REPLACE INTO agent_settings (key, value) VALUES (?, ?)", (k, str(v)))
        conn.commit()
        return 200, {"message": "Agent configuration updated.", "settings": _get_settings(conn)}
    finally:
        conn.close()


def handle_demo_reset():
    conn = get_connection()
    try:
        seed_database(conn, reset=True)
        return 200, {"message": "Demo dataset reset to clean baseline (16 accounts)."}
    finally:
        conn.close()
