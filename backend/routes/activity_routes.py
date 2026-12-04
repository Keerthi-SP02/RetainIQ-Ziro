from flask import Blueprint, jsonify, request
from routes.api_handlers import (
    handle_activities,
    handle_get_settings,
    handle_update_settings,
    handle_demo_reset,
)

activity_bp = Blueprint("activities", __name__)


@activity_bp.get("/api/activities")
def api_activities():
    status, data = handle_activities(request.args.to_dict())
    return jsonify(data), status


@activity_bp.get("/api/settings")
def api_get_settings():
    status, data = handle_get_settings()
    return jsonify(data), status


@activity_bp.put("/api/settings")
def api_update_settings():
    body = request.get_json(silent=True) or {}
    status, data = handle_update_settings(body)
    return jsonify(data), status


@activity_bp.post("/api/demo/reset")
def api_demo_reset():
    status, data = handle_demo_reset()
    return jsonify(data), status
