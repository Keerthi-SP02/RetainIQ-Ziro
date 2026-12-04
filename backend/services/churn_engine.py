import math

try:
    import numpy as np
    HAS_NUMPY = True
except ImportError:
    HAS_NUMPY = False


def _sigmoid(x):
    if HAS_NUMPY:
        return float(1.0 / (1.0 + np.exp(-x)))
    return 1.0 / (1.0 + math.exp(-x))


def calculate_churn_probability(account_ctx, health_result):
    """
    Transparent, deterministic heuristic churn probability model.
    Distinct from (100 - health_score): models compounding multi-signal interactions
    (engagement drop velocity, critical bugs, CSAT plunge, billing friction, renewal urgency).

    NOTE: This is a simulated heuristic estimate, not a statistically validated prediction.
    """
    telemetry = health_result["telemetry_summary"]
    support = health_result["support_summary"]
    csat = health_result["csat_summary"]
    billing = health_result["billing_summary"]
    days_to_renewal = health_result["days_to_renewal"]

    pct_change = telemetry["engagement_change_pct"]
    seat_util = telemetry["seat_utilization_pct"]
    critical_bugs = support["critical_bugs"]
    high_bugs = support["high_priority_bugs"]
    oldest_age = support["oldest_unresolved_days"]
    latest_csat = csat["latest_score"]
    csat_delta = csat["delta"]
    days_overdue = billing["days_overdue"]
    late_12m = billing["late_payments_last_12m"]

    # Base log-odds representing baseline B2B SaaS annual churn (~4%)
    log_odds = -3.15
    drivers = []

    # Signal 1: Engagement cliff velocity
    if pct_change <= -40:
        log_odds += 1.45
        drivers.append({"signal": "Severe engagement drop (>40%)", "impact": "+High"})
    elif pct_change <= -25:
        log_odds += 0.95
        drivers.append({"signal": "Significant engagement decline (25–40%)", "impact": "+Moderate"})
    elif pct_change <= -10:
        log_odds += 0.45
        drivers.append({"signal": "Moderate usage softening (10–25%)", "impact": "+Low"})
    elif pct_change >= 5:
        log_odds -= 0.35

    if seat_util < 35:
        log_odds += 0.55
        drivers.append({"signal": f"Low active seat adoption ({seat_util:.0f}%)", "impact": "+Moderate"})

    # Signal 2: Unresolved critical/high bugs & ticket aging
    if critical_bugs >= 2:
        log_odds += 1.35
        drivers.append({"signal": f"{critical_bugs} unresolved critical bugs", "impact": "+High"})
    elif critical_bugs == 1:
        log_odds += 0.75
        drivers.append({"signal": "1 unresolved critical bug", "impact": "+Moderate"})

    if high_bugs >= 2:
        log_odds += 0.50
    if oldest_age > 14:
        log_odds += 0.40
        drivers.append({"signal": f"Ticket unresolved for {oldest_age} days", "impact": "+Moderate"})

    # Signal 3: CSAT drop
    if latest_csat < 2.5:
        log_odds += 1.15
        drivers.append({"signal": f"Critical CSAT score ({latest_csat:.1f}/5.0)", "impact": "+High"})
    elif latest_csat < 3.5:
        log_odds += 0.55
        drivers.append({"signal": f"Below-target CSAT ({latest_csat:.1f}/5.0)", "impact": "+Moderate"})

    if csat_delta <= -1.0:
        log_odds += 0.45

    # Signal 4: Billing friction
    if days_overdue > 30:
        log_odds += 1.10
        drivers.append({"signal": f"Invoice {days_overdue} days overdue", "impact": "+High"})
    elif days_overdue > 15:
        log_odds += 0.65
        drivers.append({"signal": f"Invoice {days_overdue} days overdue", "impact": "+Moderate"})
    elif days_overdue > 0:
        log_odds += 0.25

    if late_12m >= 2:
        log_odds += 0.30

    # Signal 5: Renewal urgency amplification ONLY when warning signals already exist
    warning_count = len(drivers)
    if days_to_renewal <= 30 and warning_count >= 2:
        log_odds += 0.65
        drivers.append({"signal": f"Renewal in {max(0, days_to_renewal)} days with active friction", "impact": "+Amplifier"})
    elif days_to_renewal <= 45 and warning_count >= 1:
        log_odds += 0.25

    prob_pct = round(_sigmoid(log_odds) * 100.0, 1)
    prob_pct = max(3.0, min(94.0, prob_pct))

    return {
        "churn_probability": round(prob_pct),
        "churn_probability_exact": prob_pct,
        "is_simulated_heuristic": True,
        "methodology_note": (
            "Simulated heuristic estimate derived from non-linear multi-signal rules "
            "(engagement drop, unresolved critical bugs, CSAT decline, billing friction, "
            "and renewal proximity). Not a statistically validated ML prediction."
        ),
        "top_drivers": drivers[:4],
    }
