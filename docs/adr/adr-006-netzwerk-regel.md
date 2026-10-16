# ADR-006: Netzwerk-Regel simuliert, reale Umsetzung über IP-Bereiche

- **Status:** Angenommen im Team (ob der Auftraggeber die Simulation akzeptiert, ist offen)
- **Datum:** 03.10.2026 (Teamabsprache laut SESSIONS.md; in CLAUDE.md seit 04.10.2026)
- **Story:** INT-29 (Pop-up und Mindestvorlauf), INT-24 (Prüfung beim Buchen)
- **Entschieden von:** Team (mit Josef abgestimmt laut SESSIONS.md)

## Kontext

Der Auftraggeber möchte „unrealistische Kurzfristbuchungen verhindern“ (CLAUDE.md): Wer nicht am
MCI ist, soll keinen Raum ab sofort buchen, den er gar nicht rechtzeitig erreicht. Eine Web-App kann den Namen des WLANs
nicht auslesen, und eduroam heißt überall gleich; mobile Daten zählen als „außerhalb“, ein VPN als
„innerhalb“ (CLAUDE.md, „Getroffene Entscheidungen“).

## Entscheidung

- Im Projekt **simuliert**: Ein Pop-up beim App-Start fragt „Im MCI-Netz von Gebäude X“ oder
  „Nicht im MCI-Netz“ (jederzeit änderbar, als Simulation gekennzeichnet). Im Netz gilt
  Buchungsbeginn ab jetzt + Gehzeit des Raums, außerhalb ab jetzt + `booking.min-lead-minutes-remote`
  (Standard 60).
- Laut INT-29 hält das Frontend die Auswahl im `sessionStorage` und schickt sie als Header
  `X-Simulated-Location`; das Backend rechnet den frühesten Start.
- **Reale Umsetzung** (Ausblick im Bericht): Das Backend vergleicht die Anfrage-IP mit IP-Bereichen,
  die der Admin pro Gebäude hinterlegt.

## Alternativen

| Alternative                   | Warum nicht                                                                                                                                     |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| IP-Erkennung schon im Projekt | Einschätzung: Die IP-Bereiche des MCI liegen dem Team nicht vor, lokal und in Docker kämen alle Anfragen aus demselben Netz; nicht vorführbar.  |
| WLAN-Name (SSID) prüfen       | Für Web-Apps nicht auslesbar; eduroam heißt überall gleich (CLAUDE.md).                                                                         |
| Standort per GPS              | Indoor-GPS ist unzuverlässig (PDF S. 9, dort zur Gehzeit); Standort als Pflicht passt nicht zu „kein Bewegungsprofil“ (PDF S. 13, Datenschutz). |
| Keine Regel                   | Widerspricht dem Wunsch des Auftraggebers.                                                                                                      |

## Konsequenzen

- **Positiv:** Ohne Netzinfrastruktur vorführbar; die Regel ist ein Parameter und lässt sich
  abschalten bzw. anpassen; der Weg zur echten Umsetzung ist beschrieben.
- **Negativ:** Die Simulation vertraut der Angabe; wer „im Netz“ wählt, umgeht die Regel. Auch die
  reale Variante hat Grenzen: mobile Daten gelten als außerhalb, VPN als innerhalb, und der Admin
  muss IP-Bereiche pflegen.
- **Umgesetzt:** Nur der Parameter: `booking.min-lead-minutes-remote` in
  `backend/src/main/resources/application.yml`, `booking/BookingProperties.java` und
  `.env.example` (auskommentiert). **Noch nicht umgesetzt:** Pop-up, Header und Berechnung (INT-29, Todo), Prüfung
  beim Buchen (INT-24).
- **Offen:** Akzeptiert der Auftraggeber die simulierte Form? (CLAUDE.md, „Offene Fragen“; ein
  Ergebnis vom Termin am 14.10. ist nicht festgehalten.)

## Quellen

- [CLAUDE.md](../../CLAUDE.md), „Hauptszenario“ Schritte 2 und 4, „Konfigurationsparameter“,
  „Getroffene Entscheidungen“ (Netzwerk-Regel simuliert), „Offene Fragen“, „Funktionsumfang“
  (Ausblick: IP-basierte Netzwerk-Erkennung)
- `docs/MCI_Raumbuchung_Analyse_und_Vorschlag.pdf`, S. 9 (Erreichbarkeit, Indoor-GPS)
- [SESSIONS.md](../../SESSIONS.md), 2026-10-03 · Maksym („Netzwerk-Regel als Pop-up-Simulation“,
  „Netzwerk-Regel mit Josef abgestimmt“)
- Linear [INT-29](https://linear.app/integratives-gesamtprojekt/issue/INT-29),
  [INT-24](https://linear.app/integratives-gesamtprojekt/issue/INT-24)
