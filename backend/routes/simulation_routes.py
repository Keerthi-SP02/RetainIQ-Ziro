from flask import Blueprint, jsonify, request
from routes.api_handlers import handle_simulate

simulation_bp = Blueprint("simulation", __name__)


@simulation_bp.post("/api/simulate/<int:account_id>")
def api_simulate(account_id):
    body = request.get_json(silent=True) or {}
    status, data = handle_simulate(account_id, body)
    return jsonify(data), status
