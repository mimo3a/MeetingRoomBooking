# Lasttest und Datenschutz-Check (INT-48)

Stand 29.11.2026, gemessen von Maksym. Kapitel „Skalierbarkeit“ für Präsentation und technischen Bericht.

## In einfachen Worten

**Was wurde getestet?** Das Programm k6 hat viele Personen nachgespielt, die gleichzeitig die App offen haben. Sie
schauen alle 15 Sekunden auf die Raumliste (so oft fragt die App selbst nach), öffnen ab und zu einen Raum, buchen
einen Raum und stornieren die Buchung wieder. Ab und zu ruft jemand aus der Verwaltung die Statistik ab.

**Worauf lief die App?** Auf einem Testrechner, nicht auf einem Server im Rechenzentrum. Die ganze App lief dort
in Docker, genau so, wie sie auch auf einem Server laufen würde: ein App-Server (Backend) und eine Datenbank.
Zusammen mit dem Testprogramm k6 hatten sie nur **5 CPU-Kerne und 4,8 GB Arbeitsspeicher**. Das ist wenig, und
das Testprogramm hat davon selbst noch einen Teil verbraucht.

**Welche Daten waren drin?** Testdaten wie nach einem Monat Betrieb: 4 Gebäude, 15 Räume, 17 Personen, rund 1.100
Buchungen (4 Wochen Vergangenheit, 2 Wochen im Voraus) und 3 Serienbuchungen.

**Was kam heraus?**
- **200 Personen gleichzeitig, 5 Minuten lang:** 95 von 100 Antworten kamen in weniger als 6 Millisekunden. Es
  gab keinen einzigen Fehler und keine Doppelbuchung.
- **Erst ab etwa 6.500 gleichzeitig aktiven Personen** wird es spürbar langsamer, weil die Rechenleistung
  ausgeht. Die Datenbank war dabei nicht der Engpass.

**Was fehlt?** Die Zeit, die eine Antwort über das Netz braucht (WLAN, Handy, HTTPS), ist nicht enthalten. Mehr
Rechenleistung oder mehrere App-Server nebeneinander würden mehr Personen schaffen; das haben wir nicht gemessen.

## Für die Folie

> **Testumgebung: eine Backend-Instanz mit Datenbank in Docker, 5 CPU-Kerne und 4,8 GB RAM für alles (inkl.
> Lastgenerator k6); Testdaten: 4 Gebäude, 15 Räume, 17 Personen, rund 1.100 Buchungen.**
>
> **200 gleichzeitige Nutzer über 5 Minuten mit p95 = 6 ms und 0 % Fehlern, keine Doppelbuchung. Bis rund 4.000
> gleichzeitige Nutzer bleibt p95 unter 10 ms; die Grenze liegt bei etwa 3.250 Anfragen/s (≈ 6.500 Nutzer), dann
> ist die CPU voll, nicht die Datenbank.**

![Antwortzeit bei steigender Zahl gleichzeitiger Nutzer](lasttest/antwortzeit.svg)

Das Bild gibt es auch als PNG für die Folie (`lasttest/antwortzeit.png`, 1920 × 1080).

## Aufbau

| | |
|---|---|
| Testrechner | MacBook Pro M3 Pro (12 Kerne, 18 GB); Docker Desktop begrenzt auf **5 CPUs und 4,8 GB** für alle Container, das ist die gemessene Umgebung |
| Stack | `docker compose up -d --build` von `main` (Stand 89fe8dd), Profil `dev`, frisches Volume, `DEMO_TEST_DATA=true` |
| Daten | 4 Gebäude, 15 Räume, 17 Konten, 1.137 Buchungen (4 Wochen Verlauf, 2 Wochen voraus, 3 Serien), 2.278 Status-Events |
| Backend | eine Instanz, Standardwerte: Tomcat 200 Threads, Hikari-Pool 10 Verbindungen, JVM ohne eigene Speichergrenze |
| Lastgenerator | `grafana/k6:0.54.0` als Container **im Compose-Netz**, ruft `http://backend:8080` direkt auf (ohne nginx des Frontends, ohne Port-Weiterleitung von Docker Desktop) |
| Messung | je Stufe 30 s Hochlauf (Stresslast 60–90 s), dann 2 min Haltezeit (Linear-Kriterium: 200 VUs 5 min); ausgewertet wird **nur die Haltezeit** (Tag `phase:hold`), die Anmeldungen im Hochlauf stehen getrennt |
| Nebenbei | alle 5 s `docker stats` (CPU von Backend, Datenbank und ab der Stresslast auch k6) und `pg_stat_activity` (Verbindungen des Backends) |

