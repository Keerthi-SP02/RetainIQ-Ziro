from flask import Blueprint, jsonify, request
from routes.api_handlers import (
    handle_retention_playbooks_list,
    handle_generate_retention,
    handle_save_retention_email,
    handle_schedule_review,
)

retention_bp = Blueprint("retention", __name__)


@retention_bp.get("/api/retention/playbooks")
def api_playbooks_list():
    status, data = handle_retention_playbooks_list()
    return jsonify(data), status


@retention_bp.post("/api/retention/generate/<int:account_id>")
def api_generate_retention(account_id):
    status, data = handle_generate_retention(account_id)
    return jsonify(data), status


@retention_bp.post("/api/retention/email/<int:account_id>")
def api_save_email(account_id):
    body = request.get_json(silent=True) or {}
    status, data = handle_save_retention_email(account_id, body)
    return jsonify(data), status


@retention_bp.post("/api/retention/schedule-review/<int:account_id>")
def api_schedule_review(account_id):
    body = request.get_json(silent=True) or {}
    status, data = handle_schedule_review(account_id, body)
    return jsonify(data), status
