"""Photo storage for Garage Log.

Uses Supabase Storage (REST API) when SUPABASE_URL + SUPABASE_SERVICE_KEY
are set — required in production, since Render's free-tier filesystem is
wiped on every redeploy/restart. Falls back to saving files under
static/uploads/ for local development only.
"""
import os
import uuid

import requests

SUPABASE_URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
SUPABASE_SERVICE_KEY = os.environ.get("SUPABASE_SERVICE_KEY")
BUCKET = os.environ.get("SUPABASE_BUCKET", "job-photos")

USE_SUPABASE = bool(SUPABASE_URL and SUPABASE_SERVICE_KEY)

LOCAL_UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "static", "uploads")
os.makedirs(LOCAL_UPLOAD_DIR, exist_ok=True)


def upload_photo(file_storage):
    """Takes a werkzeug FileStorage, returns a publicly-fetchable URL."""
    ext = os.path.splitext(file_storage.filename or "")[1] or ".jpg"
    filename = f"{uuid.uuid4()}{ext}"

    if USE_SUPABASE:
        content = file_storage.read()
        resp = requests.post(
            f"{SUPABASE_URL}/storage/v1/object/{BUCKET}/{filename}",
            headers={
                "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}",
                "Content-Type": file_storage.mimetype or "application/octet-stream",
            },
            data=content,
            timeout=30,
        )
        resp.raise_for_status()
        return f"{SUPABASE_URL}/storage/v1/object/public/{BUCKET}/{filename}"
    else:
        path = os.path.join(LOCAL_UPLOAD_DIR, filename)
        file_storage.save(path)
        return f"/static/uploads/{filename}"


def delete_photo(url):
    if USE_SUPABASE and SUPABASE_URL in url:
        filename = url.rsplit("/", 1)[-1]
        try:
            requests.delete(
                f"{SUPABASE_URL}/storage/v1/object/{BUCKET}/{filename}",
                headers={"Authorization": f"Bearer {SUPABASE_SERVICE_KEY}"},
                timeout=30,
            )
        except requests.RequestException:
            pass
    elif url.startswith("/static/uploads/"):
        path = os.path.join(os.path.dirname(__file__), url.lstrip("/"))
        if os.path.exists(path):
            os.remove(path)
