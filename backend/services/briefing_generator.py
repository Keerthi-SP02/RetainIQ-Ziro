from datetime import date
import textwrap
from services.formatters import format_inr


def generate_meeting_briefing(account_ctx, health_result, churn_result, diagnosis):
    telemetry = health_result["telemetry_summary"]
    support = health_result["support_summary"]
    csat = health_result["csat_summary"]
    billing = health_result["billing_summary"]
    unresolved = [t for t in account_ctx.get("tickets", []) if t.get("status") != "Resolved"]
    critical_tickets = [t for t in unresolved if t.get("priority") == "Critical"]

    # Frustration points derived from real tickets, CSAT feedback, and billing
    frustration_points = []
    if critical_tickets:
        for ct in critical_tickets:
            frustration_points.append(
                f"Critical bug in {ct['module']}: \"{ct['title']}\" unresolved for {ct['days_unresolved']} days."
            )
    if support["high_priority_bugs"] > 0:
        frustration_points.append(
            f"{support['high_priority_bugs']} high-priority ticket(s) awaiting resolution (oldest open {support['oldest_unresolved_days']} days)."
        )
    if telemetry["engagement_change_pct"] <= -15:
        frustration_points.append(
            f"Team usage fell {abs(telemetry['engagement_change_pct']):.1f}% with only {telemetry['active_users']}/{telemetry['licensed_users']} licensed seats active."
        )
    if csat["latest_score"] < 3.5:
        frustration_points.append(
            f"Customer feedback highlights dissatisfaction: \"{account_ctx.get('csat', {}).get('feedback', '')}\""
        )
    if billing["days_overdue"] > 7:
        frustration_points.append(
            f"Invoice {account_ctx['billing']['invoice_number']} ({format_inr(billing['outstanding_amount'])}) is {billing['days_overdue']} days overdue."
        )
    if not frustration_points:
        frustration_points.append("No acute frustration points detected; focus on expansion and executive value reinforcement.")

    # Suggested discussion questions grounded in diagnosis
    questions = [
        f"Which workflow disruption from {unresolved[0]['module'] if unresolved else 'your primary modules'} is having the highest operational impact on your team right now?",
        f"With {telemetry['active_users']} of {telemetry['licensed_users']} licensed users active recently, which team cohorts need re-enablement once open blockers are cleared?",
        f"Ahead of the {account_ctx['renewal_date']} renewal, what concrete engineering or support milestones must we hit in the next 14 days to restore full confidence?",
    ]
    if billing["days_overdue"] > 7:
        questions.append(
            f"Are there procurement, PO, or invoice accuracy blockers holding up invoice {account_ctx['billing']['invoice_number']}?"
        )

    # Immediate commitments
    commitments = []
    if unresolved:
        commitments.append(
            f"Assign dedicated engineering escalation owner to {unresolved[0]['ticket_code']} ({unresolved[0]['title']}) with 48-hour status checkpoints."
        )
    if telemetry["seat_utilization_pct"] < 60:
        commitments.append(
            f"Schedule a role-specific enablement workshop to lift active seat adoption from {telemetry['seat_utilization_pct']:.0f}% back above 70%."
        )
    if billing["days_overdue"] > 7:
        commitments.append(
            "Coordinate a joint Finance + CSM invoice reconciliation call to clear commercial friction before renewal."
        )
    commitments.append(
        f"Deliver written post-meeting remediation tracker to {account_ctx['contact_name']} within 24 hours."
    )

    return {
        "generated_date": date.today().isoformat(),
        "customer_profile": {
            "account_id": account_ctx["id"],
            "account_code": account_ctx["account_code"],
            "company_name": account_ctx["company_name"],
            "industry": account_ctx["industry"],
            "segment": account_ctx["segment"],
            "subscription_plan": account_ctx["subscription_plan"],
            "csm_name": account_ctx["csm_name"],
            "primary_contact": f"{account_ctx['contact_name']} ({account_ctx['contact_role']})",
            "contact_email": account_ctx["contact_email"],
            "mrr": account_ctx["mrr"],
            "acv": account_ctx["acv"],
        },
        "current_account_health": {
            "health_score": health_result["health_score"],
            "previous_health_score": account_ctx["previous_health_score"],
            "risk_level": health_result["risk_level"],
            "churn_probability": churn_result["churn_probability"],
            "breakdown": health_result["breakdown"],
        },
        "engagement_decline_summary": {
            "previous_login_avg": telemetry["previous_login_avg"],
            "current_login_avg": telemetry["current_login_avg"],
            "engagement_change_pct": telemetry["engagement_change_pct"],
            "active_users": telemetry["active_users"],
            "licensed_users": telemetry["licensed_users"],
            "seat_utilization_pct": telemetry["seat_utilization_pct"],
        },
        "main_frustration_points": frustration_points,
        "unresolved_critical_tickets": [
            {
                "ticket_code": t["ticket_code"],
                "title": t["title"],
                "priority": t["priority"],
                "module": t["module"],
                "days_unresolved": t["days_unresolved"],
                "description": t["description"],
            }
            for t in (critical_tickets if critical_tickets else unresolved[:3])
        ],
        "customer_feedback_and_csat": {
            "latest_score": csat["latest_score"],
            "previous_score": csat["previous_score"],
            "delta": csat["delta"],
            "feedback": account_ctx.get("csat", {}).get("feedback", ""),
        },
        "billing_concerns": {
            "invoice_number": account_ctx.get("billing", {}).get("invoice_number"),
            "invoice_status": billing["invoice_status"],
            "outstanding_amount": billing["outstanding_amount"],
            "days_overdue": billing["days_overdue"],
            "payment_history_summary": account_ctx.get("billing", {}).get("payment_history_summary"),
        },
        "contract_renewal": {
            "renewal_date": account_ctx["renewal_date"],
            "days_remaining": health_result["days_to_renewal"],
            "contract_start_date": account_ctx["contract_start_date"],
        },
        "primary_root_cause": {
            "label": diagnosis["primary_label"],
            "diagnosis": diagnosis["primary_root_cause"],
            "confidence_level": diagnosis["confidence_level"],
            "supporting_evidence": diagnosis["supporting_evidence"],
        },
        "suggested_discussion_questions": questions,
        "recommended_retention_strategy": diagnosis["recommended_next_action"],
        "immediate_commitments": commitments,
    }