Skript und Werkzeuge liegen in `loadtest/`:

- `scenario.js`: das k6-Szenario
- `run.sh`: startet die Stufen nacheinander und schreibt die Ergebnisse nach `loadtest/results/<lauf>/`
- `summarize.py`: macht daraus die Tabellen unten
- `chart.py`: zeichnet das Diagramm
- `checks.sql`: prüft nach dem Lauf auf Doppelbuchungen

Die Rohdaten der hier beschriebenen Läufe sind mit eingecheckt (`loadtest/results/`).

```bash
DEMO_TEST_DATA=true docker compose up -d --build
loadtest/run.sh 10 50 100 200                      # realistische Stufen
HOLD=5m loadtest/run.sh 200                        # Linear-Kriterium: 200 Nutzer, 5 Minuten
RAMP=90s loadtest/run.sh 400 800 1600              # mehr Nutzer
RAMP=60s POLL_SECONDS=1.5 loadtest/run.sh 800      # Stresslast: kürzeres Polling
```

Nie gegen die öffentliche Testinstanz laufen lassen: Der Server trägt andere Dienste.

## Szenario

Jede virtuelle Person (VU) verhält sich wie jemand, der die App offen hat:

1. **Anmelden** einmal am Anfang (`POST /auth/login`) mit einem der 17 Demo-Konten (`*@demo.mci.local`); VU *n*
   nimmt Konto *n* mod 17. Mehrere VUs teilen sich ein Konto, wie eine Person mit Handy und Laptop. Danach einmal
   `GET /buildings`.
2. **Alle 15 s (± 20 %) die Raumliste**, wie das Frontend pollt:
   - `GET /rooms?size=100`;
   - `GET /buildings/{id}/timeline?date=heute` für jedes der 4 Gebäude;
   - `GET /bookings/me` (Check-in-Banner);
   - jedes zweite Mal `GET /notifications` (Glocke, 30 s).
3. In **30 %** der Zyklen eine **Raumseite**: `GET /rooms/{id}`, `GET /rooms/{id}/timeline?days=7`,
   `GET /rooms/{id}/devices`.
4. In **10 %** der Zyklen **buchen und stornieren**. `POST /bookings` mit `X-Simulated-Location: remote`, an
   einem Werktag der nächsten 2 Wochen, Beginn 9 bis 17 Uhr Ortszeit auf der Viertelstunde, 30 oder 60 min (damit
   gelten Mindestvorlauf, Öffnungszeit und 30-Tage-Grenze). Bei 201 nach 1–3 s `DELETE /bookings/{id}`.
   **409 ist eine erwartete Antwort**, kein Fehler: Entweder ist der Raum belegt (`ROOM_TAKEN`), oder das Konto hat
   schon 2 parallele Buchungen (`LIMIT_REACHED`).
5. Admin-Konten rufen in 10 % ihrer Zyklen `GET /admin/stats` ab (letzte 30 Tage).

Eine Person mit 15 s Polling erzeugt so im Mittel **0,5 Anfragen/s**. Für die Stresslast über 1600 VUs hinaus
bleiben es 800 VUs mit kürzerem Polling (3 s, 1,5 s, 0,75 s). Das ist rechnerisch dieselbe Last wie 4.000, 8.000
bzw. 16.000 Personen mit 15 s Polling, braucht aber weniger Speicher für k6.

## Ergebnisse

Alle Zeiten in ms, Haltezeit. „Fehler“ = HTTP-Fehler außer den erwarteten 409; alle Checks (Status je Endpunkt)
waren in jedem Lauf zu 100 % erfüllt, **kein einziger 5xx**. CPU in % eines Kerns (500 % = alle 5 Kerne der
Docker-VM), jeweils die Spitze der 5-s-Proben.

### Realistische Stufen (Polling 15 s)

| VUs | Anfragen/s | p50 | p95 | p99 | max | Fehler | Buchungen ok / 409 | CPU Backend / DB / k6 | DB-Verb. aktiv (Spitze) |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 10 | 4,9 | 3,8 | 15 | 17 | 22 | 0,00 % | 6 / 3 | 15 / 3 / – % | 0 von 10 |
| 50 | 25,3 | 2,5 | 11 | 13 | 24 | 0,00 % | 21 / 7 | 31 / 4 / – % | 1 von 10 |
| 100 | 49,5 | 2,0 | 8,2 | 11 | 26 | 0,00 % | 59 / 29 | 41 / 6 / – % | 0 von 10 |
| 200 | 100,2 | 1,6 | 5,6 | 9,3 | 19 | 0,00 % | 128 / 65 | 58 / 9 / – % | 0 von 10 |
| **200, 5 min** | **99,1** | **1,6** | **5,7** | **9,6** | **23** | **0,00 %** | **284 / 138** | **53 / 11 / – %** | **1 von 10** |
| 400 | 198,7 | 1,3 | 3,6 | 6,8 | 22 | 0,00 % | 279 / 153 | 66 / 16 / – % | 1 von 10 |
| 800 | 398,6 | 1,0 | 2,6 | 4,1 | 17 | 0,00 % | 601 / 299 | 184 / 29 / – % | 2 von 10 |
| 1600 | 799,3 | 0,8 | 2,3 | 4,1 | 30 | 0,00 % | 1154 / 663 | 163 / 47 / – % | 2 von 10 |

