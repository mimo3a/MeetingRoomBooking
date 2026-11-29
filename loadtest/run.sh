#!/usr/bin/env bash
# Lasttest INT-48: eine k6-Stufe nach der anderen gegen den laufenden Compose-Stack (docs/lasttest.md).
#
#   DEMO_TEST_DATA=true docker compose up -d --build      # einmal, frisches Volume
#   loadtest/run.sh 10 50 100 200                          # Stufen = gleichzeitige virtuelle Nutzer
#
# k6 läuft als Container im Compose-Netz (kein Port-Forwarding von Docker Desktop dazwischen) und spricht
# das Backend direkt an (http://backend:8080), ohne nginx des Frontends. Weitere Einstellungen über die
# Umgebung: RAMP, HOLD, POLL_SECONDS, BOOK_SHARE, DETAIL_SHARE (siehe scenario.js), OUT (Ergebnisordner).
# Nie gegen die öffentliche Testinstanz laufen lassen.
set -euo pipefail

cd "$(dirname "$0")"
PROJECT=meetingroombooking
NETWORK="${PROJECT}_default"
K6_IMAGE=grafana/k6:0.54.0
OUT="${OUT:-$PWD/results/$(date +%Y%m%d-%H%M%S)}"
mkdir -p "$OUT"

if [ "$#" -eq 0 ]; then set -- 10 50 100 200; fi

for vus in "$@"; do
  echo "== $vus virtuelle Nutzer =="
  # Neben k6: alle 5 s CPU/Speicher von Backend, Datenbank und k6 und offene DB-Verbindungen des Backends
  (
    while :; do
      docker stats --no-stream --format '{{.Name}};{{.CPUPerc}};{{.MemUsage}}' |
        grep -E "^${PROJECT}-(backend-1|postgres-1|k6);" | sed "s/^/$(date +%s);/" >>"$OUT/stats-$vus.csv" || true
      docker exec "${PROJECT}-postgres-1" sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tA -F ";" -c \
        "select extract(epoch from now())::bigint, count(*) filter (where state = '"'"'active'"'"'), count(*)
         from pg_stat_activity where application_name like '"'"'PostgreSQL JDBC%'"'"'"' \
        >>"$OUT/db-$vus.csv" 2>/dev/null || true
      sleep 5
    done
  ) &
  sampler=$!

  docker run --rm --name "${PROJECT}-k6" --network "$NETWORK" \
    -v "$PWD:/scripts:ro" -v "$OUT:/out" \
    -e VUS="$vus" -e RAMP="${RAMP:-30s}" -e HOLD="${HOLD:-2m}" \
    -e POLL_SECONDS="${POLL_SECONDS:-15}" -e BOOK_SHARE="${BOOK_SHARE:-0.1}" -e DETAIL_SHARE="${DETAIL_SHARE:-0.3}" \
    "$K6_IMAGE" run --quiet --no-color \
    --summary-trend-stats 'avg,min,med,p(90),p(95),p(99),max' \
    --summary-export "/out/summary-$vus.json" \
    /scripts/scenario.js | tee "$OUT/k6-$vus.txt" || true

  kill "$sampler" 2>/dev/null || true
  wait "$sampler" 2>/dev/null || true
  sleep 10 # Backend zur Ruhe kommen lassen
done

python3 "$PWD/summarize.py" "$OUT"