def _pdf_escape(text):
    safe = (
        str(text)
        .replace("\\", "\\\\")
        .replace("(", "\\(")
        .replace(")", "\\)")
        .encode("latin-1", "replace")
        .decode("latin-1")
    )
    return safe


def render_briefing_pdf_bytes(briefing):
    """
    Pure-Python zero-dependency PDF 1.4 generator producing a clean, crisp,
    multi-line executive meeting briefing sheet without external binaries.
    """
    profile = briefing["customer_profile"]
    health = briefing["current_account_health"]
    eng = briefing["engagement_decline_summary"]
    csat = briefing["customer_feedback_and_csat"]
    billing = briefing["billing_concerns"]
    renewal = briefing["contract_renewal"]
    root = briefing["primary_root_cause"]

    lines = [
        ("HEADING", f"RETAINIQ CSM MEETING BRIEFING: {profile['company_name'].upper()}"),
        ("META", f"Generated: {briefing['generated_date']}  |  Account Owner: {profile['csm_name']}  |  Plan: {profile['subscription_plan']}"),
        ("RULE", ""),
        ("SECTION", "1. CUSTOMER PROFILE & RENEWAL"),
        ("BODY", f"Company: {profile['company_name']} ({profile['industry']} / {profile['segment']})"),
        ("BODY", f"Primary Contact: {profile['primary_contact']}  |  {profile['contact_email']}"),
        ("BODY", f"Commercials: MRR {format_inr(profile['mrr'], include_symbol=False)}  |  ACV {format_inr(profile['acv'], include_symbol=False)}  |  Renewal: {renewal['renewal_date']} ({max(0, renewal['days_remaining'])}d remaining)"),
        ("SPACER", ""),
        ("SECTION", "2. ACCOUNT HEALTH & CHURN SIGNAL"),
        ("BODY", f"Health Score: {health['health_score']}/100 ({health['risk_level']} Risk)  |  Prior: {health['previous_health_score']}/100"),
        ("BODY", f"Simulated Heuristic Churn Probability: {health['churn_probability']}% (heuristic indicator, not ML prediction)"),
        ("BODY", f"Engagement: {eng['previous_login_avg']} -> {eng['current_login_avg']} avg weekly logins ({eng['engagement_change_pct']:+.1f}%) | Seats: {eng['active_users']}/{eng['licensed_users']} ({eng['seat_utilization_pct']:.0f}%)"),
        ("SPACER", ""),
        ("SECTION", "3. PRIMARY ROOT CAUSE & EVIDENCE"),
        ("BODY", f"Diagnosis ({root['confidence_level']} Confidence): {root['diagnosis']}"),
    ]
    for ev in root["supporting_evidence"]:
        lines.append(("BULLET", ev))

    lines.append(("SPACER", ""))
    lines.append(("SECTION", "4. MAIN FRUSTRATION POINTS & UNRESOLVED TICKETS"))
    for fp in briefing["main_frustration_points"]:
        lines.append(("BULLET", fp))
    for tk in briefing["unresolved_critical_tickets"]:
        lines.append(("BULLET", f"[{tk['priority']}] {tk['ticket_code']} - {tk['title']} ({tk['days_unresolved']}d open, {tk['module']})"))

    lines.append(("SPACER", ""))
    lines.append(("SECTION", "5. CSAT & BILLING STATUS"))
    lines.append(("BODY", f"CSAT: {csat['latest_score']:.1f}/5.0 (previous {csat['previous_score']:.1f}) | Feedback: \"{csat['feedback']}\""))
    lines.append(("BODY", f"Billing: {billing['invoice_status']} | Invoice {billing['invoice_number']} | Overdue: {billing['days_overdue']}d ({format_inr(billing['outstanding_amount'], include_symbol=False)})"))

    lines.append(("SPACER", ""))
    lines.append(("SECTION", "6. RECOMMENDED RETENTION STRATEGY & QUESTIONS"))
    lines.append(("BODY", f"Strategy: {briefing['recommended_retention_strategy']}"))
    for q in briefing["suggested_discussion_questions"]:
        lines.append(("BULLET", q))

    lines.append(("SPACER", ""))
    lines.append(("SECTION", "7. IMMEDIATE COMMITMENTS"))
    for c in briefing["immediate_commitments"]:
        lines.append(("BULLET", c))

    # Paginate into Letter pages (612 x 792 pt)
    pages_ops = [[]]
    y = 748

    def add_line(kind, text_val):
        nonlocal y
        wrapped = [text_val] if kind in ("RULE", "SPACER") else textwrap.wrap(text_val, width=88 if kind != "BULLET" else 84)
        for idx, chunk in enumerate(wrapped):
            if y < 56:
                pages_ops.append([])
                y = 748
            ops = pages_ops[-1]
            if kind == "SPACER":
                y -= 6
                continue
            if kind == "RULE":
                ops.append(f"0.85 0.88 0.92 RG 46 {y} m 566 {y} l 0.8 w S")
                y -= 14
                continue
            if kind == "HEADING":
                ops.append(f"BT /F2 14 Tf 0.09 0.16 0.25 rg 46 {y} Td ({_pdf_escape(chunk)}) Tj ET")
                y -= 18
            elif kind == "META":
                ops.append(f"BT /F1 9 Tf 0.45 0.51 0.58 rg 46 {y} Td ({_pdf_escape(chunk)}) Tj ET")
                y -= 14
            elif kind == "SECTION":
                ops.append(f"BT /F2 10.5 Tf 0.19 0.36 0.54 rg 46 {y} Td ({_pdf_escape(chunk)}) Tj ET")
                y -= 14
            elif kind == "BULLET":
                prefix = "- " if idx == 0 else "  "
                ops.append(f"BT /F1 9.5 Tf 0.15 0.20 0.27 rg 54 {y} Td ({_pdf_escape(prefix + chunk)}) Tj ET")
                y -= 12.5
            else:
                ops.append(f"BT /F1 9.5 Tf 0.15 0.20 0.27 rg 46 {y} Td ({_pdf_escape(chunk)}) Tj ET")
                y -= 12.5

    for kind, val in lines:
        add_line(kind, val)

    # Assemble PDF objects
    objects = []
    # 1: Catalog, 2: Pages, 3: Font Regular, 4: Font Bold
    objects.append("<< /Type /Catalog /Pages 2 0 R >>")
    page_obj_ids = []
    content_obj_ids = []
    next_id = 5
    for _ in pages_ops:
        page_obj_ids.append(next_id)
        content_obj_ids.append(next_id + 1)
        next_id += 2

    kids_str = " ".join(f"{pid} 0 R" for pid in page_obj_ids)
    objects.append(f"<< /Type /Pages /Kids [{kids_str}] /Count {len(page_obj_ids)} >>")
    objects.append("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
    objects.append("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>")

    for pid, cid, ops in zip(page_obj_ids, content_obj_ids, pages_ops):
        stream_data = "\n".join(ops)
        stream_bytes = stream_data.encode("latin-1", "replace")
        objects.append(
            f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
            f"/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents {cid} 0 R >>"
        )
        objects.append(
            f"<< /Length {len(stream_bytes)} >>\nstream\n{stream_data}\nendstream"
        )

    out = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for idx, obj in enumerate(objects, start=1):
        offsets.append(len(out))
        out.extend(f"{idx} 0 obj\n{obj}\nendobj\n".encode("latin-1", "replace"))

    xref_pos = len(out)
    out.extend(f"xref\n0 {len(objects) + 1}\n".encode("latin-1"))
    out.extend(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        out.extend(f"{off:010d} 00000 n \n".encode("latin-1"))
    out.extend(
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("latin-1")
    )
    return bytes(out)
