"""Storage layer for Garage Log.

Uses Postgres (via DATABASE_URL) when set, otherwise falls back to a local
SQLite file for development. Render's free web-service filesystem is wiped
on every redeploy/restart, so production MUST set DATABASE_URL to an
external Postgres instance (e.g. Supabase/Neon free tier) or data will be
lost. Photos are stored in Supabase Storage (see storage.py), not on disk,
for the same reason.

Every client/vehicle belongs to a user (see auth.py). Jobs/parts/photos
aren't directly tagged with a user_id — they're scoped transitively through
the vehicle they belong to, and server.py always resolves/checks vehicle (or
job) ownership before calling the job/photo functions below, so those
functions trust the caller rather than re-checking user_id themselves.
"""
import os
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone

DATABASE_URL = os.environ.get("DATABASE_URL")
USE_POSTGRES = bool(DATABASE_URL)

if USE_POSTGRES:
    import psycopg2
    import psycopg2.extras

    @contextmanager
    def get_conn():
        conn = psycopg2.connect(DATABASE_URL)
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    PH = "%s"
else:
    DB_PATH = os.path.join(os.path.dirname(__file__), "garage_log.db")

    @contextmanager
    def get_conn():
        conn = sqlite3.connect(DB_PATH)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON")
        try:
            yield conn
            conn.commit()
        finally:
            conn.close()

    PH = "?"


def now_iso():
    return datetime.now(timezone.utc).isoformat()


def new_id():
    return str(uuid.uuid4())


def init_db():
    with get_conn() as conn:
        cur = conn.cursor()
        if USE_POSTGRES:
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id TEXT PRIMARY KEY,
                    username TEXT NOT NULL UNIQUE,
                    password_hash TEXT NOT NULL,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
                )
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS clients (
                    id TEXT PRIMARY KEY,
                    name TEXT,
                    phone TEXT,
                    email TEXT,
                    notes TEXT,
                    created_at TEXT NOT NULL
                )
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS vehicles (
                    id TEXT PRIMARY KEY,
                    client_id TEXT REFERENCES clients(id) ON DELETE SET NULL,
                    year INTEGER,
                    make TEXT,
                    model TEXT,
                    trim TEXT,
                    vin TEXT,
                    nickname TEXT,
                    mileage INTEGER,
                    created_at TEXT NOT NULL
                )
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS jobs (
                    id TEXT PRIMARY KEY,
                    vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
                    date TEXT NOT NULL,
                    service_tags TEXT NOT NULL,
                    odometer INTEGER,
                    labor_hours REAL,
                    labor_by TEXT,
                    notes TEXT,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS job_parts (
                    id TEXT PRIMARY KEY,
                    job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
                    name TEXT NOT NULL,
                    part_number TEXT,
                    cost REAL,
                    quantity INTEGER
                )
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS job_photos (
                    id TEXT PRIMARY KEY,
                    job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
                    url TEXT NOT NULL,
                    caption TEXT,
                    taken_at TEXT NOT NULL
                )
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS hidden_service_tags (
                    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    tag TEXT NOT NULL,
                    PRIMARY KEY (user_id, tag)
                )
                """
            )
            cur.execute("ALTER TABLE clients ADD COLUMN IF NOT EXISTS user_id TEXT REFERENCES users(id) ON DELETE CASCADE")
            cur.execute("ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS user_id TEXT REFERENCES users(id) ON DELETE CASCADE")
            cur.execute("ALTER TABLE jobs ADD COLUMN IF NOT EXISTS labor_by TEXT")
        else:
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id TEXT PRIMARY KEY,
                    username TEXT NOT NULL UNIQUE,
                    password_hash TEXT NOT NULL,
                    created_at TEXT NOT NULL
                )
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS clients (
                    id TEXT PRIMARY KEY,
                    name TEXT,
                    phone TEXT,
                    email TEXT,
                    notes TEXT,
                    created_at TEXT NOT NULL
                )
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS vehicles (
                    id TEXT PRIMARY KEY,
                    client_id TEXT REFERENCES clients(id) ON DELETE SET NULL,
                    year INTEGER,
                    make TEXT,
                    model TEXT,
                    trim TEXT,
                    vin TEXT,
                    nickname TEXT,
                    mileage INTEGER,
                    created_at TEXT NOT NULL
                )
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS jobs (
                    id TEXT PRIMARY KEY,
                    vehicle_id TEXT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
                    date TEXT NOT NULL,
                    service_tags TEXT NOT NULL,
                    odometer INTEGER,
                    labor_hours REAL,
                    labor_by TEXT,
                    notes TEXT,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS job_parts (
                    id TEXT PRIMARY KEY,
                    job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
                    name TEXT NOT NULL,
                    part_number TEXT,
                    cost REAL,
                    quantity INTEGER
                )
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS job_photos (
                    id TEXT PRIMARY KEY,
                    job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
                    url TEXT NOT NULL,
                    caption TEXT,
                    taken_at TEXT NOT NULL
                )
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS hidden_service_tags (
                    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    tag TEXT NOT NULL,
                    PRIMARY KEY (user_id, tag)
                )
                """
            )
            for alter in (
                "ALTER TABLE clients ADD COLUMN user_id TEXT REFERENCES users(id)",
                "ALTER TABLE vehicles ADD COLUMN user_id TEXT REFERENCES users(id)",
                "ALTER TABLE jobs ADD COLUMN labor_by TEXT",
            ):
                try:
                    cur.execute(alter)
                except sqlite3.OperationalError:
                    pass  # column already exists

    # One-time migration for the first version of this table, which had an
    # "email" column instead of "username" — harmless/no-op once renamed, or
    # on a fresh install that never had an "email" column to begin with.
    try:
        with get_conn() as conn:
            conn.cursor().execute("ALTER TABLE users RENAME COLUMN email TO username")
    except Exception:
        pass


