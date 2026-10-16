# ADR-014: Öffentlicher Endpunkt für die Türanzeige

- **Status:** Vorgeschlagen (Teamentscheid im Backend-Review nötig)
- **Datum:** 15.10.2026
- **Story:** INT-43 (Kiosk-Seite „Türanzeige“ pro Raum)
- **Entschieden von:** Vorschlag aus Julians Sitzung (in SESSIONS.md als „Annahme der KI, im Review bestätigen“)

## Kontext

Die Projektidee wünscht den Status am Raum (Projektidee S. 3). Statt Hardware schlägt das PDF eine
„Türanzeige“-Seite pro Raum für ein Tablet oder einen Monitor im Kiosk-Modus vor (PDF S. 9).
CLAUDE.md führt die Seite `/display/{roomId}` einmal als Could („Visuelle Statusanzeige“) und
einmal als Should („Funktionsumfang“). Linear INT-43 verlangt: Route ohne Login, nur Raumname,
Status, nächste Buchung, keine Personendaten. Bis dahin verlangte jeder Raum-Endpunkt ein Token;
ein ungültiges Token lehnt der Resource Server sogar auf öffentlichen Pfaden ab.

## Entscheidung (vorgeschlagen)

Ein eigener, öffentlicher und nur lesender Endpunkt `GET /api/v1/display/rooms/{id}`.
`SecurityConfig` erlaubt ohne Login nur GET genau auf `/api/v1/display/rooms/*`; alles andere unter
`/api/v1/display/` braucht weiter ein Token. Die Antwort enthält keine Personendaten (keine Nutzer,
keine Buchungs-IDs, kein `mine`, kein PIN, kein Boxcode, kein Schlüsselhinweis): Raum, Gebäude,
Stockwerk, Status, laufende und nächste Buchung, Check-in-Frist, Öffnung heute und die Zeiten der
Buchungen von heute. Das Frontend fragt ohne Token (`apiFetch(…, { auth: false })`).

## Alternativen

| Alternative                                | Warum nicht                                                                                                      |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| Token pro Tablet bzw. eigenes Geräte-Konto | Einschätzung: braucht Geräteverwaltung, Ausgabe und Austausch von Tokens; mehr Aufwand für eine Should-Funktion. |
| Tablet mit normalem Login                  | Einschätzung: ein persönliches Konto an einem öffentlichen Gerät, und die Sitzung endet nach 12 h (INT-72).      |
| Freigabe nur aus dem MCI-Netz (IP)         | Die IP-Bereiche gibt es im Projekt nicht (ADR-006).                                                              |

## Konsequenzen

- **Positiv:** Jedes Tablet mit Browser reicht, ohne Konto auf dem Gerät; keine Personendaten.
- **Negativ:** Erster öffentlicher Teil der API (neben Login, Health, API-Doku). Raum-IDs sind
  fortlaufend; ohne Ratenbegrenzung kann jede Person die Belegung aller aktiven Räume abfragen. Die
  Seite zeigt mehr als das Kriterium aufzählt (Gebäude, Stockwerk, Tagesleiste); bei der Abnahme
  bestätigen oder Tagesleiste und `todayBookings` entfernen. Ein Abruf kostet 6 bis 7 Abfragen,
  30 Tablets alle 15 s rund 14 pro Sekunde (Lasttest INT-48).
- **Umgesetzt (Branch, nicht auf main):** `booking/DisplayController.java`,
  `booking/DisplayService.java`, `booking/DisplayRoomResponse.java`, `config/SecurityConfig.java`;
  Tests `DisplaySecurityTest`, `DisplayServiceTest` (grün), `DisplayIntegrationTest` (geschrieben,
  ohne Docker **nicht gelaufen**); Frontend `frontend/src/api/display.ts`,
  `frontend/src/pages/DisplayPage.tsx`, `frontend/src/display/displayNow.ts`; Manual
  `docs/manual/tuerranzeige.md`.
- **Offen:** Teamentscheid im Backend-Review (TASKS.md, INT-43, Notizen bei INT-15 und INT-30);
  danach CLAUDE.md „Getroffene Entscheidungen“. Mögliche Härtung: Ratenbegrenzung oder nicht
  fortlaufende Kennungen für die Anzeige.

## Quellen

- [CLAUDE.md](../../CLAUDE.md), „Visuelle Statusanzeige“, „Funktionsumfang nach Priorität“
- `docs/Projekt_Idee_2026.pdf`, S. 2–3 (Anzeige am Raum)
- `docs/MCI_Raumbuchung_Analyse_und_Vorschlag.pdf`, S. 4 (Joan: Sichtbarkeit am Raum), S. 9
  (Antwort auf offene Frage 4)
- [SESSIONS.md](../../SESSIONS.md), 2026-10-15 · Julian · INT-43 (Annahmen, „In CLAUDE.md
  eingetragen: nein“), 2026-10-15 · Julian · INT-43 (Prüfung, engerer Matcher)
- [TASKS.md](../../TASKS.md), INT-12 (Achtung zu `SecurityConfig`), INT-43 („Achtung,
  Teamentscheid nötig“); Linear [INT-43](https://linear.app/integratives-gesamtprojekt/issue/INT-43)
