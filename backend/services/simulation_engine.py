import copy
from services.health_engine import calculate_health_score
from services.churn_engine import calculate_churn_probability
from services.diagnosis_agent import diagnose_account


def run_what_if_simulation(account_ctx, resolved_ticket_ids=None, settings=None):
    """
    Non-destructive simulation: clones account context in memory, marks selected
    tickets as Resolved, and recomputes Health Score, Churn Probability, and Diagnosis.
    Never modifies database records.
    """
    resolved_set = set(int(tid) for tid in (resolved_ticket_ids or []))

    # Current baseline state
    before_health = calculate_health_score(account_ctx, settings)
    before_churn = calculate_churn_probability(account_ctx, before_health)
    before_diagnosis = diagnose_account(account_ctx, before_health)

    # Simulated cloned state
    sim_ctx = copy.deepcopy(account_ctx)
    simulated_resolved = []
    remaining_unresolved = []

    for ticket in sim_ctx.get("tickets", []):
        if int(ticket["id"]) in resolved_set and ticket.get("status") != "Resolved":
            ticket["status"] = "Resolved"
            simulated_resolved.append(ticket)
        elif ticket.get("status") != "Resolved":
            remaining_unresolved.append(ticket)

    after_health = calculate_health_score(sim_ctx, settings)
    after_churn = calculate_churn_probability(sim_ctx, after_health)
    after_diagnosis = diagnose_account(sim_ctx, after_health)

    before_score = before_health["health_score"]
    after_score = after_health["health_score"]
    score_delta = round(after_score - before_score, 1)
    improvement_pct = (
        round(((after_score - before_score) / before_score) * 100.0, 1)
        if before_score > 0
        else 0.0
    )
    churn_delta = round(after_churn["churn_probability"] - before_churn["churn_probability"], 1)

    return {
        "account_id": account_ctx["id"],
        "company_name": account_ctx["company_name"],
        "selected_ticket_ids": sorted(list(resolved_set)),
        "resolved_tickets_count": len(simulated_resolved),
        "remaining_unresolved_tickets": remaining_unresolved,
        "current_state": {
            "health_score": before_score,
            "risk_level": before_health["risk_level"],
            "churn_probability": before_churn["churn_probability"],
            "open_tickets": before_health["support_summary"]["open_tickets"],
            "critical_bugs": before_health["support_summary"]["critical_bugs"],
            "high_priority_bugs": before_health["support_summary"]["high_priority_bugs"],
            "breakdown": before_health["breakdown"],
            "primary_root_cause": before_diagnosis["primary_root_cause"],
        },
        "simulated_state": {
            "health_score": after_score,
            "risk_level": after_health["risk_level"],
            "churn_probability": after_churn["churn_probability"],
            "open_tickets": after_health["support_summary"]["open_tickets"],
            "critical_bugs": after_health["support_summary"]["critical_bugs"],
            "high_priority_bugs": after_health["support_summary"]["high_priority_bugs"],
            "breakdown": after_health["breakdown"],
            "primary_root_cause": after_diagnosis["primary_root_cause"],
        },
        "comparison": {
            "score_delta": score_delta,
            "improvement_pct": improvement_pct,
            "churn_probability_delta": churn_delta,
            "risk_transition": f"{before_health['risk_level']} -> {after_health['risk_level']}",
            "category_deltas": [
                {
                    "category": b_item["category"],
                    "before": b_item["score"],
                    "after": a_item["score"],
                    "max_score": b_item["max_score"],
                    "delta": round(a_item["score"] - b_item["score"], 1),
                }
                for b_item, a_item in zip(before_health["breakdown"], after_health["breakdown"])
            ],
        },
        "simulation_disclaimer": "Simulation runs strictly in memory on cloned account signals without altering stored account records.",
    }
