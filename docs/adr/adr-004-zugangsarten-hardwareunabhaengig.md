# ADR-004: Drei Zugangsarten und Hardware-Unabhängigkeit

- **Status:** Angenommen
- **Datum:** 03.10.2026 (Teamabsprache laut SESSIONS.md; in CLAUDE.md seit 04.10.2026)
- **Story:** INT-10, INT-15, INT-17 (Zugangsart pro Raum); INT-35, INT-36, INT-37 (Zugang, Simulator, Geräte)
- **Entschieden von:** Team

## Kontext

Die Projektidee wünscht automatische Türen, Licht und Lüftung, eine Statusanzeige am Raum (z. B.
LED) und Anwesenheitserkennung per QR, NFC oder Bewegungssensor (Projektidee S. 2–3). Das MCI hat
digital ausgestattete Räume und Altbauten mit normalen Türen, z. B. MCI IV (CLAUDE.md,
„Leitgedanke“). Bewertet wird u. a. „Umsetzbarkeit/Kosten“ (PDF S. 2); Hardware ist der
Hauptkritikpunkt an Joan und Evoko (PDF S. 4–6).

## Entscheidung

Das System funktioniert ohne jede Hardware. Der Admin setzt pro Raum `access_type`: **DIGITAL**
(PIN am vorhandenen Türsystem, im Projekt simuliert), **KEYBOX** (Schlüsselbox mit Zahlencode,
außerhalb des Systems) oder **OPEN** (unversperrt). Die Buchungslogik ist für alle gleich; nur
Check-in-Quelle und Anzeigetext unterscheiden sich. Keine neue Türhardware; der Status steht in
der App (Türanzeige auf einem beliebigen Tablet optional, ADR-014).

## Kostenrechnung

| Größe | Wert                                                                               | Quelle                                                                      |
| ----- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| H     | 2.000–3.300 € je Altbau-Tür (E-Öffner, Schloss/Leser, Montage, Brandschutzabnahme) | CLAUDE.md; Abschätzung mit KI am 03.10. (SESSIONS.md), kein Angebot         |
| L     | Lizenz des Türsystems je Tür und Jahr                                              | **Annahme, mit Team klären** (CLAUDE.md nennt nur „plus Lizenz pro Jahr“)   |
| S     | Server: ca. 30 €/Monat; 20–40 €/Monat (2 vCPU, 4 GB)                               | CLAUDE.md; PDF S. 11                                                        |
| –     | Softwarelizenzen 0 € (alles Open Source)                                           | CLAUDE.md; PDF S. 11                                                        |
| B     | 50–150 € je Schlüsselbox                                                           | CLAUDE.md, „Zugangsarten pro Raum“                                          |
| n     | 30 Räume (Rechenbeispiel)                                                          | CLAUDE.md; echte Zahl der Meetingräume am MCI: **Annahme, mit Team klären** |
| k, t  | Räume mit Schlüsselbox; Räume mit Tablet als Türanzeige                            | **Annahme, mit Team klären**                                                |
| T, P  | Tablet mit Halterung; Personal für Betrieb und Pflege (beide Varianten)            | in keiner Quelle: **Annahme, mit Team klären**                              |

Formeln für J Jahre Betrieb (der Server fällt in beiden Varianten an, P ebenso):

- Türen nachrüsten: K_Tür(J) = 12·S·J + n·H + n·L·J
- Zugangsarten: K_Zugang(J) = 12·S·J + k·B + t·T

Rechenbeispiel mit n = 30, J = 1, S = 30 €, L = 0 (unbekannt, also Untergrenze der Türvariante),
k = 30 (ungünstigster Fall für uns: jeder Raum bekommt eine Box), t = 0:

- K_Tür = 360 € + 30 · (2.000–3.300 €) = **60.360–99.360 €**, dazu 30 · L pro Jahr
- K_Zugang = 360 € + 30 · (50–150 €) = **1.860–4.860 €**
- Unterschied im ersten Jahr: mindestens 60.360 € − 4.860 € = **55.500 €**, ohne Türlizenzen

CLAUDE.md rundet 30 · H auf 60.000–100.000 €. Zum Vergleich nennt das PDF für Skedda und Robin
bei 30 Räumen „mehrere tausend Euro pro Jahr“ (S. 11), ohne genaue Zahl.

## Alternativen

| Alternative                                   | Warum nicht                                                                                    |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Türhardware in allen Räumen nachrüsten        | 60.000–100.000 € bei 30 Räumen plus Lizenz (oben); am Tag 1 nicht in jedem Gebäude einsetzbar. |
| Displays oder LEDs an jeder Tür (Joan, Evoko) | Kosten pro Gerät plus Abo, Batterien, Halterungen, Geräte gehen offline (PDF S. 4–5).          |

## Konsequenzen

- **Positiv:** Am Tag 1 in jedem Gebäude einsetzbar; Rollout = Räume eintragen, Link verschicken;
  pro Raum aufrüstbar, wenn das MCI will.
- **Negativ:** Die App beweist keine Anwesenheit (ADR-005). Boxcode und PIN kennt die buchende
  Person und kann sie weitergeben; ob der Schlüssel zurückkommt, sieht das System nicht. Die
  automatische Gerätesteuerung der Projektidee gibt es nur simuliert und nur bei DIGITAL; das
  muss in der Präsentation begründet werden. Die Türkosten sind eine Abschätzung, kein Angebot.
- **Umgesetzt:** `V2__schema.sql` (`room.access_type` mit CHECK, `keybox_pin_encrypted` nur bei
  KEYBOX, `key_pickup_info`); `facility/AccessType.java`; Verwaltung
  `frontend/src/admin/RoomSheet.tsx`; Raumseite `frontend/src/rooms/RoomInfo.tsx`; Seed in
  `config/DemoDataSeeder.java`. Der Boxcode liegt bis INT-35 **unverschlüsselt** in der DB
  (`config/PlaceholderSecretCipher.java`).
- **Offen:** INT-35 (PIN, Verschlüsselung), INT-36 (Türsystem-Simulator), INT-37 (Geräte-Adapter);
  Länge des Boxcodes (CLAUDE.md, „Offene Fragen“); Türkosten vor dem Bericht mit einer Quelle belegen.

## Quellen

- [CLAUDE.md](../../CLAUDE.md), „Leitgedanke“, „Zugangsarten pro Raum“, „Getroffene
  Entscheidungen“ (Hardwareunabhängigkeit, Türsystem-Simulator, Statusanzeige nur in der App)
- `docs/Projekt_Idee_2026.pdf`, S. 2–3 (Hauptszenario Schritte 4–5, Automatische Steuerung,
  Visuelle Anzeige), S. 5 (offene Fragen 1 und 4)
- `docs/MCI_Raumbuchung_Analyse_und_Vorschlag.pdf`, S. 2, S. 4–6 (Joan, Muster, Ableitungen), S. 11
  (Kostenbetrachtung), S. 14 (Risiko „Auftraggeber besteht auf echter Hardware“)
- [SESSIONS.md](../../SESSIONS.md), 2026-10-03 · Maksym (Teamabsprache; „Kostenabschätzung
  Türhardware“ mit KI)
- [TASKS.md](../../TASKS.md), INT-10, INT-11, INT-15, INT-17; Linear
  [INT-35](https://linear.app/integratives-gesamtprojekt/issue/INT-35),
  [INT-36](https://linear.app/integratives-gesamtprojekt/issue/INT-36),
  [INT-37](https://linear.app/integratives-gesamtprojekt/issue/INT-37)
