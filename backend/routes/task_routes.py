from flask import Blueprint, jsonify, request
from routes.api_handlers import handle_get_tasks, handle_create_task, handle_update_task

task_bp = Blueprint("tasks", __name__)


@task_bp.get("/api/tasks")
def api_get_tasks():
    status, data = handle_get_tasks(request.args.to_dict())
    return jsonify(data), status


@task_bp.post("/api/tasks")
def api_create_task():
    body = request.get_json(silent=True) or {}
    status, data = handle_create_task(body)
    return jsonify(data), status


@task_bp.put("/api/tasks/<int:task_id>")
def api_update_task(task_id):
    body = request.get_json(silent=True) or {}
    status, data = handle_update_task(task_id, body)
    return jsonify(data), status
