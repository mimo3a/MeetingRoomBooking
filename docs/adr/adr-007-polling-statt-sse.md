# ADR-007: Polling statt SSE im MVP

- **Status:** Angenommen
- **Datum:** 04.10.2026 (in CLAUDE.md eingetragen, PR #1; das Analyse-PDF vom 03.10.2026 sah noch SSE als Must vor)
- **Story:** INT-21, INT-23, INT-43 (Polling umgesetzt); INT-42 (SSE, Should)
- **Entschieden von:** Team

## Kontext

Die Projektidee verlangt Echtzeit-Updates des Raumstatus (Projektidee S. 4, nicht-funktionale
Anforderung 4). Das Analyse-PDF schlug Server-Sent Events als Must vor (F10, S. 8; Tech-Stack
S. 10): Die University of Manitoba wechselte weg von LibCal, weil der Status nicht in Echtzeit
kam (PDF S. 4). CLAUDE.md hat SSE am Tag danach auf Should gesetzt. Eine Begründung steht in keiner
Quelle; das PDF nennt selbst „Scope zu groß für acht Wochen“ als Risiko mit hoher
Wahrscheinlichkeit (S. 14). Einschätzung beim Anlegen dieses ADR: wahrscheinlich der Grund; im Team
bestätigen und hier nachtragen.

## Entscheidung

Das Frontend fragt den Status mit TanStack Query regelmäßig ab (10–30 s) und lädt zusätzlich neu,
wenn die App wieder in den Vordergrund kommt (später auch nach einer Push-Nachricht). SSE kommen
nur, wenn Zeit bleibt (Should, INT-42, dann mit Polling als Rückfall).

## Alternativen

| Alternative                           | Warum nicht                                                                                                                             |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| SSE (`SseEmitter`, Topic pro Gebäude) | Mehr Arbeit im MVP; offene Verbindungen pro Client, bei mehreren Instanzen Verteilung über Redis Pub/Sub (PDF Kap. 9.1). Bleibt Should. |
| WebSocket/STOMP                       | Mehr Komplexität ohne Nutzen, es fließt nur Server → Client (PDF S. 10).                                                                |
| Seltener abfragen (z. B. 60 s)        | Einschätzung: Bei einem Check-in-Fenster von 5 Minuten wäre der Status zu oft veraltet.                                                 |

## Konsequenzen

- **Positiv:** Backend bleibt zustandslos, keine zusätzliche Infrastruktur, läuft durch nginx und
  jeden Proxy. Ein Abruf, der scheitert, wird beim nächsten Takt nachgeholt.
- **Negativ:** Der Status ist bis zu 15 bzw. 30 s alt; die Türanzeige zeigt nach dem Ende einer
  Buchung kurz noch „bis 11:30“ (TASKS.md, INT-43). Last wächst mit jedem offenen Gerät: 30
  Türanzeigen alle 15 s sind rund 14 Abfragen pro Sekunde (TASKS.md, INT-43; Lasttest INT-48). Die
  Demo „zwei Browser nebeneinander, Status sofort sichtbar“ (PDF S. 13) geht so nicht. WCAG 2.2.2:
  Aktualisierung ohne Ansage ist im Prüfprotokoll als „wesentlich“ gewertet, im Review bestätigen
  (TASKS.md, INT-46).
- **Umgesetzt:** `frontend/src/main.tsx` (Neuladen bei Fokus, `staleTime` 10 s); 15 s in
  `pages/RoomsPage.tsx`, `pages/RoomDetailPage.tsx`, `timeline/BuildingSchedule.tsx` und
  `pages/DisplayPage.tsx`; 30 s in `timeline/RoomSchedule.tsx`; Stammdaten 5 Minuten. Die
  Türanzeige lädt auch nach Netzverlust neu und bricht einen Abruf nach 10 s ab
  (`api/display.ts`).
- **Offen:** INT-42 (SSE), falls Zeit bleibt; Lasttest INT-48.

## Quellen

- [CLAUDE.md](../../CLAUDE.md), „Tech-Stack“ (Echtzeit), „Nicht-funktionale Anforderungen“
  (Zuverlässigkeit), „Funktionsumfang nach Priorität“ (Should: SSE statt Polling)
- `docs/Projekt_Idee_2026.pdf`, S. 4 (Zuverlässigkeit, Echtzeit-Updates)
- `docs/MCI_Raumbuchung_Analyse_und_Vorschlag.pdf`, S. 4 (Manitoba), S. 8 (F10), S. 10 (Echtzeit),
  S. 11 (Kap. 9.1), S. 13–14 (Nachweis, Risiken)
- [TASKS.md](../../TASKS.md), INT-21, INT-43, INT-46; Linear
  [INT-42](https://linear.app/integratives-gesamtprojekt/issue/INT-42)
- Code: siehe „Umgesetzt“ (alle Pfade unter `frontend/src/`)
