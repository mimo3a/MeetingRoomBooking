# ADR-005: Check-in per App-Button und Türsystem, Fenster als Parameter

- **Status:** Angenommen (Fenster von 5 Minuten: nur CLAUDE.md, beim Auftraggeber offen)
- **Datum:** 03.10.2026 (Check-in-Weg, SESSIONS.md); 04.10.2026 (Fenster als Parameter, CLAUDE.md)
- **Story:** INT-31 (Endpunkt), INT-32 (Button), INT-30 (Freigabe-Job), INT-36 (Simulator)
- **Entschieden von:** Team

## Kontext

Laut Projektidee betritt der Nutzer den Raum binnen 5 Minuten nach Beginn, das System erkennt ihn
(z. B. QR-Code, NFC, Bewegungssensor), sonst wird der Raum frei (Projektidee S. 2–3, S. 5). Am Markt
ist der Check-in der häufigste Frustpunkt; üblich sind 10 bis 15 Minuten (PDF S. 5). An der ULiège
sanken No-Shows durch Freigabe von 22 auf 13 %, dort aber erst 30 Minuten nach Beginn (PDF S. 4).

## Entscheidung

- Check-in über die **PIN-Eingabe am Türsystem** (DIGITAL, `checkin_source = DOOR_SYSTEM`, im
  Projekt über den Simulator) oder den **Button in der App** (`APP`, alle Zugangsarten, bei DIGITAL
  als Rückfall). Nur die buchende Person kann einchecken.
- Der Button beweist keine Anwesenheit; er gibt nicht beanspruchte Räume nach der Frist frei.
- Fenster `booking.checkin-window-minutes`, Standard **5** (Vorgabe des Auftraggebers), dazu
  Erinnerungen `reminder-before-start-minutes` (5) und `reminder-before-deadline-minutes` (2).

## Alternativen

| Alternative               | Warum nicht                                                                          |
| ------------------------- | ------------------------------------------------------------------------------------ |
| QR-Code am Raum           | Aufkleber pflegen (CLAUDE.md); Kamera nötig, am Desktop unpraktisch (PDF S. 8).      |
| Web-NFC                   | Nur Chrome auf Android (PDF S. 8, CLAUDE.md).                                        |
| Bewegungssensor           | Keine Zuordnung zu Person oder Buchung, braucht Hardware (PDF S. 8).                 |
| Standard 10 Minuten (PDF) | Auftraggeber nennt 5; CLAUDE.md übernimmt das. 10 wäre nur Konfiguration (PDF S. 9). |

## Konsequenzen

- **Positiv:** Plattformunabhängig, ohne Hardware; die Fensterlänge ändert sich ohne Code.
- **Negativ:** Den Button kann man von überall drücken; die Ghost-Rate misst deshalb „nicht
  beansprucht“, nicht „nicht erschienen“. 5 Minuten treffen auch leicht Verspätete (PDF S. 5).
  Teilnehmende können nicht einchecken (keine Gruppen im MVP). Der Beginn des Fensters
  (Buchungsbeginn − 10 Minuten) steht nur im Kriterium von INT-31, nicht als Parameter.
- **Umgesetzt:** Parameter in `booking/BookingProperties.java`; Spalten `checkin_deadline`,
  `checked_in_at`, `checkin_source` in `V2__schema.sql`; RESERVED mit abgelaufener Frist zählt als
  frei (`facility/RoomSearchRepository.java`); die Türanzeige zeigt „Check-in bis …“
  (`booking/DisplayService.java`). **Noch nicht:** INT-30 bis INT-33, INT-36.
- **Offen:** 5 Minuten fix oder 10 erlaubt? (CLAUDE.md, „Offene Fragen“; vom 14.10. ist keine
  Antwort festgehalten, INT-49.)

## Quellen

- [CLAUDE.md](../../CLAUDE.md) „Konfigurationsparameter“, „Getroffene Entscheidungen“, „Offene
  Fragen“; Projektidee S. 2–3, 5; Analyse-PDF S. 4–6, 8–9; [SESSIONS.md](../../SESSIONS.md)
  2026-10-03; Linear [INT-31](https://linear.app/integratives-gesamtprojekt/issue/INT-31), INT-49
