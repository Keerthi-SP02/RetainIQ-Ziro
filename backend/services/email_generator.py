from pathlib import Path
import re
from services.formatters import format_inr

try:
    from jinja2 import Environment, FileSystemLoader, select_autoescape
    HAS_JINJA2 = True
except ImportError:
    HAS_JINJA2 = False

TEMPLATES_DIR = Path(__file__).resolve().parent.parent / "templates"


def _render_simple_template(template_text, context):
    def replace_var(match):
        key = match.group(1).strip()
        return str(context.get(key, ""))

    return re.sub(r"\{\{\s*([a-zA-Z0-9_]+)\s*\}\}", replace_var, template_text)


def generate_personalized_email(account_ctx, health_result, diagnosis):
    telemetry = health_result["telemetry_summary"]
    support = health_result["support_summary"]
    csat = health_result["csat_summary"]
    billing = health_result["billing_summary"]

    unresolved = [t for t in account_ctx.get("tickets", []) if t.get("status") != "Resolved"]
    primary_ticket = unresolved[0] if unresolved else {
        "title": "recent workflow stability inquiry",
        "days_unresolved": 0,
        "module": "Core Platform",
    }

    decline_pct = round(abs(min(0.0, telemetry["engagement_change_pct"])), 1)
    if decline_pct < 5:
        decline_pct = 5.0

    open_count = support["open_tickets"]
    crit_count = support["critical_bugs"]
    if open_count == 0:
        open_summary = "recent workspace onboarding items"
    elif crit_count > 0:
        open_summary = f"{open_count} open support ticket(s) (including {crit_count} critical issue(s))"
    else:
        open_summary = f"{open_count} open support ticket(s)"

    if csat["latest_score"] < 3.5:
        csat_ack = (
            f"Your recent feedback (CSAT {csat['latest_score']:.1f}/5.0) was also shared directly with our "
            f"product leadership team—\"{account_ctx.get('csat', {}).get('feedback', '')}\"—and we hear your frustration clearly.\n\n"
        )
    else:
        csat_ack = ""

    if billing["days_overdue"] > 7:
        billing_note = (
            f"Additionally, I want to coordinate with your finance team regarding invoice "
            f"{account_ctx.get('billing', {}).get('invoice_number')} ({format_inr(billing['outstanding_amount'])}, "
            f"{billing['days_overdue']} days past due) so we remove any commercial blockers while resolving the technical items.\n\n"
        )
    else:
        billing_note = ""

    subject = f"{account_ctx['company_name']} — Priority Remediation Plan & Executive Sync"
    proposed_resolution = (
        f"a root-cause fix for {primary_ticket['module']} plus active team re-enablement across your "
        f"{telemetry['licensed_users']} licensed seats"
    )

    context = {
        "subject": subject,
        "contact_name": account_ctx["contact_name"],
        "company_name": account_ctx["company_name"],
        "renewal_date": account_ctx["renewal_date"],
        "decline_pct": f"{decline_pct:.1f}",
        "prev_avg": telemetry["previous_login_avg"],
        "curr_avg": telemetry["current_login_avg"],
        "open_summary": open_summary,
        "primary_ticket_title": primary_ticket["title"],
        "primary_ticket_age": primary_ticket["days_unresolved"],
        "primary_ticket_module": primary_ticket["module"],
        "csat_acknowledgement": csat_ack,
        "billing_note": billing_note,
        "proposed_resolution": proposed_resolution,
        "csm_name": account_ctx["csm_name"],
    }

    if HAS_JINJA2:
        env = Environment(
            loader=FileSystemLoader(str(TEMPLATES_DIR)),
            autoescape=select_autoescape(disabled_extensions=("html",)),
        )
        template = env.get_template("retention_email.html")
        full_text = template.render(**context)
    else:
        raw = (TEMPLATES_DIR / "retention_email.html").read_text(encoding="utf-8")
        full_text = _render_simple_template(raw, context)

    # Strip leading Subject: line for body field
    lines = full_text.splitlines()
    if lines and lines[0].startswith("Subject:"):
        body = "\n".join(lines[1:]).lstrip("\n")
    else:
        body = full_text

    return {
        "recipient_name": account_ctx["contact_name"],
        "recipient_email": account_ctx["contact_email"],
        "subject": subject,
        "body": body.strip(),
        "status": "Generated Recommendation",
    }