Dass die Zeiten mit mehr Last zunächst **sinken**, ist kein Messfehler. Die Stufen liefen nacheinander auf
demselben Backend: Die JVM übersetzt heiße Pfade erst nach einigen tausend Aufrufen (JIT), und bei wenig Last
liegen Verbindungen und CPU-Kerne öfter im Leerlauf. Die erste Stufe (10 VUs) zeigt also eher die „kalte“ App.

### Stresslast (800 VUs, Polling kürzer)

| entspricht Nutzern (15 s) | Polling | Anfragen/s | p50 | p95 | p99 | max | Fehler | CPU Backend / DB / k6 | DB-Verb. aktiv (Spitze) |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 4.000 | 3 s | 1.928 | 1,0 | 3,7 | 8,4 | 112 | 0,00 % | 220 / 156 / 45 % | 3 von 10 |
| 8.000 | 1,5 s | **3.258** | 7,0 | 148 | 294 | 1.251 | 0,00 % | 285 / 194 / 85 % | 4 von 10 |
| 16.000 | 0,75 s | 2.465 | 190 | 408 | 569 | 1.186 | 0,00 % | 275 / 198 / 67 % | 5 von 10 |

### p95 je Endpunkt

| Endpunkt | 10 | 50 | 100 | 200 (5 min) | 400 | 800 | 1600 | ≈ 4.000 | ≈ 8.000 | ≈ 16.000 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| GET /rooms | 17 | 13 | 11 | 9,8 | 6,5 | 3,4 | 2,8 | 4,0 | 151 | 421 |
| GET /buildings/{id}/timeline | 7,4 | 5,9 | 4,4 | 4,1 | 2,4 | 1,5 | 1,4 | 2,6 | 147 | 399 |
| GET /bookings/me | 5,8 | 4,1 | 3,7 | 3,5 | 3,1 | 2,7 | 3,0 | 5,5 | 147 | 407 |
| GET /notifications | 3,8 | 2,2 | 1,5 | 1,5 | 1,2 | 0,9 | 1,0 | 1,9 | 139 | 393 |
| GET /rooms/{id} | 4,7 | 2,8 | 2,6 | 2,5 | 1,9 | 1,5 | 1,6 | 2,7 | 138 | 399 |
| GET /rooms/{id}/timeline (7 Tage) | 3,9 | 2,3 | 1,8 | 2,2 | 1,6 | 1,3 | 1,3 | 2,5 | 136 | 397 |
| GET /rooms/{id}/devices | 2,9 | 1,9 | 1,8 | 1,5 | 1,2 | 1,0 | 0,9 | 1,7 | 161 | 456 |
| POST /bookings | 13 | 8,9 | 7,9 | 7,5 | 6,8 | 5,1 | 4,4 | 5,8 | 151 | 446 |
| DELETE /bookings/{id} | 15 | 15 | 12 | 11 | 8,1 | 4,0 | 3,6 | 5,4 | 250 | 563 |
| GET /admin/stats | 19 | 19 | 24 | 21 | 19 | 16 | 14 | 17 | 178 | 442 |
| POST /auth/login (Hochlauf) | 98 | 98 | 96 | 72 | 84 | 100 | 76 | 87 | 187 | 352 |

Die Anmeldung braucht immer 70–100 ms, weil BCrypt das Passwort absichtlich langsam prüft. Das ist gewollt und
fällt nur einmal pro Sitzung an (Token gilt 12 h).

### Keine Doppelbuchung

Nach allen Läufen (12.592 vom Test angelegte und wieder stornierte Buchungen, 7.580 Antworten 409) liefert
`loadtest/checks.sql` dreimal 0:

1. keine zwei aktiven Buchungen (`RESERVED`, `CHECKED_IN`) desselben Raums überschneiden sich;
2. auch mit genutzten Buchungen (`COMPLETED`) keine Überschneidung;
3. kein Konto hat zu irgendeinem Zeitpunkt mehr als 2 aktive Buchungen, obwohl bis zu 95 VUs gleichzeitig mit
   demselben Konto buchten.

