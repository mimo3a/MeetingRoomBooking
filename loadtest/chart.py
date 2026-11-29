#!/usr/bin/env python3
"""Zeichnet das Diagramm für docs/lasttest.md und die Folie „Skalierbarkeit“ (SVG, 16:9, ohne Abhängigkeiten).

Aufruf: python3 loadtest/chart.py <ausgabe.svg> <ordner>[:<polling in s>] …
Je Stufe (summary-<VUs>.json) p50, p95 und p99 der Antwortzeit in der Haltezeit über den Nutzern, x-Achse
logarithmisch. Läufe mit kürzerem Polling (z. B. results/stress-poll3:3) zählen als gleich viel Last von Nutzern mit
15 s Polling (VUs × 15 / Polling) und stehen rechts der gestrichelten Linie. Schrift mindestens 24 px (18 pt), wie bei den anderen Diagrammen (CLAUDE.md, INT-91).
"""
import json
import math
import os
import re
import sys

W, H = 1920, 1080
LEFT, RIGHT, TOP, BOTTOM = 190, 120, 200, 190
FONT = "'Noto Sans', 'Helvetica Neue', Arial, sans-serif"
SERIES = [("med", "p50", "#7a8794", 4), ("p(95)", "p95", "#0b5cad", 7), ("p(99)", "p99", "#c2410c", 4)]


def load(folders):
    runs, scaled = {}, set()
    for arg in folders:
        folder, _, poll = arg.partition(":")
        factor = 15 / float(poll) if poll else 1
        for name in os.listdir(folder):
            match = re.fullmatch(r"summary-(\d+)\.json", name)
            if match:
                with open(os.path.join(folder, name)) as handle:
                    metrics = json.load(handle)["metrics"]
                users = round(int(match[1]) * factor)
                runs[users] = (metrics["http_req_duration{phase:hold}"],
                               metrics["http_req_failed{phase:hold}"]["value"])
                if factor != 1:
                    scaled.add(users)
    return dict(sorted(runs.items())), scaled


def nice_max(value):
    for step in (50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000):
        if value <= step * 5:
            return step * math.ceil(value / step), step
    return value, value / 5


