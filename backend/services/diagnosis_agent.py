from services.formatters import format_inr


def diagnose_account(account_ctx, health_result):
    """
    Explainable rule-based Root-Cause Diagnosis Agent.
    Evaluates causal rule heuristics across telemetry, support, CSAT, billing, and renewal timing.
    Never presents correlation as proven causation.
    """
    telemetry = health_result["telemetry_summary"]
    support = health_result["support_summary"]
    csat = health_result["csat_summary"]
    billing = health_result["billing_summary"]
    days_to_renewal = health_result["days_to_renewal"]
    risk_level = health_result["risk_level"]

    pct_change = telemetry["engagement_change_pct"]
    seat_util = telemetry["seat_utilization_pct"]
    critical_bugs = support["critical_bugs"]
    high_bugs = support["high_priority_bugs"]
    open_tickets = support["open_tickets"]
    oldest_days = support["oldest_unresolved_days"]
    avg_age = support["avg_unresolved_days"]
    latest_csat = csat["latest_score"]
    csat_delta = csat["delta"]
    days_overdue = billing["days_overdue"]
    late_12m = billing["late_payments_last_12m"]
    outstanding = billing["outstanding_amount"]

    tickets = [t for t in account_ctx.get("tickets", []) if t.get("status") != "Resolved"]
    critical_titles = [t["title"] for t in tickets if t.get("priority") == "Critical"]

    matched_rules = []

    # RULE 1: PRODUCT EXPERIENCE PROBLEM
    if pct_change <= -30 and critical_bugs >= 1 and oldest_days > 7:
        strength = 92 + min(6, critical_bugs * 2)
        evidence = [
            f"Weekly logins declined by {abs(pct_change):.1f}% (from {telemetry['previous_login_avg']} to {telemetry['current_login_avg']} avg/wk).",
            f"{critical_bugs} critical product bug(s) remain unresolved ({', '.join(critical_titles[:2])}).",
            f"Longest unresolved ticket has been open for {oldest_days} days (exceeding 7-day threshold).",
        ]
        if latest_csat < 3.0:
            evidence.append(f"CSAT dropped to {latest_csat:.1f}/5.0 ({csat_delta:+.1f} change).")
        matched_rules.append({
            "rule_id": "RULE_1_PRODUCT_EXPERIENCE",
            "label": "Unresolved Product Experience Issue",
            "diagnosis": "Declining engagement is likely associated with unresolved product issues.",
            "strength": strength,
            "evidence": evidence,
            "recommended_action": "Escalate open critical bugs to Engineering leads, establish daily remediation checkpoints, and brief the executive sponsor with a fixed resolution timeline.",
        })

    # RULE 2: CUSTOMER SUPPORT DISSATISFACTION
    if open_tickets >= 2 and avg_age >= 8 and latest_csat < 3.2:
        strength = 80 + min(12, open_tickets * 2)
        evidence = [
            f"{open_tickets} support tickets remain unresolved with an average age of {avg_age:.1f} days.",
            f"Latest CSAT score is {latest_csat:.1f}/5.0 (below 3.2 satisfaction threshold).",
            f"Customer feedback notes: \"{account_ctx.get('csat', {}).get('feedback', '')}\"",
        ]
        matched_rules.append({
            "rule_id": "RULE_2_SUPPORT_DISSATISFACTION",
            "label": "Support Responsiveness & Queue Friction",
            "diagnosis": "Poor support experience may be contributing to customer dissatisfaction.",
            "strength": strength,
            "evidence": evidence,
            "recommended_action": "Assign a senior technical support specialist to clear aged tickets and run a dedicated support recovery call within 48 hours.",
        })

    # RULE 3: BILLING FRICTION
    if days_overdue > 15 or (days_overdue > 0 and late_12m >= 2):
        strength = 76 + (12 if days_overdue > 30 else 4)
        evidence = [
            f"Current invoice is {days_overdue} days overdue with {format_inr(outstanding)} outstanding.",
            f"Account billing history shows {late_12m} late payment cycle(s) in the past 12 months.",
            f"Billing note: {account_ctx.get('billing', {}).get('payment_history_summary', '')}",
        ]
        matched_rules.append({
            "rule_id": "RULE_3_BILLING_FRICTION",
            "label": "Billing & Commercial Friction",
            "diagnosis": "Billing friction may be creating account instability.",
            "strength": strength,
            "evidence": evidence,
            "recommended_action": "Coordinate between CSM and Finance to review invoice discrepancies, confirm procurement/PO blockers, and offer structured payment terms before renewal.",
        })

    # RULE 4: LOW PRODUCT ADOPTION
    if pct_change <= -35 and seat_util < 50 and days_overdue <= 15:
        strength = 72 + (8 if seat_util < 35 else 0)
        evidence = [
            f"Login activity dropped by {abs(pct_change):.1f}% over the last 4 weeks.",
            f"Only {telemetry['active_users']} of {telemetry['licensed_users']} licensed seats ({seat_util:.0f}%) are actively logging in.",
            "Billing remains current, pointing toward adoption/enablement friction rather than commercial dispute.",
        ]
        matched_rules.append({
            "rule_id": "RULE_4_LOW_ADOPTION",
            "label": "Low Product Adoption & Seat Underutilization",
            "diagnosis": "Low product adoption and declining usage are the primary warning signals.",
            "strength": strength,
            "evidence": evidence,
            "recommended_action": "Launch a targeted stakeholder re-onboarding workshop focused on underused workflows and align success milestones with the account champion.",
        })

    # RULE 5: RENEWAL RISK
    if days_to_renewal <= 30 and (pct_change <= -10 or open_tickets >= 1 or days_overdue > 0):
        strength = 74 + (10 if pct_change <= -25 and open_tickets >= 2 else 0)
        evidence = [
            f"Contract renewal is {max(0, days_to_renewal)} days away ({account_ctx.get('renewal_date')}).",
            f"Engagement shifted {pct_change:+.1f}% with {open_tickets} unresolved ticket(s) still active.",
            f"Annual contract value at stake: {format_inr(account_ctx.get('acv', 0))} ACV.",
        ]
        matched_rules.append({
            "rule_id": "RULE_5_RENEWAL_RISK",
            "label": "Near-Term Renewal Exposure",
            "diagnosis": "The account is approaching renewal with unresolved dissatisfaction signals.",
            "strength": strength,
            "evidence": evidence,
            "recommended_action": "Convene an internal executive alignment review immediately and prepare a renewal risk mitigation plan with concrete engineering and CSM commitments.",
        })

    # Moderate / Softening catch-all for Medium accounts that don't hit severe thresholds
    if not matched_rules and risk_level == "Medium":
        evidence = []
        if pct_change < -8:
            evidence.append(f"Weekly login average softened by {abs(pct_change):.1f}% ({telemetry['previous_login_avg']} to {telemetry['current_login_avg']}).")
        if open_tickets > 0:
            evidence.append(f"{open_tickets} unresolved support ticket(s) ({high_bugs} high priority, max age {oldest_days}d).")
        if csat_delta < 0:
            evidence.append(f"CSAT slipped from {csat['previous_score']:.1f} to {latest_csat:.1f}.")
        if days_overdue > 0:
            evidence.append(f"Invoice overdue by {days_overdue} days.")

        matched_rules.append({
            "rule_id": "RULE_6_EARLY_DRIFT",
            "label": "Early Engagement & Satisfaction Drift",
            "diagnosis": "Moderate engagement softening and open service items indicate early disengagement risk.",
            "strength": 66,
            "evidence": evidence or ["Multiple mild negative signal shifts detected across usage and support."],
            "recommended_action": "Schedule a proactive QBR check-in with the primary champion, prioritize open high-priority tickets, and verify team enablement.",
        })

    # Healthy baseline
    if not matched_rules:
        return {
            "primary_rule_id": "HEALTHY_BASELINE",
            "primary_label": "Healthy Multi-Signal Profile",
            "primary_root_cause": "Account telemetry, support responsiveness, satisfaction, and billing indicators remain healthy.",
            "supporting_evidence": [
                f"Weekly engagement is stable/growing ({pct_change:+.1f}%) with {telemetry['seat_utilization_pct']:.0f}% seat adoption.",
                f"Support queue is clean ({open_tickets} open ticket(s); 0 critical bugs).",
                f"CSAT stands at {latest_csat:.1f}/5.0 and billing is current.",
            ],
            "secondary_factors": [],
            "recommended_next_action": "Maintain standard executive cadence and explore expansion or advocacy opportunities ahead of renewal.",
            "confidence_level": "High",
            "confidence_score": 90,
            "causal_disclaimer": "Rule-based signal correlation assessment; reflects observed operational indicators rather than proven causation.",
            "triggered_rules_count": 0,
        }

    matched_rules.sort(key=lambda r: r["strength"], reverse=True)
    primary = matched_rules[0]
    secondary = [
        {
            "rule_id": r["rule_id"],
            "label": r["label"],
            "diagnosis": r["diagnosis"],
            "evidence": r["evidence"][:2],
        }
        for r in matched_rules[1:]
    ]

    rule_count = len(matched_rules)
    if rule_count >= 3 or primary["strength"] >= 90:
        confidence_level = "High"
        confidence_score = min(95, 78 + rule_count * 5)
    elif rule_count == 2 or primary["strength"] >= 75:
        confidence_level = "Moderate"
        confidence_score = 72
    else:
        confidence_level = "Early Signal"
        confidence_score = 58

    return {
        "primary_rule_id": primary["rule_id"],
        "primary_label": primary["label"],
        "primary_root_cause": primary["diagnosis"],
        "supporting_evidence": primary["evidence"],
        "secondary_factors": secondary,
        "recommended_next_action": primary["recommended_action"],
        "confidence_level": confidence_level,
        "confidence_score": confidence_score,
        "causal_disclaimer": "Signals reflect observed correlations across product usage, support, CSAT, and billing rather than proven causation.",
        "triggered_rules_count": rule_count,
    }
