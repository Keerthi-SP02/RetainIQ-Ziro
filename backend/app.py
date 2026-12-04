import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from dotenv import load_dotenv
from flask import Flask, jsonify
from flask_cors import CORS

from config import Config
from database import get_connection
from seed_data import seed_database
from routes.dashboard_routes import dashboard_bp
from routes.account_routes import account_bp
from routes.retention_routes import retention_bp
from routes.task_routes import task_bp
from routes.simulation_routes import simulation_bp
from routes.activity_routes import activity_bp

load_dotenv()


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    origins = (
        "*"
        if Config.CORS_ORIGINS == "*"
        else [o.strip() for o in Config.CORS_ORIGINS.split(",") if o.strip()]
    )
    CORS(app, resources={r"/api/*": {"origins": origins}})

    # Initialize & seed SQLite automatically on startup
    conn = get_connection()
    try:
        seed_database(conn, reset=False)
    finally:
        conn.close()

    app.register_blueprint(dashboard_bp)
    app.register_blueprint(account_bp)
    app.register_blueprint(retention_bp)
    app.register_blueprint(task_bp)
    app.register_blueprint(simulation_bp)
    app.register_blueprint(activity_bp)

    @app.errorhandler(404)
    def not_found(_err):
        return jsonify({"error": "Endpoint not found."}), 404

    @app.errorhandler(500)
    def server_error(_err):
        app.logger.exception("Unhandled internal server error")
        return jsonify({"error": "Internal server error."}), 500

    return app


app = create_app()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", Config.PORT))
    app.run(host="0.0.0.0", port=port, debug=Config.FLASK_ENV == "development")
