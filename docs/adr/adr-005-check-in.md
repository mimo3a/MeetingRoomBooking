# ADR-005: Check-in per App-Button und Türsystem, Fenster als Parameter

- **Status:** Angenommen (Standardwert von 5 Minuten beim Auftraggeber noch offen)
- **Datum:** 03.10.2026 (Check-in-Weg, Teamabsprache laut SESSIONS.md); 04.10.2026 (Fenster als Parameter mit 5 Minuten, CLAUDE.md)
- **Story:** INT-31 (Endpunkt), INT-32 (Button, Countdown), INT-30 (Freigabe-Job), INT-36 (Simulator)
- **Entschieden von:** Team

## Kontext

Laut Projektidee betritt der Nutzer den Raum innerhalb von 5 Minuten nach Buchungsbeginn, das
System erkennt die Anwesenheit (z. B. QR-Code, NFC, Bewegungssensor), sonst wird der Raum
freigegeben (Projektidee S. 2–3, offene Frage 1 auf S. 5). Am Markt ist der Check-in der häufigste
Frustpunkt; übliche Fenster liegen bei 10 bis 15 Minuten, 5 Minuten sind deutlich strenger (PDF
S. 5). Automatische Freigabe wirkt: an der ULiège sanken No-Shows von 22 auf 13 % (PDF S. 4).

## Entscheidung

- Check-in über die **PIN-Eingabe am Türsystem** (DIGITAL, `checkin_source = DOOR_SYSTEM`, im
  Projekt über den Türsystem-Simulator) oder den **Button in der App** (`APP`, alle Zugangsarten,
  bei DIGITAL als Rückfall). Nur die buchende Person kann einchecken.
- Der Button beweist keine Anwesenheit; er gibt nicht beanspruchte Räume nach der Frist frei.
- Das Fenster ist der Parameter `booking.checkin-window-minutes`, Standard **5** (Vorgabe des
  Auftraggebers), dazu Erinnerungen `reminder-before-start-minutes` (5) und
  `reminder-before-deadline-minutes` (2).

## Alternativen

| Alternative                         | Warum nicht                                                                                                    |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| QR-Code am Raum                     | Aufkleber pro Raum pflegen (CLAUDE.md); Kamera nötig, am Desktop unpraktisch (PDF S. 8).                       |
| Web-NFC                             | Nur Chrome auf Android (PDF S. 8, CLAUDE.md).                                                                  |
| Bewegungssensor                     | Keine Zuordnung zu Person oder Buchung, braucht Hardware (PDF S. 8, ADR-004).                                  |
| Standard 10 Minuten (PDF-Vorschlag) | Auftraggeber nennt 5, CLAUDE.md übernimmt die Vorgabe; 10 wäre nur eine Änderung der Konfiguration (PDF S. 9). |

## Konsequenzen

- **Positiv:** Plattformunabhängig und ohne Hardware. Die Fensterlänge ändert sich ohne Code.
  Erinnerungen und Countdown nehmen dem strengen Fenster die Schärfe (PDF S. 5–6).
- **Negativ:** Den Button kann man von überall drücken; die Ghost-Rate der Statistik misst deshalb
  „nicht beansprucht“, nicht „nicht erschienen“. 5 Minuten treffen auch leicht Verspätete (PDF
  S. 5). Teilnehmende können nicht einchecken (keine Gruppenverwaltung im MVP). Der Beginn des
  Fensters (Buchungsbeginn − 10 Minuten) steht nur im Kriterium von INT-31, nicht als Parameter.
- **Umgesetzt:** Parameter in `backend/src/main/resources/application.yml` und
  `booking/BookingProperties.java`; Spalten `checkin_deadline`, `checked_in_at`, `checkin_source`
  (CHECK `APP`/`DOOR_SYSTEM`) in `V2__schema.sql`; eine RESERVED-Buchung mit abgelaufener Frist
  zählt als frei (`facility/RoomSearchRepository.java`); die Türanzeige zeigt „Check-in bis …“
  (`booking/DisplayService.java`, `frontend/src/display/displayNow.ts`). **Noch nicht umgesetzt:**
  Check-in-Endpunkt (INT-31), Button und Countdown (INT-32), Freigabe-Job (INT-30), Simulator
  (INT-36), Erinnerungen (INT-33).
- **Offen:** Auftraggeber: 5 Minuten fix oder 10 erlaubt (CLAUDE.md, „Offene Fragen“; ein Ergebnis
  vom Termin am 14.10. ist nicht festgehalten).

## Quellen

- [CLAUDE.md](../../CLAUDE.md), „Konfigurationsparameter“, „Zugangsarten pro Raum“, „Getroffene
  Entscheidungen“ (Check-in, Türsystem-Simulator, Check-in-Fenster), „Offene Fragen“
- `docs/Projekt_Idee_2026.pdf`, S. 2–3 (Schritt 5, alternatives Szenario), S. 5 (offene Frage 1)
- `docs/MCI_Raumbuchung_Analyse_und_Vorschlag.pdf`, S. 4 (LibCal, ULiège), S. 5–6 (Kritik,
  Branchendaten, Ableitungen), S. 8–9 (F8, F12, Antworten auf die offenen Fragen, Check-in-Fenster)
- [SESSIONS.md](../../SESSIONS.md), 2026-10-03 · Maksym („Check-in per App bzw. Türsystem“)
- Linear [INT-30](https://linear.app/integratives-gesamtprojekt/issue/INT-30),
  [INT-31](https://linear.app/integratives-gesamtprojekt/issue/INT-31),
  [INT-36](https://linear.app/integratives-gesamtprojekt/issue/INT-36); [TASKS.md](../../TASKS.md), INT-43