def _rows(cur):
    cols = [c.name if USE_POSTGRES else c[0] for c in cur.description]
    return [dict(zip(cols, r)) for r in cur.fetchall()]


def _row(cur):
    rows = _rows(cur)
    return rows[0] if rows else None


# ---------- users ----------

def create_user(username, password_hash):
    uid = new_id()
    with get_conn() as conn:
        cur = conn.cursor()
        if USE_POSTGRES:
            cur.execute(
                f"INSERT INTO users (id, username, password_hash) VALUES ({PH},{PH},{PH})",
                (uid, username, password_hash),
            )
        else:
            cur.execute(
                f"INSERT INTO users (id, username, password_hash, created_at) VALUES ({PH},{PH},{PH},{PH})",
                (uid, username, password_hash, now_iso()),
            )
    return uid


def get_user_by_username(username):
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(f"SELECT * FROM users WHERE username = {PH}", (username,))
        return _row(cur)


def get_user_by_id(user_id):
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(f"SELECT * FROM users WHERE id = {PH}", (user_id,))
        return _row(cur)


# ---------- clients ----------

def list_clients(user_id):
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(f"SELECT * FROM clients WHERE user_id = {PH} ORDER BY name", (user_id,))
        return _rows(cur)


def get_client(user_id, client_id):
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(f"SELECT * FROM clients WHERE id = {PH} AND user_id = {PH}", (client_id, user_id))
        return _row(cur)


def create_client(user_id, name, phone, email, notes):
    cid = new_id()
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            f"INSERT INTO clients (id, name, phone, email, notes, created_at, user_id) VALUES ({PH},{PH},{PH},{PH},{PH},{PH},{PH})",
            (cid, name, phone, email, notes, now_iso(), user_id),
        )
    return cid


def update_client(user_id, client_id, name, phone, email, notes):
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            f"UPDATE clients SET name={PH}, phone={PH}, email={PH}, notes={PH} WHERE id={PH} AND user_id={PH}",
            (name, phone, email, notes, client_id, user_id),
        )


def delete_client(user_id, client_id):
    with get_conn() as conn:
        cur = conn.cursor()
        # vehicles keep existing (client_id set to NULL) rather than deleting their job history
        cur.execute(f"UPDATE vehicles SET client_id = NULL WHERE client_id = {PH} AND user_id = {PH}", (client_id, user_id))
        cur.execute(f"DELETE FROM clients WHERE id = {PH} AND user_id = {PH}", (client_id, user_id))


# ---------- vehicles ----------

def list_vehicles(user_id):
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            f"""
            SELECT v.*, c.name AS client_name,
                (SELECT COUNT(*) FROM jobs j WHERE j.vehicle_id = v.id) AS job_count,
                COALESCE((
                    SELECT SUM(p.cost * COALESCE(p.quantity,1))
                    FROM job_parts p JOIN jobs j2 ON j2.id = p.job_id
                    WHERE j2.vehicle_id = v.id
                ), 0) AS parts_total
            FROM vehicles v LEFT JOIN clients c ON c.id = v.client_id
            WHERE v.user_id = {PH}
            ORDER BY v.created_at DESC
            """,
            (user_id,),
        )
        return _rows(cur)


