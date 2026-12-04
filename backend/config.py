import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent


class Config:
    PORT = int(os.environ.get("PORT", 5000))
    HOST = os.environ.get("HOST", "0.0.0.0")
    FLASK_ENV = os.environ.get("FLASK_ENV", "production")
    DATABASE_PATH = os.environ.get("DATABASE_PATH", str(BASE_DIR / "retainiq.db"))
    CORS_ORIGINS = os.environ.get("CORS_ORIGINS", "*")
    SECRET_KEY = os.environ.get("SECRET_KEY", "retainiq-demo-session-key")
