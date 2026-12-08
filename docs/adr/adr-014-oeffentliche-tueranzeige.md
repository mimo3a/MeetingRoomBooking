# ADR-014: Öffentlicher Endpunkt für die Türanzeige

- **Status:** Angenommen (08.12.2026, zur Abgabe bestätigt, siehe „Quellen“)
- **Datum:** 15.10.2026
- **Story:** INT-43 (Kiosk-Seite „Türanzeige“ pro Raum)
- **Entschieden von:** Vorschlag aus Julians Sitzung („Annahme der KI, im Review bestätigen“)

## Kontext

Die Projektidee wünscht den Status am Raum (S. 3); das PDF schlägt dafür eine „Türanzeige“-Seite
für ein Tablet im Kiosk-Modus vor (S. 9). CLAUDE.md führt sie einmal als Could, einmal als Should.
Linear INT-43 verlangt eine Route ohne Login mit nur Raumname, Status, nächster Buchung und keinen
Personendaten. Bis dahin brauchte jeder Raum-Endpunkt ein Token; ein ungültiges Token lehnt der
Resource Server sogar auf öffentlichen Pfaden ab.

## Entscheidung

Ein eigener, öffentlicher und nur lesender Endpunkt `GET /api/v1/display/rooms/{id}`.
`SecurityConfig` erlaubt ohne Login nur GET genau auf `/api/v1/display/rooms/*`; alles andere unter
`/api/v1/display/` braucht weiter ein Token. Die Antwort enthält keine Personendaten (keine Nutzer,
Buchungs-IDs, `mine`, PIN, Boxcode, Schlüsselhinweis): Raum, Gebäude, Stockwerk, Status, laufende
und nächste Buchung, Check-in-Frist, Öffnung heute, Zeiten der Buchungen von heute. Das Frontend
fragt ohne Token (`apiFetch(…, { auth: false })`).

## Alternativen

| Alternative                     | Warum nicht                                                                                     |
| ------------------------------- | ----------------------------------------------------------------------------------------------- |
| Token pro Tablet (Geräte-Konto) | Einschätzung: nichts öffentlich, aber Geräteverwaltung, Ausgabe und Austausch von Tokens.       |
| Tablet mit normalem Login       | Einschätzung: persönliches Konto an einem öffentlichen Gerät; Sitzung endet nach 12 h (INT-72). |
| Freigabe nur aus dem MCI-Netz   | Die IP-Bereiche gibt es im Projekt nicht (ADR-006).                                             |

## Konsequenzen

- **Positiv:** Jedes Tablet mit Browser reicht, ohne Konto auf dem Gerät; keine Personendaten.
- **Negativ:** Erster öffentlicher Teil der API (neben Login, Health, API-Doku). Raum-IDs sind
  fortlaufend; ohne Ratenbegrenzung kann jede Person die Belegung aller aktiven Räume abfragen. Die
  Seite zeigt mehr als das Kriterium (Gebäude, Stockwerk, Tagesleiste); bei der Abnahme bestätigen
  oder Tagesleiste und `todayBookings` entfernen. 30 Tablets alle 15 s machen rund 14
  Datenbankabfragen pro Sekunde (Lasttest INT-48).
- **Umgesetzt (Branch, nicht auf main):** `booking/DisplayController.java`, `DisplayService.java`,
  `config/SecurityConfig.java`; `DisplaySecurityTest`, `DisplayServiceTest` (grün),
  `DisplayIntegrationTest` (ohne Docker **nicht gelaufen**); `pages/DisplayPage.tsx`;
  `docs/manual/tuerranzeige.md`.
- **Offen:** Teamentscheid im Backend-Review, danach CLAUDE.md; Härtung per Ratenbegrenzung oder
  nicht fortlaufender Kennung.

## Quellen

- Zustimmung: am 08.12.2026 zur Abgabe von Maksym bestätigt, das Team im Gruppenchat informiert;
  [SESSIONS.md](../../SESSIONS.md) 2026-12-08 · Maksym · INT-54
- [CLAUDE.md](../../CLAUDE.md) „Visuelle Statusanzeige“, „Funktionsumfang“; Projektidee S. 3;
  Analyse-PDF S. 9; [SESSIONS.md](../../SESSIONS.md) 2026-10-15 · Julian · INT-43 (beide Einträge);
  TASKS.md und Linear [INT-43](https://linear.app/integratives-gesamtprojekt/issue/INT-43)