def list_vehicles_by_client(user_id, client_id):
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            f"SELECT * FROM vehicles WHERE client_id = {PH} AND user_id = {PH} ORDER BY created_at DESC",
            (client_id, user_id),
        )
        return _rows(cur)


def get_vehicle(user_id, vehicle_id):
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            f"""
            SELECT v.*, c.name AS client_name
            FROM vehicles v LEFT JOIN clients c ON c.id = v.client_id
            WHERE v.id = {PH} AND v.user_id = {PH}
            """,
            (vehicle_id, user_id),
        )
        return _row(cur)


def create_vehicle(user_id, client_id, year, make, model, trim, vin, nickname, mileage):
    if client_id and not get_client(user_id, client_id):
        client_id = None  # ignore a client_id that isn't this user's own
    vid = new_id()
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            f"""INSERT INTO vehicles (id, client_id, year, make, model, trim, vin, nickname, mileage, created_at, user_id)
                VALUES ({PH},{PH},{PH},{PH},{PH},{PH},{PH},{PH},{PH},{PH},{PH})""",
            (vid, client_id, year, make, model, trim, vin, nickname, mileage, now_iso(), user_id),
        )
    return vid


def update_vehicle(user_id, vehicle_id, client_id, year, make, model, trim, vin, nickname, mileage):
    if client_id and not get_client(user_id, client_id):
        client_id = None
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            f"""UPDATE vehicles SET client_id={PH}, year={PH}, make={PH}, model={PH}, trim={PH},
                vin={PH}, nickname={PH}, mileage={PH} WHERE id={PH} AND user_id={PH}""",
            (client_id, year, make, model, trim, vin, nickname, mileage, vehicle_id, user_id),
        )


def delete_vehicle(user_id, vehicle_id):
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(f"DELETE FROM vehicles WHERE id = {PH} AND user_id = {PH}", (vehicle_id, user_id))  # cascades jobs/parts/photos


def get_vehicle_totals(vehicle_id):
    """Caller must have already verified vehicle ownership via get_vehicle()."""
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(f"SELECT COUNT(*) AS n, COALESCE(SUM(labor_hours),0) AS hrs FROM jobs WHERE vehicle_id = {PH}", (vehicle_id,))
        row = _row(cur)
        cur.execute(
            f"""SELECT COALESCE(SUM(p.cost * COALESCE(p.quantity,1)),0) AS parts_cost
                FROM job_parts p JOIN jobs j ON j.id = p.job_id WHERE j.vehicle_id = {PH}""",
            (vehicle_id,),
        )
        cost_row = _row(cur)
        return {
            "job_count": row["n"] if row else 0,
            "labor_hours": float(row["hrs"]) if row else 0.0,
            "parts_cost": float(cost_row["parts_cost"]) if cost_row else 0.0,
        }


# ---------- service tags ----------

def get_hidden_tags(user_id):
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(f"SELECT tag FROM hidden_service_tags WHERE user_id = {PH}", (user_id,))
        return {r[0] for r in cur.fetchall()}


def hide_service_tag(user_id, tag):
    with get_conn() as conn:
        cur = conn.cursor()
        if USE_POSTGRES:
            cur.execute(
                f"INSERT INTO hidden_service_tags (user_id, tag) VALUES ({PH},{PH}) ON CONFLICT DO NOTHING",
                (user_id, tag),
            )
        else:
            cur.execute(
                f"INSERT OR IGNORE INTO hidden_service_tags (user_id, tag) VALUES ({PH},{PH})",
                (user_id, tag),
            )


# ---------- jobs ----------

_PARTS_TOTAL_SUBQUERY = """
    COALESCE((SELECT SUM(p.cost * COALESCE(p.quantity,1)) FROM job_parts p WHERE p.job_id = j.id), 0) AS parts_total
"""


def list_recent_jobs(user_id, limit=100):
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            f"""
            SELECT j.*, v.nickname, v.year, v.make, v.model, c.name AS client_name, {_PARTS_TOTAL_SUBQUERY}
            FROM jobs j
            JOIN vehicles v ON v.id = j.vehicle_id
            LEFT JOIN clients c ON c.id = v.client_id
            WHERE v.user_id = {PH}
            ORDER BY j.date DESC, j.created_at DESC
            LIMIT {PH}
            """,
            (user_id, limit),
        )
        return _rows(cur)


