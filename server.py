import os
import json
from datetime import timedelta
from functools import wraps

from flask import Flask, render_template, request, redirect, url_for, send_from_directory, session
from werkzeug.security import generate_password_hash, check_password_hash

import db
import storage

app = Flask(__name__)
app.secret_key = os.environ.get("SECRET_KEY", "dev-only-insecure-key-change-in-production")
# Stay logged in across visits instead of the session cookie expiring when
# the browser closes — combined with `session.permanent = True` on login.
app.config["PERMANENT_SESSION_LIFETIME"] = timedelta(days=365)
app.config["SESSION_COOKIE_SECURE"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
db.init_db()

SUGGESTED_SERVICE_TAGS = [
    "oil change", "brake job", "diagnostic", "tune",
    "inspection", "tire rotation", "suspension", "engine repair",
]


def vehicle_label(v):
    if v.get("nickname"):
        return v["nickname"]
    parts = [str(v["year"]) if v.get("year") else None, v.get("make"), v.get("model")]
    parts = [p for p in parts if p]
    return " ".join(parts) if parts else "Unnamed vehicle"


app.jinja_env.globals["vehicle_label"] = vehicle_label


@app.context_processor
def inject_current_user():
    uid = session.get("user_id")
    if not uid:
        return {}
    user = db.get_user_by_id(uid)
    return {"current_user_username": user["username"] if user else None}


def login_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        if not session.get("user_id"):
            return redirect(url_for("login"))
        return fn(*args, **kwargs)
    return wrapper


def current_user_id():
    return session["user_id"]


def to_int(val):
    val = (val or "").strip()
    return int(val) if val else None


def to_float(val):
    val = (val or "").strip()
    return float(val) if val else None


def parse_parts(form):
    names = form.getlist("part_name[]")
    numbers = form.getlist("part_number[]")
    costs = form.getlist("part_cost[]")
    qtys = form.getlist("part_qty[]")
    parts = []
    for i in range(len(names)):
        parts.append({
            "name": names[i],
            "part_number": numbers[i] if i < len(numbers) else None,
            "cost": to_float(costs[i]) if i < len(costs) else None,
            "quantity": to_int(qtys[i]) if i < len(qtys) else None,
        })
    return parts


# ---------- auth ----------

@app.route("/signup", methods=["GET", "POST"])
def signup():
    if request.method == "POST":
        username = request.form.get("username", "").strip().lower()
        password = request.form.get("password", "")
        if not username or not password:
            return render_template("signup.html", error="Username and password are required.")
        if db.get_user_by_username(username):
            return render_template("signup.html", error="That username is already taken.")
        user_id = db.create_user(username, generate_password_hash(password))
        session.permanent = True
        session["user_id"] = user_id
        return redirect(url_for("vehicles_list"))
    return render_template("signup.html", error=None)


@app.route("/login", methods=["GET", "POST"])
def login():
    if request.method == "POST":
        username = request.form.get("username", "").strip().lower()
        password = request.form.get("password", "")
        user = db.get_user_by_username(username)
        if not user or not check_password_hash(user["password_hash"], password):
            return render_template("login.html", error="Incorrect username or password.")
        session.permanent = True
        session["user_id"] = user["id"]
        return redirect(url_for("vehicles_list"))
    return render_template("login.html", error=None)


@app.route("/logout", methods=["POST"])
def logout():
    session.clear()
    return redirect(url_for("login"))


# ---------- static uploads (local dev only) ----------

@app.route("/static/uploads/<path:filename>")
def uploaded_file(filename):
    return send_from_directory(storage.LOCAL_UPLOAD_DIR, filename)


# ---------- home ----------

@app.route("/")
def home():
    return redirect(url_for("vehicles_list"))


# ---------- jobs (no standalone list page — always reached from a vehicle) ----------

@app.route("/jobs/new", methods=["GET", "POST"])
@login_required
def job_new():
    uid = current_user_id()
    if request.method == "POST":
        vehicle = db.get_vehicle(uid, request.form["vehicle_id"])
        if not vehicle:
            return redirect(url_for("vehicles_list"))
        tags = request.form.getlist("service_tags")
        job_id = db.create_job(
            vehicle_id=vehicle["id"],
            date=request.form["date"],
            service_tags=tags,
            odometer=to_int(request.form.get("odometer")),
            labor_hours=to_float(request.form.get("labor_hours")),
            labor_by=request.form.get("labor_by") or None,
            notes=request.form.get("notes") or None,
            parts=parse_parts(request.form),
        )
        return redirect(url_for("job_detail", job_id=job_id))

    vehicles = db.list_vehicles(uid)
    preselect = request.args.get("vehicle_id")
    hidden = db.get_hidden_tags(uid)
    suggested_tags = [t for t in SUGGESTED_SERVICE_TAGS if t not in hidden]
    return render_template(
        "job_form.html", job=None, vehicles=vehicles, suggested_tags=suggested_tags,
        preselect_vehicle=preselect, active="vehicles",
    )


@app.route("/jobs/<job_id>", methods=["GET", "POST"])
@login_required
def job_detail(job_id):
    uid = current_user_id()
    existing = db.get_job(uid, job_id)
    if not existing:
        return redirect(url_for("vehicles_list"))

    if request.method == "POST":
        vehicle = db.get_vehicle(uid, request.form["vehicle_id"])
        if not vehicle:
            return redirect(url_for("job_detail", job_id=job_id))
        tags = request.form.getlist("service_tags")
        db.update_job(
            job_id,
            vehicle_id=vehicle["id"],
            date=request.form["date"],
            service_tags=tags,
            odometer=to_int(request.form.get("odometer")),
            labor_hours=to_float(request.form.get("labor_hours")),
            labor_by=request.form.get("labor_by") or None,
            notes=request.form.get("notes") or None,
            parts=parse_parts(request.form),
        )
        return redirect(url_for("job_detail", job_id=job_id))

    existing["tags"] = json.loads(existing["service_tags"])
    vehicles = db.list_vehicles(uid)
    hidden = db.get_hidden_tags(uid)
    suggested_tags = [t for t in SUGGESTED_SERVICE_TAGS if t not in hidden]
    return render_template(
        "job_form.html", job=existing, vehicles=vehicles, suggested_tags=suggested_tags,
        preselect_vehicle=None, active="vehicles",
    )


@app.route("/tags/hide", methods=["POST"])
@login_required
def hide_tag():
    tag = request.form.get("tag", "").strip()
    if tag:
        db.hide_service_tag(current_user_id(), tag)
    next_url = request.form.get("next", "")
    if not next_url.startswith("/"):
        next_url = url_for("vehicles_list")
    return redirect(next_url)


@app.route("/jobs/<job_id>/delete", methods=["POST"])
@login_required
def job_delete(job_id):
    uid = current_user_id()
    existing = db.get_job(uid, job_id)
    if not existing:
        return redirect(url_for("vehicles_list"))
    vehicle_id = existing["vehicle_id"]
    photo_urls = db.delete_job(job_id)
    for url in photo_urls:
        storage.delete_photo(url)
    return redirect(url_for("vehicle_detail", vehicle_id=vehicle_id))


@app.route("/jobs/<job_id>/photos", methods=["POST"])
@login_required
def job_add_photo(job_id):
    uid = current_user_id()
    if not db.get_job(uid, job_id):
        return redirect(url_for("vehicles_list"))
    files = request.files.getlist("photo")
    for f in files:
        if f and f.filename:
            url = storage.upload_photo(f)
            db.add_job_photo(job_id, url)
    return redirect(url_for("job_detail", job_id=job_id))


@app.route("/photos/<photo_id>/delete", methods=["POST"])
@login_required
def photo_delete(photo_id):
    uid = current_user_id()
    job_id = request.form["job_id"]
    if not db.get_job(uid, job_id):
        return redirect(url_for("vehicles_list"))
    photo = db.get_job_photo(photo_id)
    if photo and photo["job_id"] == job_id:
        storage.delete_photo(photo["url"])
        db.delete_job_photo(photo_id)
    return redirect(url_for("job_detail", job_id=job_id))


# ---------- clients ----------

@app.route("/clients")
@login_required
def clients_list():
    return render_template("clients_list.html", clients=db.list_clients(current_user_id()), active="clients")


@app.route("/clients/new", methods=["GET", "POST"])
@login_required
def client_new():
    uid = current_user_id()
    if request.method == "POST":
        client_id = db.create_client(
            uid,
            name=request.form.get("name") or None,
            phone=request.form.get("phone") or None,
            email=request.form.get("email") or None,
            notes=request.form.get("notes") or None,
        )
        return redirect(url_for("client_detail", client_id=client_id))
    return render_template("client_form.html", client=None, active="clients")


@app.route("/clients/<client_id>", methods=["GET", "POST"])
@login_required
def client_detail(client_id):
    uid = current_user_id()
    if request.method == "POST":
        db.update_client(
            uid, client_id,
            name=request.form.get("name") or None,
            phone=request.form.get("phone") or None,
            email=request.form.get("email") or None,
            notes=request.form.get("notes") or None,
        )
        return redirect(url_for("client_detail", client_id=client_id))

    client = db.get_client(uid, client_id)
    if not client:
        return redirect(url_for("clients_list"))
    vehicles = db.list_vehicles_by_client(uid, client_id)
    return render_template("client_detail.html", client=client, vehicles=vehicles, active="clients")


@app.route("/clients/<client_id>/delete", methods=["POST"])
@login_required
def client_delete(client_id):
    db.delete_client(current_user_id(), client_id)
    return redirect(url_for("clients_list"))


# ---------- vehicles ----------

@app.route("/vehicles")
@login_required
def vehicles_list():
    return render_template("vehicles_list.html", vehicles=db.list_vehicles(current_user_id()), active="vehicles")


@app.route("/vehicles/new", methods=["GET", "POST"])
@login_required
def vehicle_new():
    uid = current_user_id()
    if request.method == "POST":
        vehicle_id = db.create_vehicle(
            uid,
            client_id=request.form.get("client_id") or None,
            year=to_int(request.form.get("year")),
            make=request.form.get("make") or None,
            model=request.form.get("model") or None,
            trim=request.form.get("trim") or None,
            vin=request.form.get("vin") or None,
            nickname=request.form.get("nickname") or None,
            mileage=to_int(request.form.get("mileage")),
        )
        return redirect(url_for("vehicle_detail", vehicle_id=vehicle_id))
    clients = db.list_clients(uid)
    preselect = request.args.get("client_id")
    return render_template("vehicle_form.html", vehicle=None, clients=clients, preselect_client=preselect, active="vehicles")


@app.route("/vehicles/<vehicle_id>", methods=["GET", "POST"])
@login_required
def vehicle_detail(vehicle_id):
    uid = current_user_id()
    if request.method == "POST":
        db.update_vehicle(
            uid, vehicle_id,
            client_id=request.form.get("client_id") or None,
            year=to_int(request.form.get("year")),
            make=request.form.get("make") or None,
            model=request.form.get("model") or None,
            trim=request.form.get("trim") or None,
            vin=request.form.get("vin") or None,
            nickname=request.form.get("nickname") or None,
            mileage=to_int(request.form.get("mileage")),
        )
        return redirect(url_for("vehicle_detail", vehicle_id=vehicle_id))

    vehicle = db.get_vehicle(uid, vehicle_id)
    if not vehicle:
        return redirect(url_for("vehicles_list"))
    clients = db.list_clients(uid)
    totals = db.get_vehicle_totals(vehicle_id)
    jobs = db.list_jobs_by_vehicle(vehicle_id)
    for j in jobs:
        j["tags"] = json.loads(j["service_tags"])
    return render_template(
        "vehicle_detail.html", vehicle=vehicle, clients=clients, totals=totals, jobs=jobs, active="vehicles",
    )


@app.route("/vehicles/<vehicle_id>/delete", methods=["POST"])
@login_required
def vehicle_delete(vehicle_id):
    db.delete_vehicle(current_user_id(), vehicle_id)
    return redirect(url_for("vehicles_list"))


if __name__ == "__main__":
    app.run(debug=True, port=5050)
