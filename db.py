"""Storage layer for Garage Log.

Uses Postgres (via DATABASE_URL) when set, otherwise falls back to a local
SQLite file for development. Render's free web-service filesystem is wiped
on every redeploy/restart, so production MUST set DATABASE_URL to an
external Postgres instance (e.g. Supabase/Neon free tier) or data will be
lost. Photos are stored in Supabase Storage (see storage.py), not on disk,
for the same reason.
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
        else:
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


def _rows(cur):
    cols = [c.name if USE_POSTGRES else c[0] for c in cur.description]
    return [dict(zip(cols, r)) for r in cur.fetchall()]


def _row(cur):
    rows = _rows(cur)
    return rows[0] if rows else None


# ---------- clients ----------

def list_clients():
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute("SELECT * FROM clients ORDER BY name")
        return _rows(cur)


def get_client(client_id):
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(f"SELECT * FROM clients WHERE id = {PH}", (client_id,))
        return _row(cur)


def create_client(name, phone, email, notes):
    cid = new_id()
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            f"INSERT INTO clients (id, name, phone, email, notes, created_at) VALUES ({PH},{PH},{PH},{PH},{PH},{PH})",
            (cid, name, phone, email, notes, now_iso()),
        )
    return cid


def update_client(client_id, name, phone, email, notes):
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            f"UPDATE clients SET name={PH}, phone={PH}, email={PH}, notes={PH} WHERE id={PH}",
            (name, phone, email, notes, client_id),
        )


def delete_client(client_id):
    with get_conn() as conn:
        cur = conn.cursor()
        # vehicles keep existing (client_id set to NULL) rather than deleting their job history
        cur.execute(f"UPDATE vehicles SET client_id = NULL WHERE client_id = {PH}", (client_id,))
        cur.execute(f"DELETE FROM clients WHERE id = {PH}", (client_id,))


# ---------- vehicles ----------

def list_vehicles():
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            """
            SELECT v.*, c.name AS client_name
            FROM vehicles v LEFT JOIN clients c ON c.id = v.client_id
            ORDER BY v.created_at DESC
            """
        )
        return _rows(cur)


def list_vehicles_by_client(client_id):
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(f"SELECT * FROM vehicles WHERE client_id = {PH} ORDER BY created_at DESC", (client_id,))
        return _rows(cur)


def get_vehicle(vehicle_id):
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            f"""
            SELECT v.*, c.name AS client_name
            FROM vehicles v LEFT JOIN clients c ON c.id = v.client_id
            WHERE v.id = {PH}
            """,
            (vehicle_id,),
        )
        return _row(cur)


def create_vehicle(client_id, year, make, model, trim, vin, nickname, mileage):
    vid = new_id()
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            f"""INSERT INTO vehicles (id, client_id, year, make, model, trim, vin, nickname, mileage, created_at)
                VALUES ({PH},{PH},{PH},{PH},{PH},{PH},{PH},{PH},{PH},{PH})""",
            (vid, client_id, year, make, model, trim, vin, nickname, mileage, now_iso()),
        )
    return vid


def update_vehicle(vehicle_id, client_id, year, make, model, trim, vin, nickname, mileage):
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            f"""UPDATE vehicles SET client_id={PH}, year={PH}, make={PH}, model={PH}, trim={PH},
                vin={PH}, nickname={PH}, mileage={PH} WHERE id={PH}""",
            (client_id, year, make, model, trim, vin, nickname, mileage, vehicle_id),
        )


def delete_vehicle(vehicle_id):
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(f"DELETE FROM vehicles WHERE id = {PH}", (vehicle_id,))  # cascades jobs/parts/photos


def get_vehicle_totals(vehicle_id):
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


# ---------- jobs ----------

def list_recent_jobs(limit=100):
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            f"""
            SELECT j.*, v.nickname, v.year, v.make, v.model, c.name AS client_name
            FROM jobs j
            JOIN vehicles v ON v.id = j.vehicle_id
            LEFT JOIN clients c ON c.id = v.client_id
            ORDER BY j.date DESC, j.created_at DESC
            LIMIT {PH}
            """,
            (limit,),
        )
        return _rows(cur)


def list_jobs_by_vehicle(vehicle_id):
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(f"SELECT * FROM jobs WHERE vehicle_id = {PH} ORDER BY date DESC, created_at DESC", (vehicle_id,))
        return _rows(cur)


def get_job(job_id):
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            f"""
            SELECT j.*, v.nickname, v.year, v.make, v.model, v.client_id, c.name AS client_name
            FROM jobs j
            JOIN vehicles v ON v.id = j.vehicle_id
            LEFT JOIN clients c ON c.id = v.client_id
            WHERE j.id = {PH}
            """,
            (job_id,),
        )
        job = _row(cur)
        if not job:
            return None
        cur.execute(f"SELECT * FROM job_parts WHERE job_id = {PH}", (job_id,))
        job["parts"] = _rows(cur)
        cur.execute(f"SELECT * FROM job_photos WHERE job_id = {PH} ORDER BY taken_at", (job_id,))
        job["photos"] = _rows(cur)
        return job


def create_job(vehicle_id, date, service_tags, odometer, labor_hours, notes, parts):
    import json

    jid = new_id()
    ts = now_iso()
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            f"""INSERT INTO jobs (id, vehicle_id, date, service_tags, odometer, labor_hours, notes, created_at, updated_at)
                VALUES ({PH},{PH},{PH},{PH},{PH},{PH},{PH},{PH},{PH})""",
            (jid, vehicle_id, date, json.dumps(service_tags), odometer, labor_hours, notes, ts, ts),
        )
        _insert_parts(cur, jid, parts)
    return jid


def update_job(job_id, vehicle_id, date, service_tags, odometer, labor_hours, notes, parts):
    import json

    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(
            f"""UPDATE jobs SET vehicle_id={PH}, date={PH}, service_tags={PH}, odometer={PH},
                labor_hours={PH}, notes={PH}, updated_at={PH} WHERE id={PH}""",
            (vehicle_id, date, json.dumps(service_tags), odometer, labor_hours, notes, now_iso(), job_id),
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
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(f"SELECT url FROM job_photos WHERE job_id = {PH}", (job_id,))
        photo_urls = [r[0] for r in cur.fetchall()]
        cur.execute(f"DELETE FROM jobs WHERE id = {PH}", (job_id,))  # cascades parts/photos rows
    return photo_urls


# ---------- job photos ----------

def add_job_photo(job_id, url, caption=None):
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
    with get_conn() as conn:
        cur = conn.cursor()
        cur.execute(f"DELETE FROM job_photos WHERE id = {PH}", (photo_id,))
