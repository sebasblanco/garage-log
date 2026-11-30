from flask import Flask, render_template, request, redirect, url_for, send_from_directory

import db
import storage

app = Flask(__name__)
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


# ---------- static uploads (local dev only) ----------

@app.route("/static/uploads/<path:filename>")
def uploaded_file(filename):
    return send_from_directory(storage.LOCAL_UPLOAD_DIR, filename)


# ---------- home / jobs ----------

@app.route("/")
def home():
    return redirect(url_for("jobs_list"))


@app.route("/jobs")
def jobs_list():
    jobs = db.list_recent_jobs()
    for j in jobs:
        import json
        j["tags"] = json.loads(j["service_tags"])
    return render_template("jobs_list.html", jobs=jobs, active="jobs")


@app.route("/jobs/new", methods=["GET", "POST"])
def job_new():
    if request.method == "POST":
        tags = request.form.getlist("service_tags")
        job_id = db.create_job(
            vehicle_id=request.form["vehicle_id"],
            date=request.form["date"],
            service_tags=tags,
            odometer=to_int(request.form.get("odometer")),
            labor_hours=to_float(request.form.get("labor_hours")),
            notes=request.form.get("notes") or None,
            parts=parse_parts(request.form),
        )
        return redirect(url_for("job_detail", job_id=job_id))

    vehicles = db.list_vehicles()
    preselect = request.args.get("vehicle_id")
    return render_template(
        "job_form.html", job=None, vehicles=vehicles, suggested_tags=SUGGESTED_SERVICE_TAGS,
        preselect_vehicle=preselect, active="jobs",
    )


@app.route("/jobs/<job_id>", methods=["GET", "POST"])
def job_detail(job_id):
    import json

    if request.method == "POST":
        tags = request.form.getlist("service_tags")
        db.update_job(
            job_id,
            vehicle_id=request.form["vehicle_id"],
            date=request.form["date"],
            service_tags=tags,
            odometer=to_int(request.form.get("odometer")),
            labor_hours=to_float(request.form.get("labor_hours")),
            notes=request.form.get("notes") or None,
            parts=parse_parts(request.form),
        )
        return redirect(url_for("job_detail", job_id=job_id))

    job = db.get_job(job_id)
    if not job:
        return redirect(url_for("jobs_list"))
    job["tags"] = json.loads(job["service_tags"])
    vehicles = db.list_vehicles()
    return render_template(
        "job_form.html", job=job, vehicles=vehicles, suggested_tags=SUGGESTED_SERVICE_TAGS,
        preselect_vehicle=None, active="jobs",
    )


@app.route("/jobs/<job_id>/delete", methods=["POST"])
def job_delete(job_id):
    photo_urls = db.delete_job(job_id)
    for url in photo_urls:
        storage.delete_photo(url)
    return redirect(url_for("jobs_list"))


@app.route("/jobs/<job_id>/photos", methods=["POST"])
def job_add_photo(job_id):
    files = request.files.getlist("photo")
    for f in files:
        if f and f.filename:
            url = storage.upload_photo(f)
            db.add_job_photo(job_id, url)
    return redirect(url_for("job_detail", job_id=job_id))


@app.route("/photos/<photo_id>/delete", methods=["POST"])
def photo_delete(photo_id):
    photo = db.get_job_photo(photo_id)
    job_id = request.form["job_id"]
    if photo:
        storage.delete_photo(photo["url"])
        db.delete_job_photo(photo_id)
    return redirect(url_for("job_detail", job_id=job_id))


# ---------- clients ----------

@app.route("/clients")
def clients_list():
    return render_template("clients_list.html", clients=db.list_clients(), active="clients")


@app.route("/clients/new", methods=["GET", "POST"])
def client_new():
    if request.method == "POST":
        client_id = db.create_client(
            name=request.form.get("name") or None,
            phone=request.form.get("phone") or None,
            email=request.form.get("email") or None,
            notes=request.form.get("notes") or None,
        )
        return redirect(url_for("client_detail", client_id=client_id))
    return render_template("client_form.html", client=None, active="clients")


@app.route("/clients/<client_id>", methods=["GET", "POST"])
def client_detail(client_id):
    if request.method == "POST":
        db.update_client(
            client_id,
            name=request.form.get("name") or None,
            phone=request.form.get("phone") or None,
            email=request.form.get("email") or None,
            notes=request.form.get("notes") or None,
        )
        return redirect(url_for("client_detail", client_id=client_id))

    client = db.get_client(client_id)
    if not client:
        return redirect(url_for("clients_list"))
    vehicles = db.list_vehicles_by_client(client_id)
    return render_template("client_detail.html", client=client, vehicles=vehicles, active="clients")


@app.route("/clients/<client_id>/delete", methods=["POST"])
def client_delete(client_id):
    db.delete_client(client_id)
    return redirect(url_for("clients_list"))


# ---------- vehicles ----------

@app.route("/vehicles")
def vehicles_list():
    return render_template("vehicles_list.html", vehicles=db.list_vehicles(), active="vehicles")


@app.route("/vehicles/new", methods=["GET", "POST"])
def vehicle_new():
    if request.method == "POST":
        vehicle_id = db.create_vehicle(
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
    clients = db.list_clients()
    preselect = request.args.get("client_id")
    return render_template("vehicle_form.html", vehicle=None, clients=clients, preselect_client=preselect, active="vehicles")


@app.route("/vehicles/<vehicle_id>", methods=["GET", "POST"])
def vehicle_detail(vehicle_id):
    if request.method == "POST":
        db.update_vehicle(
            vehicle_id,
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

    vehicle = db.get_vehicle(vehicle_id)
    if not vehicle:
        return redirect(url_for("vehicles_list"))
    clients = db.list_clients()
    totals = db.get_vehicle_totals(vehicle_id)
    jobs = db.list_jobs_by_vehicle(vehicle_id)
    import json
    for j in jobs:
        j["tags"] = json.loads(j["service_tags"])
    return render_template(
        "vehicle_detail.html", vehicle=vehicle, clients=clients, totals=totals, jobs=jobs, active="vehicles",
    )


@app.route("/vehicles/<vehicle_id>/delete", methods=["POST"])
def vehicle_delete(vehicle_id):
    db.delete_vehicle(vehicle_id)
    return redirect(url_for("vehicles_list"))


if __name__ == "__main__":
    app.run(debug=True, port=5050)
