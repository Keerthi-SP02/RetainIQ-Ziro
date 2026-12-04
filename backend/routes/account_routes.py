from flask import Blueprint, Response, jsonify, request
from routes.api_handlers import (
    handle_accounts,
    handle_account_detail,
    handle_account_health,
    handle_account_diagnosis,
    handle_account_briefing,
    handle_account_briefing_pdf,
)

account_bp = Blueprint("accounts", __name__)


@account_bp.get("/api/accounts")
def api_accounts():
    status, data = handle_accounts(request.args.to_dict())
    return jsonify(data), status


@account_bp.get("/api/accounts/<int:account_id>")
def api_account_detail(account_id):
    status, data = handle_account_detail(account_id)
    return jsonify(data), status


@account_bp.get("/api/accounts/<int:account_id>/health")
def api_account_health(account_id):
    status, data = handle_account_health(account_id)
    return jsonify(data), status


@account_bp.get("/api/accounts/<int:account_id>/diagnosis")
def api_account_diagnosis(account_id):
    status, data = handle_account_diagnosis(account_id)
    return jsonify(data), status


@account_bp.get("/api/accounts/<int:account_id>/briefing")
def api_account_briefing(account_id):
    status, data = handle_account_briefing(account_id)
    return jsonify(data), status


@account_bp.get("/api/accounts/<int:account_id>/briefing/pdf")
def api_account_briefing_pdf(account_id):
    status, payload, ctype = handle_account_briefing_pdf(account_id)
    if status != 200:
        return jsonify(payload), status
    filename = "meeting_briefing.pdf"
    if "filename=" in ctype:
        filename = ctype.split("filename=")[-1]
    return Response(
        payload,
        status=200,
        mimetype="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
