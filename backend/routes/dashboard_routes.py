from flask import Blueprint, jsonify, request
from routes.api_handlers import handle_health, handle_dashboard, handle_risk_analysis

dashboard_bp = Blueprint("dashboard", __name__)


@dashboard_bp.get("/api/health")
def api_health():
    status, data = handle_health()
    return jsonify(data), status


@dashboard_bp.get("/api/dashboard")
def api_dashboard():
    status, data = handle_dashboard(request.args.to_dict())
    return jsonify(data), status


@dashboard_bp.get("/api/risk-analysis")
def api_risk_analysis():
    status, data = handle_risk_analysis()
    return jsonify(data), status
