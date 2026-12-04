from datetime import date, datetime
from services.formatters import format_inr

try:
    import numpy as np
    import pandas as pd
    HAS_PANDAS = True
except ImportError:
    HAS_PANDAS = False


def _mean(values):
    if not values:
        return 0.0
    if HAS_PANDAS:
        return float(np.mean(values))
    return float(sum(values) / len(values))


def _clamp(val, low, high):
    return max(low, min(high, val))


def parse_iso_date(date_str):
    if not date_str:
        return date.today()
    return datetime.strptime(date_str[:10], "%Y-%m-%d").date()


def compute_telemetry_summary(account_ctx):
    logins = account_ctx.get("weekly_logins", [])
    counts = [int(item["login_count"]) for item in logins]

    if HAS_PANDAS and len(counts) >= 8:
        series = pd.Series(counts, dtype="float64")
        prev_avg = float(series.iloc[:4].mean())
        curr_avg = float(series.iloc[4:8].mean())
    else:
        half = max(1, len(counts) // 2)
        prev_avg = _mean(counts[:half])
        curr_avg = _mean(counts[half:])

    if prev_avg > 0:
        pct_change = ((curr_avg - prev_avg) / prev_avg) * 100.0
    else:
        pct_change = 0.0

    licensed = max(1, int(account_ctx.get("licensed_users", 1)))
    active = int(account_ctx.get("active_users", 0))
    utilization_pct = (active / licensed) * 100.0

    return {
        "previous_login_avg": round(prev_avg, 1),
        "current_login_avg": round(curr_avg, 1),
        "engagement_change_pct": round(pct_change, 1),
        "active_users": active,
        "licensed_users": licensed,
        "seat_utilization_pct": round(utilization_pct, 1),
    }


def calculate_health_score(account_ctx, settings=None):
    """
    Deterministic weighted health scoring model (0-100):
      1. Product Engagement:   30 pts
      2. Support Ticket Health:25 pts
      3. Customer Satisfaction:20 pts
      4. Billing Health:       15 pts
      5. Renewal Proximity:    10 pts
    """
    settings = settings or {}
    low_threshold = float(settings.get("low_risk_threshold", 75))
    medium_threshold = float(settings.get("medium_risk_threshold", 45))

    telemetry = compute_telemetry_summary(account_ctx)
    pct_change = telemetry["engagement_change_pct"]
    utilization_ratio = telemetry["seat_utilization_pct"] / 100.0

    # 1. Product Engagement (30 pts)
    if pct_change >= 0:
        trend_pts = 24.0
    elif pct_change > -10:
        trend_pts = 21.0 + (pct_change / 10.0) * 2.0
    elif pct_change >= -25:
        # 10-25% decline -> moderate deduction (19 down to 14)
        ratio = (abs(pct_change) - 10.0) / 15.0
        trend_pts = 19.0 - ratio * 5.0
    elif pct_change >= -50:
        # 25-50% decline -> significant deduction (14 down to 6)
        ratio = (abs(pct_change) - 25.0) / 25.0
        trend_pts = 14.0 - ratio * 8.0
    else:
        # >50% decline -> severe deduction (5 down to 1)
        ratio = min(1.0, (abs(pct_change) - 50.0) / 40.0)
        trend_pts = 5.0 - ratio * 4.0

    if utilization_ratio >= 0.70:
        seat_pts = 6.0
    elif utilization_ratio >= 0.45:
        seat_pts = 4.0
    elif utilization_ratio >= 0.25:
        seat_pts = 2.0
    else:
        seat_pts = 0.5

    engagement_score = round(_clamp(trend_pts + seat_pts, 0.0, 30.0), 1)

    # 2. Support Ticket Health (25 pts)
    tickets = account_ctx.get("tickets", [])
    unresolved = [t for t in tickets if t.get("status") != "Resolved"]
    support_penalty = 0.0
    critical_unresolved = 0
    high_unresolved = 0
    oldest_unresolved_days = 0

    for t in unresolved:
        prio = t.get("priority", "Medium")
        age = int(t.get("days_unresolved", 0))
        oldest_unresolved_days = max(oldest_unresolved_days, age)

        if prio == "Critical":
            critical_unresolved += 1
            support_penalty += 5.5
            if age > 7:
                support_penalty += 1.2
            if age > 14:
                support_penalty += 1.3
        elif prio == "High":
            high_unresolved += 1
            support_penalty += 2.6
            if age > 7:
                support_penalty += 0.8
            if age > 14:
                support_penalty += 0.8
        elif prio == "Medium":
            support_penalty += 1.1
            if age > 14:
                support_penalty += 0.5
        else:
            support_penalty += 0.4

    support_score = round(_clamp(25.0 - support_penalty, 0.0, 25.0), 1)

    # 3. Customer Satisfaction (20 pts)
    csat = account_ctx.get("csat", {})
    latest_csat = float(csat.get("latest_score", 4.0))
    previous_csat = float(csat.get("previous_score", latest_csat))
    csat_delta = round(latest_csat - previous_csat, 2)

    base_csat_pts = _clamp((latest_csat / 5.0) * 16.0, 0.0, 16.0)
    if csat_delta >= 0:
        trend_csat_pts = 4.0
    elif csat_delta >= -0.5:
        trend_csat_pts = 2.5
    elif csat_delta >= -1.2:
        trend_csat_pts = 1.0
    else:
        trend_csat_pts = 0.0

    csat_score = round(_clamp(base_csat_pts + trend_csat_pts, 0.0, 20.0), 1)

    # 4. Billing Health (15 pts)
    billing = account_ctx.get("billing", {})
    days_overdue = int(billing.get("days_overdue", 0))
    late_history = int(billing.get("late_payments_last_12m", 0))

    if days_overdue <= 0:
        billing_score = 15.0 - (1.5 if late_history >= 2 else 0.0)
    elif days_overdue <= 7:
        billing_score = 12.0 - (1.0 if late_history >= 2 else 0.0)
    elif days_overdue <= 30:
        billing_score = 7.0 - (1.5 if late_history >= 2 else 0.0)
    else:
        billing_score = 2.0

    billing_score = round(_clamp(billing_score, 0.0, 15.0), 1)

    # 5. Renewal Proximity (10 pts)
    # Near renewal amplifies sensitivity to other warning signals rather than penalizing healthy accounts.
    renewal_dt = parse_iso_date(account_ctx.get("renewal_date"))
    days_to_renewal = (renewal_dt - date.today()).days
    other_total = engagement_score + support_score + csat_score + billing_score
    other_ratio = _clamp(other_total / 90.0, 0.0, 1.0)

    if days_to_renewal > 90:
        renewal_score = round(7.0 + 3.0 * other_ratio, 1)
    elif days_to_renewal > 30:
        renewal_score = round(4.5 + 5.0 * other_ratio, 1)
    else:
        renewal_score = round(1.0 + 8.5 * (other_ratio ** 1.3), 1)

    renewal_score = round(_clamp(renewal_score, 0.0, 10.0), 1)

    total_score = round(
        _clamp(
            engagement_score + support_score + csat_score + billing_score + renewal_score,
            0.0,
            100.0,
        ),
        1,
    )

    if total_score >= low_threshold:
        risk_level = "Low"
    elif total_score >= medium_threshold:
        risk_level = "Medium"
    else:
        risk_level = "Critical"

    avg_unresolved_age = (
        round(_mean([int(t.get("days_unresolved", 0)) for t in unresolved]), 1)
        if unresolved
        else 0.0
    )

    return {
        "health_score": round(total_score),
        "health_score_exact": total_score,
        "risk_level": risk_level,
        "days_to_renewal": days_to_renewal,
        "telemetry_summary": telemetry,
        "support_summary": {
            "open_tickets": len(unresolved),
            "total_tickets": len(tickets),
            "critical_bugs": critical_unresolved,
            "high_priority_bugs": high_unresolved,
            "oldest_unresolved_days": oldest_unresolved_days,
            "avg_unresolved_days": avg_unresolved_age,
        },
        "csat_summary": {
            "latest_score": latest_csat,
            "previous_score": previous_csat,
            "delta": csat_delta,
        },
        "billing_summary": {
            "days_overdue": days_overdue,
            "outstanding_amount": float(billing.get("outstanding_amount", 0.0)),
            "invoice_status": billing.get("invoice_status", "Paid"),
            "late_payments_last_12m": late_history,
        },
        "breakdown": [
            {
                "category": "Product Engagement",
                "score": engagement_score,
                "max_score": 30,
                "weight_pct": 30,
                "summary": f"{pct_change:+.1f}% login trend · {telemetry['seat_utilization_pct']:.0f}% seat adoption",
            },
            {
                "category": "Support Ticket Health",
                "score": support_score,
                "max_score": 25,
                "weight_pct": 25,
                "summary": f"{len(unresolved)} open ({critical_unresolved} critical, {high_unresolved} high)",
            },
            {
                "category": "Customer Satisfaction",
                "score": csat_score,
                "max_score": 20,
                "weight_pct": 20,
                "summary": f"CSAT {latest_csat:.1f}/5.0 ({csat_delta:+.1f} vs prior)",
            },
            {
                "category": "Billing Health",
                "score": billing_score,
                "max_score": 15,
                "weight_pct": 15,
                "summary": (
                    "All invoices current"
                    if days_overdue <= 0
                    else f"{days_overdue} days overdue ({format_inr(billing.get('outstanding_amount', 0))})"
                ),
            },
            {
                "category": "Renewal Proximity",
                "score": renewal_score,
                "max_score": 10,
                "weight_pct": 10,
                "summary": f"Renews in {max(0, days_to_renewal)} days · readiness modifier",
            },
        ],
    }