In der Datenbank stehen seit dem Start 12.612 neue Buchungen, alle `CANCELLED`. Das ist genau die Summe des
k6-Zählers `bookings_created` aller Läufe (12.592 plus 20 aus einem kurzen Probelauf vorab). Der Test hat also
nichts liegen lassen.

## Wo ist die Grenze, und warum?

- **Bis rund 4.000 gleichzeitige Nutzer** (≈ 1.900 Anfragen/s) bleibt p95 unter 10 ms.
- **Bei ≈ 8.000** erreicht der Durchsatz sein Maximum von **≈ 3.250 Anfragen/s**. p95 steigt auf 148 ms, liegt
  also noch unter dem Ziel von 500 ms.
- **Bei noch mehr Last** sinkt der Durchsatz wieder (2.465/s), p50 steigt auf 190 ms und p95 auf 408 ms. Das ist
  Überlast: Anfragen warten, Fehler gibt es weiterhin keine.

Die Ursache ist die **CPU**: Backend (≈ 2,8 Kerne), PostgreSQL (≈ 2 Kerne) und k6 (≈ 0,7–0,9 Kerne) teilen sich
die 5 Kerne der Docker-VM. Das passt zu allen Beobachtungen:

- Zusammen brauchen sie in der Spitze mehr, als die 5 Kerne hergeben.
- **Alle Endpunkte werden gleichmäßig langsamer** (p95 zwischen 136 und 250 ms bzw. 393 und 563 ms). Eine einzelne
  langsame Abfrage würde einen Endpunkt herausstechen lassen.
- Der **Verbindungspool ist nie das Problem**: höchstens 5 von 10 Verbindungen gleichzeitig aktiv, er war also nie
  ausgeschöpft (Stichproben alle 5 s). Die Abfragen sind kurz (Indizes auf `booking (room_id, start_ts)` und `(user_id, start_ts)`),
  die Zeit geht ins Rechnen der Antworten (JSON, Statusberechnung, Timeline) und in die CPU der Datenbank.

Nach oben würde helfen (Ausblick, **nicht getestet**):

- Backend und Datenbank auf **getrennte Rechner**: Hier teilten sie sich die Kerne mit dem Lastgenerator.
- **Mehrere Backend-Instanzen** hinter einem Load Balancer. Das Backend ist zustandslos (JWT, keine Sitzung im
  Speicher), die Jobs laufen dank ShedLock trotzdem nur einmal.
- **SSE statt Polling** (Should, ADR-007): Gut 85 % der Anfragen im Szenario sind Polling, das meist nichts Neues
  liefert.
- Bei wesentlich mehr Räumen: `GET /rooms` liefert alle Räume auf einmal (`size=100`) und wächst mit ihrer Zahl;
  hier waren es 15. Der Lasttest der Statistik aus INT-39 (10.000 Buchungen, Median ≈ 280 ms) bleibt gültig.

Zur Einordnung (Einschätzung, nicht gemessen): Selbst wenn mehrere Hundert Personen am MCI die App gleichzeitig
offen hätten, läge die Last bei etwa 1–10 % dessen, was eine Instanz auf diesem Laptop verkraftet hat.

## Einschränkungen

- **Lokaler Mac, kein Netz dazwischen.** k6 lief im selben Docker-Netz wie das Backend; echte Netzlaufzeit (WLAN,
  Mobilfunk, TLS) kommt im Betrieb dazu und ist hier nicht enthalten. nginx des Frontends lag nicht im Weg.
- **Lastgenerator auf derselben Maschine.** Bei der Stresslast nahm k6 bis zu 0,9 Kerne weg; die echte Grenze
  einer Instanz auf eigenem Server liegt eher höher.
- **Wenig Daten**: 15 Räume, 17 Konten, rund 1.100 Buchungen. Mehr Räume machen vor allem `GET /rooms` und
  `GET /buildings/{id}/timeline` teurer.
- **Geteilte Konten**: 17 Konten für bis zu 1.600 VUs. Deshalb viele `LIMIT_REACHED` (erwartet, siehe oben);
  Ergebnisse von `GET /bookings/me` sind kleiner als bei echten Personen mit vielen Buchungen.
- **Kein Check-in, keine Geräte, kein Türsystem-Simulator, keine Serien im Szenario.** Push ist ohne
  VAPID-Schlüssel aus.
- **Haltezeit 2 min** je Stufe (200 VUs: 5 min). Langzeitverhalten (Speicher über Stunden, wachsende Tabellen) ist
  nicht getestet.
