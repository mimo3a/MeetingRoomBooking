# ADR-010: Timeline statt Stockwerksplan

- **Status:** Angenommen
- **Datum:** 03.10.2026 (Teamabsprache „Timeline als grafische Ansicht“ laut SESSIONS.md; in CLAUDE.md seit 04.10.2026)
- **Story:** INT-20 (Timeline-Endpunkte), INT-23 (Timeline-Komponente), INT-44 (Stockwerksplan, Could)
- **Entschieden von:** Team

## Kontext

Die Projektidee verlangt eine Übersicht mit Verfügbarkeit und eine visuelle Statusanzeige
(Projektidee S. 2–3). Am Markt ist die fehlende Zeitübersicht („wann ist der Raum genau frei?“)
der zweithäufigste Kritikpunkt (Robin, Outlook, LibCal; PDF S. 4–6). Ein Grundriss als Einstieg
wird gelobt (Skedda, PDF S. 3 und 5), braucht aber gezeichnete Pläne pro Gebäude (CLAUDE.md).
Fremde Kalenderkomponenten sind selten barrierefrei (PDF S. 10), WCAG 2.2 AA gilt von Anfang an.

## Entscheidung

Die grafische Ansicht ist eine **Timeline**: pro Raum (Tag/Woche) und pro Gebäude (alle Räume an
einem Tag), als eigene Komponente mit CSS Grid, Blöcke in Ampelfarben mit Muster, Zeichen und Wort,
dazu eine gleichwertige Listenansicht. Ein **Stockwerksplan** (Kacheln) ist Could (INT-44).

## Alternativen

| Alternative                       | Warum nicht                                                                                         |
| --------------------------------- | --------------------------------------------------------------------------------------------------- |
| Stockwerksplan / Grundriss        | Braucht gezeichnete Grundrisse pro Gebäude (CLAUDE.md), hoher Aufwand (PDF S. 8, F20); Could.       |
| Kalenderbibliothek (FullCalendar) | Lücken bei der Barrierefreiheit, Lizenz für Premium-Ansichten (PDF S. 10).                          |
| Nur eine Liste                    | Beantwortet „wann ist frei?“ nicht auf einen Blick (PDF S. 5); bleibt als Alternative zur Timeline. |

## Konsequenzen

- **Positiv:** Zeigt freie Lücken auf einen Blick; Tippen auf eine Lücke öffnet den Buchungsdialog.
  Mit Tastatur bedienbar (`role="grid"`, Pfeiltasten), die Liste dient Screenreadern und kleinen
  Bildschirmen. Keine Grundrisse nötig.
- **Negativ:** Keine räumliche Orientierung („wo ist der Raum?“), nur die statische Gehzeit. Die
  eigene Komponente ist eigene Pflege: mehrere Bugs aus dem WCAG-Durchgang betrafen das Raster
  (z. B. INT-63, INT-71). Viertelstunden sind mit der Maus ab 768 px schmaler als 24 px; die Liste
  ist dort die Alternative (SESSIONS.md, 14.10.).
- **Umgesetzt:** Backend `booking/TimelineController.java`, `booking/TimelineService.java`
  (`GET /api/v1/rooms/{id}/timeline`, `GET /api/v1/buildings/{id}/timeline`, INT-20, auf main).
  Frontend `frontend/src/timeline/` (`Timeline.tsx`, `TimelineGrid.tsx`, `TimelineList.tsx`,
  `slots.ts`, `BuildingSchedule.tsx`, `RoomSchedule.tsx`) und `components/ui/DayTrack.tsx`
  (Tagesleiste, auch auf der Türanzeige); INT-23 ist noch nicht gemergt.
- **Offen:** INT-44 (Stockwerksplan, nur dokumentieren, falls keine Zeit).

## Quellen

- [CLAUDE.md](../../CLAUDE.md), „Getroffene Entscheidungen“ (Grafische Ansicht = Timeline pro
  Raum), „Nicht-funktionale Anforderungen“ (Timeline mit Listenansicht), „Funktionsumfang“
- `docs/Projekt_Idee_2026.pdf`, S. 2–3 (Übersicht, visuelle Anzeige)
- `docs/MCI_Raumbuchung_Analyse_und_Vorschlag.pdf`, S. 3–6 (Skedda, Robin, Kritik, Ableitungen),
  S. 7–8 (F5, F20), S. 10 (Kalender/Timeline), S. 14 (Risiko Timeline)
- [SESSIONS.md](../../SESSIONS.md), 2026-10-03 · Maksym, 2026-10-10 · Oleksandr · INT-20,
  2026-10-14 · Julian · INT-23
- [TASKS.md](../../TASKS.md), INT-20, INT-23, INT-46; Linear
  [INT-23](https://linear.app/integratives-gesamtprojekt/issue/INT-23),
  [INT-44](https://linear.app/integratives-gesamtprojekt/issue/INT-44)
