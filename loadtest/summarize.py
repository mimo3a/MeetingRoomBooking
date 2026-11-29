#!/usr/bin/env python3
"""Fasst die Ergebnisse von loadtest/run.sh als Markdown-Tabellen zusammen (für docs/lasttest.md).

Aufruf: python3 loadtest/summarize.py loadtest/results/<lauf>
Gezählt wird nur die Haltezeit (Tag phase:hold), nicht der Hochlauf mit den Anmeldungen.
"""
import csv
import json
import os
import re
import sys

ENDPOINTS = [
    ("rooms", "GET /rooms"),
    ("building_timeline", "GET /buildings/{id}/timeline"),
    ("my_bookings", "GET /bookings/me"),
    ("notifications", "GET /notifications"),
    ("room", "GET /rooms/{id}"),
    ("room_timeline", "GET /rooms/{id}/timeline (7 Tage)"),
    ("room_devices", "GET /rooms/{id}/devices"),
    ("booking_create", "POST /bookings"),
    ("booking_cancel", "DELETE /bookings/{id}"),
    ("stats", "GET /admin/stats"),
]


def ms(value):
    return f"{value:,.0f}".replace(",", ".") if value >= 10 else f"{value:.1f}".replace(".", ",")


def pct(value):
    return f"{value * 100:.2f} %".replace(".", ",")


def seconds(text):
    match = re.fullmatch(r"(\d+)(ms|s|m)", text)
    return int(match[1]) * {"ms": 0.001, "s": 1, "m": 60}[match[2]]


def peak_cpu(path):
    peaks = {}
    if not os.path.exists(path):
        return peaks
    with open(path) as handle:
        for row in csv.reader(handle, delimiter=";"):
            if len(row) < 3:
                continue
            name = "k6" if row[1].endswith("-k6") else "backend" if "backend" in row[1] else "postgres"
            peaks[name] = max(peaks.get(name, 0.0), float(row[2].rstrip("%")))
    return peaks


def peak_db(path):
    peak_active = peak_total = 0
    if os.path.exists(path):
        with open(path) as handle:
            for row in csv.reader(handle, delimiter=";"):
                if len(row) == 3:
                    peak_active = max(peak_active, int(row[1]))
                    peak_total = max(peak_total, int(row[2]))
    return peak_active, peak_total


def main(folder):
    hold = seconds(os.environ.get("HOLD", "2m"))
    runs = []
    for name in os.listdir(folder):
        match = re.fullmatch(r"summary-(\d+)\.json", name)
        if match:
            with open(os.path.join(folder, name)) as handle:
                runs.append((int(match[1]), json.load(handle)["metrics"]))
    runs.sort()

    print("| VUs | Anfragen/s | p50 | p95 | p99 | max | Fehler | Buchungen ok / 409 | CPU Backend / DB / k6 (Spitze) | DB-Verb. aktiv (Spitze) |")
    print("|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|")
    for vus, m in runs:
        d = m["http_req_duration{phase:hold}"]
        failed = m["http_req_failed{phase:hold}"]["value"]
        reqs = m["http_reqs{phase:hold}"]["count"]
        created = m.get("bookings_created", {}).get("count", 0)
        conflict = m.get("bookings_conflict", {}).get("count", 0)
        cpu = peak_cpu(os.path.join(folder, f"stats-{vus}.csv"))
        active, total = peak_db(os.path.join(folder, f"db-{vus}.csv"))
        print(
            f"| {vus} | {reqs / hold:.1f}".replace(".", ",") + f" | {ms(d['med'])} | {ms(d['p(95)'])} | {ms(d['p(99)'])} | {ms(d['max'])} "
            f"| {pct(failed)} | {created} / {conflict} "
            f"| {cpu.get('backend', 0):.0f} / {cpu.get('postgres', 0):.0f} / {(f"{cpu['k6']:.0f}" if 'k6' in cpu else '–')} % | {active} von {total} |"
        )

    print()
    print("p95 je Endpunkt in ms (Haltezeit)")
    print()
    print("| Endpunkt | " + " | ".join(f"{vus} VUs" for vus, _ in runs) + " |")
    print("|---|" + "---:|" * len(runs))
    for key, label in ENDPOINTS:
        cells = []
        for _, m in runs:
            metric = m.get(f"http_req_duration{{name:{key},phase:hold}}") or m.get(
                f"http_req_duration{{phase:hold,name:{key}}}")
            cells.append(ms(metric["p(95)"]) if metric and metric.get("max", 0) > 0 else "–")
        print(f"| {label} | " + " | ".join(cells) + " |")
    login = [m.get("http_req_duration{name:login}") for _, m in runs]
    print("| POST /auth/login (Hochlauf) | " + " | ".join(ms(x["p(95)"]) if x else "–" for x in login) + " |")


if __name__ == "__main__":
    main(sys.argv[1])