- Die CPU-Werte sind Stichproben alle 5 s, keine lückenlose Messung.

## Datenschutz-Check

Kurz geprüft (Stand `main` 89fe8dd), nichts umgebaut. CLAUDE.md verlangt: Buchungen nach 12 Monaten
anonymisieren, Logs ohne Personenbezug.

### Anonymisierung nach 12 Monaten

- **Vorbereitet, aber nicht automatisiert.** `booking.user_id` und `booking_series.user_id` dürfen `NULL` sein
  (V2, V9). `ck_booking_active_user` verlangt eine Person nur für aktive Buchungen. Einen Job, der anonymisiert,
  gibt es nicht.
- **Löschkonzept als dokumentiertes SQL:** [`docs/sql/anonymisierung.sql`](sql/anonymisierung.sql).
  1. Abgeschlossene Buchungen (`COMPLETED`, `CANCELLED`, `RELEASED`), die vor dem Stichtag endeten, verlieren
     `user_id` und den verschlüsselten Tür-PIN. Damit ist auch die offene Frage „Wann wird der PIN gelöscht?“
     (CLAUDE.md, INT-91) für diesen Weg beantwortet: spätestens mit der Anonymisierung.
  2. Serien verlieren `user_id`, wenn ihr letzter Tag oder ihr Ende vor dem Stichtag liegt und kein Termin
     danach endet. Sonst führte `booking.series_id` zur Person zurück (Notiz INT-93).
  3. In-App-Benachrichtigungen älter als der Stichtag werden gelöscht. Der Erinnerungs-Job löscht sie ohnehin nach
     30 Tagen (INT-33).
- **Probelauf** am 29.11. gegen die lokale Datenbank, jeweils mit `ROLLBACK`:
  - Stichtag vor 7 Tagen: 678 Buchungen ohne Person, keine danach, keine PINs vor dem Stichtag übrig. Keine Serie
    betroffen, alle haben noch Termine danach; das ist richtig.
  - Stichtag 01.01.2027: die automatisch stornierte Serie ohne Person, keine aktive Buchung ohne Person.
  - Kein Constraint wurde verletzt.
- **Offen** (Vorschlag, nicht umgesetzt):
  - Das SQL als `@Scheduled`-Job mit ShedLock einbauen, z. B. nächtlich, wie der Freigabe-Job.
  - Deaktivierte Konten (`app_user`, Name und E-Mail) bleiben unbegrenzt; dafür fehlt eine Regel.
  - `checked_in_at` und `created_at` bleiben stehen. Sie sind ohne Person aber nicht mehr zuzuordnen.

### Logs ohne Personenbezug

- **Code:** Alle `log.*`-Aufrufe im Backend nennen nur IDs (Buchung, Raum, Subscription, Serie), Anzahlen und
  Zeiten. Keine Namen, E-Mails, PINs, Boxcodes, Tokens oder Push-Endpoints. `LoginRequest.toString()` verbirgt das
  Passwort.
- **Laufzeit:** Das Backend-Log nach allen Läufen (29.506 Zeilen, rund 12.600 Buchungen, rund 5.800 Anmeldungen)
  enthält keine E-Mail-Adresse, kein `demo.mci.local`, keinen Namen und kein Token. Außer den bekannten Warnungen
  beim Start (Entwicklungsschlüssel, Swagger) und den Zeilen unten gibt es kein ERROR oder WARN.
- **Auffällig, kein Personenbezug:** Jede erwartete 409 `ROOM_TAKEN` schreibt drei Zeilen als ERROR/WARN.
  Hibernate `SqlExceptionHelper` gibt `conflicting key value violates exclusion constraint` mit Raum-ID und
  Zeitraum der bestehenden Buchung aus: 7.009-mal in diesem Test. Das sind keine Personendaten, aber Lärm, der
  echte Fehler verdeckt. Vorschlag: den Logger `org.hibernate.engine.jdbc.spi.SqlExceptionHelper` auf `OFF` oder
  `ERROR` nur für 23P01 setzen (Notiz in TASKS.md, nicht umgesetzt).
- **nginx des Frontends** schreibt das übliche Zugriffslog: **IP-Adresse**, Zeit, Pfad (z. B.
  `/api/v1/bookings/123`) und User-Agent. Die IP ist ein Personenbezug. Nur das Kalender-Abo
  (`/api/v1/bookings/me.ics?token=…`) ist ausgenommen (INT-41). Für den Betrieb: Logs rotieren und kurz aufbewahren
  oder die IP kürzen. Docker hält Container-Logs ohne Grenze, solange `logging.options.max-size` fehlt. Nicht
  umgesetzt.
