# ADR-006: Netzwerk-Regel simuliert, reale Umsetzung über IP-Bereiche

- **Status:** Angenommen im Team (ob der Auftraggeber die Simulation akzeptiert, ist offen)
- **Datum:** 03.10.2026 (Teamabsprache laut SESSIONS.md; in CLAUDE.md seit 04.10.)
- **Story:** INT-29 (Pop-up und Mindestvorlauf), INT-24 (Prüfung beim Buchen)
- **Entschieden von:** Team (laut SESSIONS.md mit Josef abgestimmt)

## Kontext

Der Auftraggeber möchte „unrealistische Kurzfristbuchungen verhindern“ (CLAUDE.md; in der
Projektidee steht das nicht): Wer nicht am MCI ist, soll keinen Raum ab sofort buchen, den er nicht
rechtzeitig erreicht. Eine Web-App kann den WLAN-Namen nicht auslesen, und eduroam heißt überall
gleich (CLAUDE.md).

## Entscheidung

- Im Projekt **simuliert**: Ein Pop-up beim App-Start (über ein Icon jederzeit änderbar, als
  „Simulation“ gekennzeichnet) fragt „Im MCI-Netz von Gebäude X“ oder „Nicht im MCI-Netz“. Im Netz
  des Gebäudes gilt Buchungsbeginn ab jetzt + Gehzeit des Raums, sonst (anderes Gebäude oder
  außerhalb) ab jetzt + `booking.min-lead-minutes-remote` (Standard 60).
- Laut INT-29 hält das Frontend die Auswahl im `sessionStorage` und schickt sie als Header
  `X-Simulated-Location`; das Backend rechnet den frühesten Start.
- **Reale Umsetzung** (Ausblick im Bericht): Das Backend vergleicht die Anfrage-IP mit IP-Bereichen,
  die der Admin pro Gebäude hinterlegt.

## Alternativen

| Alternative                   | Warum nicht                                                                                         |
| ----------------------------- | --------------------------------------------------------------------------------------------------- |
| IP-Erkennung schon im Projekt | Einschätzung: IP-Bereiche des MCI liegen nicht vor; lokal kämen alle Anfragen aus einem Netz.       |
| WLAN-Name (SSID) prüfen       | Für Web-Apps nicht auslesbar; eduroam heißt überall gleich (CLAUDE.md).                             |
| Standort per GPS              | Indoor-GPS unzuverlässig (PDF S. 9); Standortpflicht passt nicht zu „kein Bewegungsprofil“ (S. 13). |
| Keine Regel                   | Widerspricht dem Wunsch des Auftraggebers.                                                          |

## Konsequenzen

- **Positiv:** Ohne Netzinfrastruktur vorführbar; der Vorlauf ist ein Parameter.
- **Negativ:** Die Simulation vertraut der Angabe; wer „im Netz“ wählt, umgeht die Regel. Auch die
  reale Variante hat Grenzen: mobile Daten zählen als außerhalb, VPN als innerhalb, und der Admin
  muss IP-Bereiche pflegen (CLAUDE.md).
- **Umgesetzt:** Nur der Parameter (`booking/BookingProperties.java`, `.env.example`). **Noch
  nicht:** Pop-up, Header und Berechnung (INT-29, Todo), Prüfung beim Buchen (INT-24).
- **Offen:** Akzeptiert der Auftraggeber die Simulation? (CLAUDE.md, „Offene Fragen“; vom 14.10. ist
  keine Antwort festgehalten, INT-49.)

## Quellen

- [CLAUDE.md](../../CLAUDE.md) „Hauptszenario“ (Schritte 2 und 4), „Konfigurationsparameter“,
  „Getroffene Entscheidungen“, „Offene Fragen“, „Funktionsumfang“ (Ausblick); Analyse-PDF S. 9, 13
- [SESSIONS.md](../../SESSIONS.md) 2026-10-03 · Maksym; Linear
  [INT-29](https://linear.app/integratives-gesamtprojekt/issue/INT-29), INT-24, INT-49
