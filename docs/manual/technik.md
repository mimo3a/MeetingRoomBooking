# Technische Spezifikation (Kurzform)

Dieses Kapitel ist für alle, die die App betreiben. Die ausführliche Anleitung steht im
[README des Projekts](../../README.md).

## Aufbau und Zeitzone

Docker Compose startet vier Container:

- **Web-App:** React 18 mit TypeScript, installierbar als PWA, ausgeliefert von nginx.
- **Server:** Java 21, Spring Boot 3.5, REST-API unter `/api/v1` mit Swagger-UI.
- **Datenbank:** PostgreSQL 16.
- **Mailhog:** fängt in der Entwicklung alle E-Mails ab.

Server und Datenbank speichern Zeiten in UTC. Die App rechnet Tage und Uhrzeiten fest in Wiener
Zeit (Europe/Vienna), mit Sommer- und Winterzeit. Das gilt auch auf einem Gerät in einer anderen
Zeitzone.

## Systemvoraussetzungen

**Server:**

- Docker mit Docker Compose, zum Beispiel Docker Desktop (Windows, macOS) oder Docker Engine
  (Linux). Mailhog gibt es nur für x86 (amd64); auf Apple Silicon läuft es emuliert.
- Die Ports aus der Tabelle unten müssen frei sein.
- Für den echten Betrieb eine HTTPS-Adresse (Reverse Proxy mit Zertifikat). Docker Compose liefert
  nur HTTP. Ohne HTTPS lässt sich die App auf anderen Geräten nicht installieren. Auch Push und
  „Bildschirm wach halten“ der Türanzeige gehen dann nicht. Auf demselben Rechner (`localhost`)
  geht alles auch mit HTTP.
- Speicher- und Rechenbedarf sind nicht gemessen (Lasttest folgt mit INT-48).

**Entwicklung ohne Container:** Java 21 oder neuer, Node 22, dazu Docker für Datenbank und Tests.

**Geräte der Nutzerinnen und Nutzer:** ein aktueller Browser mit JavaScript und ein Bildschirm ab
360 Pixel Breite. Dazu Netz zum Server und eine Uhr, die sich automatisch stellt.

## Browser-Unterstützung

Ehrlich nach Stand 16.10.2026: Geprüft ist nur Chrome am Computer. Auch die Installation als App
ist an echten Geräten noch nicht ausprobiert. Geprüft ist nur, dass der fertige Build Manifest und
Service Worker mitbringt.

| Browser | Stand | Was geprüft ist |
|---|---|---|
| Google Chrome (Windows) | geprüft | E2E-Tests mit axe-core, WCAG-Durchgang mit Tastatur, Zoom und Kontrastmodus (Chrome 155) |
| Chromium | teilweise | Service Worker im fertigen Build (INT-8); E2E-Tests in der CI vorbereitet, noch nicht aktiv |
| Microsoft Edge | nicht getestet | gleiche Technik wie Chrome; E2E-Tests mit `E2E_BROWSER_CHANNEL=msedge` möglich |
| Firefox | nicht getestet | – |
| Safari (macOS, iPhone, iPad) | nicht getestet | Push nur in der installierten App ab iOS 16.4 |
| Chrome auf Android | nicht getestet | Handygröße nur im Chrome am Computer nachgestellt |

## Ports

Aus `docker-compose.yml`:

| Dienst | Adresse auf dem Server | Zweck |
|---|---|---|
| Frontend (nginx) | http://localhost:5173 | die App; leitet `/api/` an das Backend weiter |
| Backend | http://localhost:8080/api/v1 | REST-API |
| Swagger-UI | http://localhost:8080/swagger-ui | API-Doku zum Ausprobieren |
| Health | http://localhost:8080/actuator/health | läuft das Backend? |
| Mailhog | http://localhost:8025 | abgefangene E-Mails ansehen |
| Mailhog SMTP | 1025, nur im Docker-Netz | Mailversand des Backends |
| PostgreSQL | localhost:5432 | Datenbank (Daten im Volume `pgdata`) |

Ohne Anmeldung erreichbar sind nur die Anmeldung, die Türanzeige
(`GET /api/v1/display/rooms/{id}`), Health und Info (`/actuator/…`) und die API-Doku.

## Starten

1. Docker starten.
2. Im Ordner des Projekts: `docker compose up --build`
3. Warten, bis alle vier Dienste laufen. Dann http://localhost:5173 öffnen.
4. Mit einem Testkonto anmelden. Die Konten (Admin, Mitarbeitende, Studierende) und das
   Demo-Passwort stehen im README unter „Testnutzer und Demo-Daten“.

Beim ersten Start legt der Server Demo-Daten an: MCI I bis IV, 15 Räume, Tags und Buchungen. Alles
zurücksetzen: `docker compose down -v`. Einstellungen (Passwörter, Schlüssel, Anmeldedauer) stehen
in `.env.example`. Kopiere sie nach `.env` und passe sie an.

## Buchungsregeln

Die Regeln stehen in `application.yml`. Sie wirken, sobald Buchen und Einchecken fertig sind
(INT-24 ff.). Ändern lassen sie sich mit den Variablen `BOOKING_…` aus `.env.example`. Achtung
(Stand 16.10.2026): Docker Compose gibt sie nicht an den Server weiter. Dort gelten also immer die
Standardwerte, auch wenn in `.env` andere stehen.

| Einstellung | Standard |
|---|---|
| Frist zum Einchecken nach Beginn | 5 Minuten |
| Erinnerung vor Beginn / vor Ende der Frist | 5 / 2 Minuten |
| Aktive Buchungen pro Konto / längste Buchung / weitester Vorlauf | 2 / 240 Minuten / 30 Tage |
| Mindestvorlauf außerhalb des MCI-Netzes | 60 Minuten |
| Anmeldung gültig | 12 Stunden (`JWT_EXPIRATION_MINUTES`) |

## Barrierefreiheit

Ziel ist WCAG 2.2 Stufe AA. Die App ist ganz mit der Tastatur bedienbar. Der erste Druck auf Tab
zeigt „Zum Inhalt springen“. Farbe ist nie das einzige Merkmal, und jede Timeline gibt es auch als
Liste. Am 16.10.2026 haben wir die App mit Tastatur, 200 % und 400 % Zoom, Textabständen,
Kontrastmodus und reduzierter Bewegung geprüft. Offen sind die Prüfung mit Screenreadern (NVDA,
VoiceOver) und eine Warnung vor dem Ende der Anmeldung (INT-72). Prüfprotokoll:
[docs/wcag-pruefung.md](../wcag-pruefung.md); Vorführung ohne Maus:
[docs/demo-ohne-maus.md](../demo-ohne-maus.md).
