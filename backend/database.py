import sqlite3
from pathlib import Path
from config import Config


def get_connection(db_path=None):
    target = db_path or Config.DATABASE_PATH
    if target != ":memory:":
        Path(target).parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(target, timeout=15.0, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA busy_timeout = 10000;")
    if target != ":memory:":
        conn.execute("PRAGMA journal_mode = WAL;")
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_schema(conn):
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS accounts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            account_code TEXT UNIQUE NOT NULL,
            company_name TEXT NOT NULL,
            industry TEXT NOT NULL,
            segment TEXT NOT NULL,
            csm_name TEXT NOT NULL,
            contact_name TEXT NOT NULL,
            contact_role TEXT NOT NULL,
            contact_email TEXT NOT NULL,
            subscription_plan TEXT NOT NULL,
            mrr REAL NOT NULL,
            acv REAL NOT NULL,
            contract_start_date TEXT NOT NULL,
            renewal_date TEXT NOT NULL,
            licensed_users INTEGER NOT NULL,
            active_users INTEGER NOT NULL,
            previous_health_score REAL NOT NULL DEFAULT 75.0,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS weekly_logins (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            account_id INTEGER NOT NULL,
            week_index INTEGER NOT NULL,
            week_label TEXT NOT NULL,
            login_count INTEGER NOT NULL,
            FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS tickets (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            ticket_code TEXT UNIQUE NOT NULL,
            account_id INTEGER NOT NULL,
            title TEXT NOT NULL,
            description TEXT NOT NULL,
            priority TEXT NOT NULL,
            status TEXT NOT NULL,
            module TEXT NOT NULL,
            created_date TEXT NOT NULL,
            days_unresolved INTEGER NOT NULL,
            FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS csat_records (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            account_id INTEGER NOT NULL,
            latest_score REAL NOT NULL,
            previous_score REAL NOT NULL,
            feedback TEXT NOT NULL,
            recorded_date TEXT NOT NULL,
            FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS billing_records (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            account_id INTEGER NOT NULL,
            invoice_number TEXT NOT NULL,
            invoice_status TEXT NOT NULL,
            outstanding_amount REAL NOT NULL,
            days_overdue INTEGER NOT NULL,
            late_payments_last_12m INTEGER NOT NULL DEFAULT 0,
            payment_history_summary TEXT NOT NULL,
            due_date TEXT NOT NULL,
            FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS retention_playbooks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            account_id INTEGER NOT NULL,
            status TEXT NOT NULL,
            priority TEXT NOT NULL,
            primary_root_cause TEXT NOT NULL,
            recommended_strategy TEXT NOT NULL,
            generated_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS email_drafts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            account_id INTEGER NOT NULL,
            playbook_id INTEGER,
            recipient_name TEXT NOT NULL,
            recipient_email TEXT NOT NULL,
            subject TEXT NOT NULL,
            body TEXT NOT NULL,
            status TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
            FOREIGN KEY (playbook_id) REFERENCES retention_playbooks(id) ON DELETE SET NULL
        );

        CREATE TABLE IF NOT EXISTS executive_reviews (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            account_id INTEGER NOT NULL,
            playbook_id INTEGER,
            owner_name TEXT NOT NULL,
            objective TEXT NOT NULL,
            escalation_reason TEXT NOT NULL,
            agenda_json TEXT NOT NULL,
            attendees_json TEXT NOT NULL,
            priority TEXT NOT NULL,
            proposed_datetime TEXT,
            status TEXT NOT NULL,
            scheduled_at TEXT,
            FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
            FOREIGN KEY (playbook_id) REFERENCES retention_playbooks(id) ON DELETE SET NULL
        );

        CREATE TABLE IF NOT EXISTS tasks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            task_code TEXT UNIQUE NOT NULL,
            account_id INTEGER NOT NULL,
            assigned_csm TEXT NOT NULL,
            title TEXT NOT NULL,
            description TEXT NOT NULL,
            priority TEXT NOT NULL,
            due_date TEXT NOT NULL,
            status TEXT NOT NULL,
            created_at TEXT NOT NULL,
            completed_at TEXT,
            FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS activities (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            account_id INTEGER,
            company_name TEXT,
            event_type TEXT NOT NULL,
            title TEXT NOT NULL,
            description TEXT NOT NULL,
            severity TEXT NOT NULL,
            created_at TEXT NOT NULL,
            FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS agent_settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        );
        """
    )
    conn.commit()
