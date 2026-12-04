"""
Lightweight Python 3 stdlib HTTP server wrapping RetainIQ route handlers.
Used by the local preview orchestrator when Flask is not installed in the container,
while executing the exact same SQLite database and Python service engines.
"""
import json
import os
import re
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

sys.path.insert(0, str(Path(__file__).resolve().parent))

from database import get_connection
from seed_data import seed_database
from routes.api_handlers import (
    handle_health,
    handle_dashboard,
    handle_accounts,
    handle_account_detail,
    handle_account_health,
    handle_account_diagnosis,
    handle_account_briefing,
    handle_account_briefing_pdf,
    handle_risk_analysis,
    handle_retention_playbooks_list,
    handle_generate_retention,
    handle_save_retention_email,
    handle_schedule_review,
    handle_get_tasks,
    handle_create_task,
    handle_update_task,
    handle_simulate,
    handle_activities,
    handle_get_settings,
    handle_update_settings,
    handle_demo_reset,
)


class RetainIQHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, format, *args):
        # Keep stdout clean
        pass

    def _send_json(self, status, payload):
        raw = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.end_headers()
        self.wfile.write(raw)

    def _send_pdf(self, status, pdf_bytes, filename):
        self.send_response(status)
        self.send_header("Content-Type", "application/pdf")
        self.send_header("Content-Disposition", f'attachment; filename="{filename}"')
        self.send_header("Content-Length", str(len(pdf_bytes)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(pdf_bytes)

    def _read_json_body(self):
        length = int(self.headers.get("Content-Length", "0") or 0)
        if length <= 0:
            return {}
        raw = self.rfile.read(length).decode("utf-8")
        try:
            return json.loads(raw) if raw else {}
        except json.JSONDecodeError:
            return {}

    def _query_params(self, query_str):
        parsed = parse_qs(query_str)
        return {k: v[0] for k, v in parsed.items() if v}

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path
        params = self._query_params(parsed.query)

        try:
            if path == "/api/health":
                st, data = handle_health()
                return self._send_json(st, data)
            if path == "/api/dashboard":
                st, data = handle_dashboard(params)
                return self._send_json(st, data)
            if path == "/api/accounts":
                st, data = handle_accounts(params)
                return self._send_json(st, data)
            if path == "/api/risk-analysis":
                st, data = handle_risk_analysis()
                return self._send_json(st, data)
            if path == "/api/retention/playbooks":
                st, data = handle_retention_playbooks_list()
                return self._send_json(st, data)
            if path == "/api/tasks":
                st, data = handle_get_tasks(params)
                return self._send_json(st, data)
            if path == "/api/activities":
                st, data = handle_activities(params)
                return self._send_json(st, data)
            if path == "/api/settings":
                st, data = handle_get_settings()
                return self._send_json(st, data)

            m = re.fullmatch(r"/api/accounts/(\d+)", path)
            if m:
                st, data = handle_account_detail(int(m.group(1)))
                return self._send_json(st, data)

            m = re.fullmatch(r"/api/accounts/(\d+)/health", path)
            if m:
                st, data = handle_account_health(int(m.group(1)))
                return self._send_json(st, data)

            m = re.fullmatch(r"/api/accounts/(\d+)/diagnosis", path)
            if m:
                st, data = handle_account_diagnosis(int(m.group(1)))
                return self._send_json(st, data)

            m = re.fullmatch(r"/api/accounts/(\d+)/briefing", path)
            if m:
                st, data = handle_account_briefing(int(m.group(1)))
                return self._send_json(st, data)

            m = re.fullmatch(r"/api/accounts/(\d+)/briefing/pdf", path)
            if m:
                st, payload, ctype = handle_account_briefing_pdf(int(m.group(1)))
                if st != 200:
                    return self._send_json(st, payload)
                fname = ctype.split("filename=")[-1] if "filename=" in ctype else "briefing.pdf"
                return self._send_pdf(st, payload, fname)

            return self._send_json(404, {"error": f"Endpoint {path} not found."})
        except Exception as exc:
            return self._send_json(500, {"error": str(exc)})

    def do_POST(self):
        parsed = urlparse(self.path)
        path = parsed.path
        body = self._read_json_body()

        try:
            if path == "/api/tasks":
                st, data = handle_create_task(body)
                return self._send_json(st, data)
            if path == "/api/demo/reset":
                st, data = handle_demo_reset()
                return self._send_json(st, data)

            m = re.fullmatch(r"/api/retention/generate/(\d+)", path)
            if m:
                st, data = handle_generate_retention(int(m.group(1)))
                return self._send_json(st, data)

            m = re.fullmatch(r"/api/retention/email/(\d+)", path)
            if m:
                st, data = handle_save_retention_email(int(m.group(1)), body)
                return self._send_json(st, data)

            m = re.fullmatch(r"/api/retention/schedule-review/(\d+)", path)
            if m:
                st, data = handle_schedule_review(int(m.group(1)), body)
                return self._send_json(st, data)

            m = re.fullmatch(r"/api/simulate/(\d+)", path)
            if m:
                st, data = handle_simulate(int(m.group(1)), body)
                return self._send_json(st, data)

            return self._send_json(404, {"error": f"Endpoint {path} not found."})
        except Exception as exc:
            return self._send_json(500, {"error": str(exc)})

    def do_PUT(self):
        parsed = urlparse(self.path)
        path = parsed.path
        body = self._read_json_body()

        try:
            if path == "/api/settings":
                st, data = handle_update_settings(body)
                return self._send_json(st, data)

            m = re.fullmatch(r"/api/tasks/(\d+)", path)
            if m:
                st, data = handle_update_task(int(m.group(1)), body)
                return self._send_json(st, data)

            return self._send_json(404, {"error": f"Endpoint {path} not found."})
        except Exception as exc:
            return self._send_json(500, {"error": str(exc)})


def main():
    conn = get_connection()
    try:
        seed_database(conn, reset=False)
    finally:
        conn.close()

    port = int(os.environ.get("PYTHON_PORT", 5001))
    server = ThreadingHTTPServer(("127.0.0.1", port), RetainIQHandler)
    print(f"RetainIQ Python engine listening on http://127.0.0.1:{port}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