def main(out, folders):
    runs, scaled = load(folders)
    vus = list(runs)
    xmin, xmax = math.log10(min(vus)), math.log10(max(vus))
    ymax, ystep = nice_max(max(d["p(99)"] for d, _ in runs.values()) * 1.1)
    pw, ph = W - LEFT - RIGHT, H - TOP - BOTTOM

    def x(v):
        return LEFT + (math.log10(v) - xmin) / (xmax - xmin) * pw

    def y(ms):
        return TOP + ph - ms / ymax * ph

    parts = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" '
        f'font-family="{FONT}" role="img" aria-labelledby="t">',
        f'<title id="t">Antwortzeit der API bei steigender Zahl gleichzeitiger Nutzer</title>',
        f'<rect width="{W}" height="{H}" fill="#ffffff"/>',
        f'<text x="{LEFT}" y="92" font-size="52" font-weight="700" fill="#14202b">'
        f'Antwortzeit bei steigender Zahl gleichzeitiger Nutzer</text>',
        f'<text x="{LEFT}" y="146" font-size="28" fill="#3d4a56">'
        f'k6 gegen den lokalen Docker-Stack (5 CPU-Kerne für alles), Raumliste, Raumseite, Buchen und Stornieren (INT-48)</text>',
    ]
    # Raster und Achsen
    tick = 0
    while tick <= ymax:
        parts.append(f'<line x1="{LEFT}" x2="{LEFT + pw}" y1="{y(tick):.1f}" y2="{y(tick):.1f}" '
                     f'stroke="#d5dbe0" stroke-width="2"/>')
        parts.append(f'<text x="{LEFT - 20}" y="{y(tick) + 9:.1f}" font-size="28" text-anchor="end" '
                     f'fill="#3d4a56">{tick:g}</text>')
        tick += ystep
    parts.append(f'<text x="60" y="{TOP + ph / 2}" font-size="30" fill="#14202b" text-anchor="middle" '
                 f'transform="rotate(-90 60 {TOP + ph / 2})">Antwortzeit in ms</text>')
    for v in vus:
        parts.append(f'<line x1="{x(v):.1f}" x2="{x(v):.1f}" y1="{TOP}" y2="{TOP + ph}" stroke="#eef1f3" '
                     f'stroke-width="2"/>')
        parts.append(f'<text x="{x(v):.1f}" y="{TOP + ph + 46}" font-size="28" text-anchor="middle" '
                     f'fill="#3d4a56">{v}</text>')
    parts.append(f'<text x="{LEFT + pw / 2}" y="{H - 60}" font-size="30" fill="#14202b" text-anchor="middle">'
                 f'gleichzeitige Nutzer mit Polling alle 15 s (logarithmisch)</text>')
    # Ab hier kürzeres Polling statt mehr VUs
    if scaled:
        first = min(scaled)
        last_plain = max(v for v in vus if v not in scaled)
        sx = (x(first) + x(last_plain)) / 2
        parts.append(f'<line x1="{sx:.1f}" x2="{sx:.1f}" y1="{TOP}" y2="{TOP + ph}" stroke="#7a8794" '
                     f'stroke-width="3" stroke-dasharray="8 8"/>')
        parts.append(f'<text x="{sx + 16:.1f}" y="{TOP + 36}" font-size="26" fill="#3d4a56">rechts: 800 VUs mit</text>')
        parts.append(f'<text x="{sx + 16:.1f}" y="{TOP + 70}" font-size="26" fill="#3d4a56">kürzerem Polling</text>')
    # Grenze 500 ms aus INT-48
    if ymax >= 500:
        parts.append(f'<line x1="{LEFT}" x2="{LEFT + pw}" y1="{y(500):.1f}" y2="{y(500):.1f}" stroke="#14202b" '
                     f'stroke-width="3" stroke-dasharray="14 10"/>')
        parts.append(f'<text x="{LEFT + 16}" y="{y(500) - 14:.1f}" font-size="28" fill="#14202b">'
                     f'Ziel: p95 unter 500 ms</text>')
    # Linien
    for key, label, color, width in SERIES:
        points = " ".join(f"{x(v):.1f},{y(runs[v][0][key]):.1f}" for v in vus)
        parts.append(f'<polyline points="{points}" fill="none" stroke="{color}" stroke-width="{width}" '
                     f'stroke-linejoin="round"/>')
        for v in vus:
            parts.append(f'<circle cx="{x(v):.1f}" cy="{y(runs[v][0][key]):.1f}" r="{width + 3}" fill="{color}"/>')
    # Werte p95 an den Punkten
    for v in vus:
        p95 = runs[v][0]["p(95)"]
        if v in scaled and p95 > 50:  # steiler Anstieg: Wert links neben den Punkt statt darüber
            parts.append(f'<text x="{x(v) - 22:.1f}" y="{y(p95) + 9:.1f}" font-size="26" font-weight="700" '
                         f'text-anchor="end" fill="#0b5cad">{p95:.0f}</text>')
        else:
            parts.append(f'<text x="{x(v):.1f}" y="{y(p95) - 26:.1f}" font-size="26" font-weight="700" '
                         f'text-anchor="middle" fill="#0b5cad">{p95:.0f}</text>')
    # Legende
    lx = LEFT + 40
    for i, (_, label, color, width) in enumerate(SERIES):
        ly = TOP + 40 + i * 46
        parts.append(f'<line x1="{lx}" x2="{lx + 60}" y1="{ly}" y2="{ly}" stroke="{color}" stroke-width="{width}"/>')
        parts.append(f'<text x="{lx + 76}" y="{ly + 9}" font-size="28" fill="#14202b">{label} der Antwortzeit</text>')
    errors = max(rate for _, rate in runs.values())
    parts.append(f'<text x="{lx}" y="{TOP + 40 + 3 * 46 + 9}" font-size="28" fill="#14202b">'
                 f'Fehlerquote höchstens {errors * 100:.2f} %</text>'.replace(".", ",", 1))
    parts.append("</svg>")
    with open(out, "w") as handle:
        handle.write("\n".join(parts) + "\n")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2:])
