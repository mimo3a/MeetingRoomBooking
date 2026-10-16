# ADR-007: Polling statt SSE im MVP

- **Status:** Angenommen (Beleg nur CLAUDE.md, siehe Index „Belege“)
- **Datum:** 04.10.2026 (Eintrag in CLAUDE.md, PR #1; das Analyse-PDF vom 03.10. sah SSE als Must vor)
- **Story:** INT-21, INT-23, INT-43 (Polling umgesetzt); INT-42 (SSE, Should)
- **Entschieden von:** Team laut CLAUDE.md, eingetragen von Maksym

## Kontext

Die Projektidee verlangt Echtzeit-Updates (S. 4, nicht-funktionale Anforderung „Zuverlässigkeit“).
Das Analyse-PDF schlug Server-Sent Events als Must vor (F10, S. 8; S. 10): Die University of
Manitoba wechselte weg von LibCal, weil der Status nicht in Echtzeit kam (S. 4). CLAUDE.md setzte SSE
in der Nacht darauf (04.10., 00:42) auf Should; einen Grund nennt keine Quelle. Das PDF selbst führt
„Scope zu groß für acht Wochen“ als Risiko mit hoher Wahrscheinlichkeit (S. 14). Einschätzung: wohl
der Grund; im Team bestätigen und hier nachtragen.

## Entscheidung

Das Frontend fragt den Status mit TanStack Query regelmäßig ab (CLAUDE.md: 10–30 s) und lädt neu,
wenn die App wieder in den Vordergrund kommt (später auch nach einer Push-Nachricht). SSE kommen nur,
wenn Zeit bleibt (Should, INT-42, mit Polling als Rückfall).

## Alternativen

| Alternative                           | Warum nicht                                                                                                                                |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| SSE (`SseEmitter`, Topic pro Gebäude) | Status in unter 1 s (INT-42), aber mehr Arbeit im MVP; bei mehreren Instanzen Verteilung über Redis Pub/Sub (PDF Kap. 9.1). Bleibt Should. |
| WebSocket/STOMP                       | Mehr Komplexität ohne Nutzen, es fließt nur Server → Client (PDF S. 10).                                                                   |
| Seltener abfragen (z. B. 60 s)        | Einschätzung: Bei 5 Minuten Check-in-Fenster wäre der Status zu oft veraltet.                                                              |

## Konsequenzen

- **Positiv:** Backend bleibt zustandslos, keine zusätzliche Infrastruktur; ein gescheiterter Abruf
  wird beim nächsten Takt nachgeholt.
- **Negativ:** Der Status ist bis zu 15 bzw. 30 s alt; endet eine Buchung zwischen zwei Abrufen,
  zeigt die Türanzeige kurz noch „bis 11:30“. Last wächst mit jedem Gerät: 30 Türanzeigen alle 15 s
  sind 2 Abrufe pro Sekunde mit je 6–7 Datenbankabfragen, rund 14 pro Sekunde (TASKS.md, INT-43;
  Lasttest INT-48). Die Demo „zwei Browser nebeneinander“ (PDF S. 13) zeigt eine Buchung erst beim
  nächsten Abruf oder wenn das zweite Fenster den Fokus bekommt. WCAG 2.2.2: stille Aktualisierung
  im Prüfprotokoll als Ausnahme „wesentlich“ gewertet, im Review bestätigen (TASKS.md, INT-46).
- **Umgesetzt:** `frontend/src/main.tsx` (Neuladen bei Fokus, `staleTime` 10 s); 15 s in
  `pages/RoomsPage.tsx` (INT-21, Josef, auf main), `pages/RoomDetailPage.tsx`,
  `timeline/BuildingSchedule.tsx`, `pages/DisplayPage.tsx`; 30 s in `timeline/RoomSchedule.tsx`;
  Stammdaten 5 Minuten. Die Türanzeige bricht einen Abruf nach 10 s ab (`api/display.ts`).
- **Offen:** INT-42 (SSE), falls Zeit bleibt; Lasttest INT-48.

## Quellen

- [CLAUDE.md](../../CLAUDE.md) „Tech-Stack“ (Echtzeit), „Funktionsumfang“ (Should: SSE statt
  Polling); `docs/Projekt_Idee_2026.pdf` S. 4; Analyse-PDF S. 4, 8, 10–11, 13–14
- [TASKS.md](../../TASKS.md) INT-21, INT-43, INT-46; Linear
  [INT-42](https://linear.app/integratives-gesamtprojekt/issue/INT-42); Code unter `frontend/src/`
