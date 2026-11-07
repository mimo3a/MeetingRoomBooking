# ADR-006: Netzwerk-Regel simuliert, reale Umsetzung über IP-Bereiche

- **Status:** Angenommen im Team (ob der Auftraggeber die Simulation akzeptiert, ist offen)
- **Datum:** 03.10.2026 (Teamabsprache laut SESSIONS.md; in CLAUDE.md seit 04.10.)
- **Story:** INT-29 (Pop-up und Mindestvorlauf), INT-24 (Prüfung beim Buchen)
- **Entschieden von:** Team (laut SESSIONS.md mit Josef abgestimmt); Klarstellung 21.10.: Julian

## Kontext

Der Auftraggeber möchte „unrealistische Kurzfristbuchungen verhindern“ (CLAUDE.md; in der
Projektidee steht das nicht): Wer nicht am MCI ist, soll keinen Raum ab sofort buchen, den er nicht
rechtzeitig erreicht.

## Entscheidung

- Im Projekt **simuliert**: Ein Pop-up beim App-Start (über ein Icon jederzeit änderbar, als
  „Simulation“ gekennzeichnet) fragt „Im MCI-Netz von Gebäude X“ oder „Nicht im MCI-Netz“. Im Netz
  des Gebäudes gilt Buchungsbeginn ab jetzt + Gehzeit des Raums, sonst (anderes Gebäude oder
  außerhalb) ab jetzt + `booking.min-lead-minutes-remote` (Standard 60).
- Laut INT-29 hält das Frontend die Auswahl im `sessionStorage` und schickt sie als Header
  `X-Simulated-Location` (`building:<id>` oder `remote`); das Backend rechnet den frühesten Start.
  So umgesetzt am 05.11.2026 (INT-29); das Feld `networkBuildingId` im Body aus INT-24 bleibt nur
  als veralteter Rückfall, wenn der Header fehlt.
- **Reale Umsetzung** (Ausblick im Bericht): Das Backend vergleicht die Anfrage-IP mit IP-Bereichen,
  die der Admin pro Gebäude hinterlegt.
- **Klarstellung 21.10.2026** (Julian): Standort „über das MCI-Intranet“, „sonst greift eine längere
  Sperre“. Ohne Wahl gilt also „nicht im MCI-Netz“ (kein `networkBuildingId`), „im Netz“ nur als
  gekennzeichnete Simulation; im Betrieb bestimmt allein das Backend das Netz, nie der Client
  (INT-27, INT-29).

## Alternativen

| Alternative                   | Warum nicht                                                                                         |
| ----------------------------- | --------------------------------------------------------------------------------------------------- |
| IP-Erkennung schon im Projekt | Einschätzung: IP-Bereiche des MCI liegen nicht vor; lokal kämen alle Anfragen aus einem Netz.       |
| WLAN-Name (SSID) prüfen       | Für Web-Apps nicht auslesbar; eduroam heißt überall gleich (CLAUDE.md).                             |
| Standort per GPS              | Indoor-GPS unzuverlässig (PDF S. 9); Standortpflicht passt nicht zu „kein Bewegungsprofil“ (S. 13). |
| Keine Regel                   | Widerspricht dem Wunsch des Auftraggebers.                                                          |

## Konsequenzen

- **Positiv:** Ohne Netzinfrastruktur vorführbar; der Vorlauf ist ein Parameter.
- **Negativ:** Die Simulation vertraut der Angabe; wer „im Netz“ wählt, umgeht die Regel. Real
  zählen mobile Daten als außerhalb, VPN als innerhalb; der Admin pflegt IP-Bereiche (CLAUDE.md).
- **Umgesetzt:** Parameter (`booking/BookingProperties.java`, `.env.example`); Prüfung beim Buchen
  (`BookingService.checkLeadTime`, INT-24) mit dem Standort aus dem Header `X-Simulated-Location`
  (`booking/SimulatedLocation`, fehlt er: `remote`; ungültig: 400) und einer Meldung mit frühester
  Uhrzeit und Grund (`booking/LeadTime`, INT-29). Im Frontend der Dialog „Standort“ mit dem Schild
  „Simulation“ nach dem Anmelden und über den Header, der Header an jeder Anfrage, die Zeile im
  Buchungsdialog und die Kennzeichnung „erst ab … buchbar“ in den Zeitplänen (INT-29, Branch von
  Julian, Stand 05.11.2026, noch nicht in `main`). **Noch nicht:** die reale Erkennung (Ausblick
  unten); das veraltete Feld `networkBuildingId` entfernen (TASKS.md, INT-29).
- **Offen:** Akzeptiert der Auftraggeber die Simulation? Seine Antwort ist nicht festgehalten
  (INT-49).

## Ausblick: reale Erkennung über IP-Bereiche

Für den Bericht (INT-52): Im Betrieb entfällt der Dialog. Das Backend vergleicht die Anfrage-IP mit
IP-Bereichen, die der Admin je Gebäude hinterlegt (etwa eine Tabelle `building_network` mit CIDR), und
setzt daraus denselben `SimulatedLocation`-Wert; Regel und Meldungen bleiben. Kein Wert vom Client
zählt, auch nicht der Header. Grenzen: eduroam heißt in allen Gebäuden (und an anderen Hochschulen)
gleich, und dahinter liegen meist dieselben Adressbereiche, die Erkennung kann also höchstens „im
MCI-Netz“ sagen, nicht das Gebäude, wenn das MCI die Bereiche nicht je Gebäude trennt; mobile Daten
zählen als außerhalb, auch wenn jemand vor der Tür steht; VPN zählt als innerhalb, auch von zu Hause.
Hinter einem Reverse Proxy kommt die echte Adresse aus `X-Forwarded-For`; das Backend darf diesen
Header nur von einem vertrauenswürdigen Proxy übernehmen (Spring `server.forward-headers-strategy`,
bekannte Proxy-Adressen), sonst kann jeder Client sein Netz vortäuschen. Einschätzung: Für den
Auftraggeber zählt, dass Kurzfristbuchungen von außen schwerer werden, nicht dass die Erkennung
vollkommen ist; der längere Vorlauf als Standard ist dabei die sichere Seite.

## Quellen

- [CLAUDE.md](../../CLAUDE.md) „Hauptszenario“ (Schritte 2 und 4), „Konfigurationsparameter“,
  „Getroffene Entscheidungen“, „Offene Fragen“, „Funktionsumfang“ (Ausblick); Analyse-PDF S. 9, 13
- [SESSIONS.md](../../SESSIONS.md) 2026-10-03 · Maksym, 2026-10-21 · Julian, 2026-11-05 · Julian;
  Linear [INT-29](https://linear.app/integratives-gesamtprojekt/issue/INT-29), INT-24, INT-27,
  INT-49
