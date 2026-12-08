# ADR-013: Alle Zeiten im Frontend fest in Europe/Vienna

- **Status:** Angenommen (08.12.2026, zur Abgabe bestätigt, siehe „Quellen“)
- **Datum:** 16.10.2026
- **Story:** Bug INT-58 (im WCAG-Durchgang INT-46 gefunden); Backend-Seite INT-20
- **Entschieden von:** Vorschlag aus Julians Sitzung („Annahme der KI, im Review bestätigen“)

## Kontext

CLAUDE.md legt fest: „Durchgehend UTC in der DB, Umrechnung in lokale Zeit erst im Frontend.“ Das
Backend rechnet Kalendertage und Öffnungszeiten fest in Europe/Vienna (`TimelineService.MCI_ZONE`,
INT-20, eine Annahme „im Review bestätigen“, PR #15 gemergt). Das Frontend rechnete dagegen in der
Zeitzone des Geräts: Auf einem Rechner in America/Los_Angeles zeigte es falsche Uhrzeiten, fragte
den falschen Tag ab und schickte das Filterfenster 9 Stunden versetzt an die API (Bug INT-58).

## Entscheidung

Die App rechnet und zeigt **immer Wiener Zeit**, egal in welcher Zone das Gerät läuft, auch für
Nutzende im Ausland. Kalendertage und Uhrzeiten kommen nur aus `frontend/src/lib/zone.ts`
(`Intl.DateTimeFormat` mit `timeZone: 'Europe/Vienna'`), Formate nur aus `zonedFormat` in
`lib/time.ts`. Bei der Zeitumstellung gilt eine doppelte Uhrzeit als die frühere, eine fehlende
rückt vor (wie `new Date(…)`). ESLint sperrt in `src/` Getter, Setter und Konstruktoren in Ortszeit.
„Lokale Zeit“ in CLAUDE.md heißt damit: Zeit des MCI.

## Alternativen

| Alternative                         | Warum nicht                                                                                              |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Zeitzone des Geräts (alter Stand)   | Falsche Tage und Zeiten auf Laptops auf Reisen, Tablets mit falscher Zone, Rechnern im Ausland (INT-58). |
| Zeitbibliothek (Luxon, date-fns-tz) | Einschätzung: erprobte Umrechnung, aber eine neue Abhängigkeit; `Intl.DateTimeFormat` reicht.            |
| Zone als Einstellung pro Nutzer     | Einschätzung: Räume, Öffnungszeiten und Fristen gelten am MCI; eine andere Anzeige würde verwirren.      |

## Konsequenzen

- **Positiv:** Frontend und Backend rechnen dieselben Tage und Uhrzeiten, auch die Türanzeige auf
  einem falsch eingestellten Tablet. Vitest läuft jede Datei als Gerät in Los Angeles und in Tokio;
  in Gerätezeit gerechnet scheitern 144 (später 156) Tests.
- **Negativ:** Wer im Ausland ist, sieht Wiener Zeit (gewollt). Jede neue Zeitrechnung muss über
  `lib/zone.ts` laufen (ESLint meldet Verstöße); eigener Code statt Bibliothek heißt eigene Pflege.
  `npm test` dauert rund 65 statt 40 s. Safari, Firefox und echte Geräte in anderen Zonen sind
  nicht getestet; die Zeitumstellung am 25.10. ist nur in Tests gerechnet.
- **Umgesetzt (Branch von INT-46, nicht auf main):** `frontend/src/lib/zone.ts`, `lib/time.ts`,
  `eslint.config.js`, `vite.config.ts` (zwei Zonen), `playwright.config.ts` (`wien`,
  `los-angeles`). Im Backend steht die Zone an zwei Stellen fest (`booking/TimelineService.java`,
  `config/DemoDataSeeder.java`), kein Parameter.
- **Offen:** Im Team bestätigen; dann den Satz in CLAUDE.md („lokale Zeit“) präzisieren.

## Quellen

- Zustimmung: am 08.12.2026 zur Abgabe von Maksym bestätigt, das Team im Gruppenchat informiert;
  [SESSIONS.md](../../SESSIONS.md) 2026-12-08 · Maksym · INT-54
- [CLAUDE.md](../../CLAUDE.md) „Persistenz-Leitplanken (JPA)“; [SESSIONS.md](../../SESSIONS.md)
  2026-10-10 · Oleksandr · INT-20, 2026-10-16 · Julian · INT-46 (Bug INT-58; Gegenprüfung);
  [TASKS.md](../../TASKS.md) INT-20, INT-46; Linear
  [INT-58](https://linear.app/integratives-gesamtprojekt/issue/INT-58)