def list_jobs_by_vehicle(vehicle_id):
    """Caller must have already verified vehicle ownership via get_vehicle()."""
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            f"""
            SELECT j.*, {_PARTS_TOTAL_SUBQUERY}
            FROM jobs j
            WHERE j.vehicle_id = {PH}
            ORDER BY j.date DESC, j.created_at DESC
            """,
            (vehicle_id,),
        )
        return _rows(cur)


def get_job(user_id, job_id):
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            f"""
            SELECT j.*, v.nickname, v.year, v.make, v.model, v.client_id, c.name AS client_name, {_PARTS_TOTAL_SUBQUERY}
            FROM jobs j
            JOIN vehicles v ON v.id = j.vehicle_id
            LEFT JOIN clients c ON c.id = v.client_id
            WHERE j.id = {PH} AND v.user_id = {PH}
            """,
            (job_id, user_id),
        )
        job = _row(cur)
        if not job:
            return None
        cur.execute(f"SELECT * FROM job_parts WHERE job_id = {PH}", (job_id,))
        job["parts"] = _rows(cur)
        cur.execute(f"SELECT * FROM job_photos WHERE job_id = {PH} ORDER BY taken_at", (job_id,))
        job["photos"] = _rows(cur)
        return job


def create_job(vehicle_id, date, service_tags, odometer, labor_hours, labor_by, notes, parts):
    """Caller must have already verified vehicle ownership via get_vehicle()."""
    import json

    jid = new_id()
    ts = now_iso()
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            f"""INSERT INTO jobs (id, vehicle_id, date, service_tags, odometer, labor_hours, labor_by, notes, created_at, updated_at)
                VALUES ({PH},{PH},{PH},{PH},{PH},{PH},{PH},{PH},{PH},{PH})""",
            (jid, vehicle_id, date, json.dumps(service_tags), odometer, labor_hours, labor_by, notes, ts, ts),
        )
        _insert_parts(cur, jid, parts)
    return jid


def update_job(job_id, vehicle_id, date, service_tags, odometer, labor_hours, labor_by, notes, parts):
    """Caller must have already verified ownership of both the job and the target vehicle_id."""
    import json

    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            f"""UPDATE jobs SET vehicle_id={PH}, date={PH}, service_tags={PH}, odometer={PH},
                labor_hours={PH}, labor_by={PH}, notes={PH}, updated_at={PH} WHERE id={PH}""",
            (vehicle_id, date, json.dumps(service_tags), odometer, labor_hours, labor_by, notes, now_iso(), job_id),
        )
        cur.execute(f"DELETE FROM job_parts WHERE job_id = {PH}", (job_id,))
        _insert_parts(cur, job_id, parts)


def _insert_parts(cur, job_id, parts):
    for p in parts:
        if not p.get("name", "").strip():
            continue
        cur.execute(
            f"INSERT INTO job_parts (id, job_id, name, part_number, cost, quantity) VALUES ({PH},{PH},{PH},{PH},{PH},{PH})",
            (new_id(), job_id, p["name"].strip(), p.get("part_number") or None, p.get("cost"), p.get("quantity")),
        )


def delete_job(job_id):
    """Caller must have already verified ownership via get_job()."""
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(f"SELECT url FROM job_photos WHERE job_id = {PH}", (job_id,))
        photo_urls = [r[0] for r in cur.fetchall()]
        cur.execute(f"DELETE FROM jobs WHERE id = {PH}", (job_id,))  # cascades parts/photos rows
    return photo_urls


# ---------- job photos ----------

def add_job_photo(job_id, url, caption=None):
    """Caller must have already verified job ownership via get_job()."""
    pid = new_id()
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            f"INSERT INTO job_photos (id, job_id, url, caption, taken_at) VALUES ({PH},{PH},{PH},{PH},{PH})",
            (pid, job_id, url, caption, now_iso()),
        )
    return pid


def get_job_photo(photo_id):
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(f"SELECT * FROM job_photos WHERE id = {PH}", (photo_id,))
        return _row(cur)


def delete_job_photo(photo_id):
    """Caller must have already verified ownership of the photo's job via get_job()."""
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(f"DELETE FROM job_photos WHERE id = {PH}", (photo_id,))
