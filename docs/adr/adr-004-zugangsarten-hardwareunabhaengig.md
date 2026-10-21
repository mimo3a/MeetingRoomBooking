# ADR-004: Drei Zugangsarten und Hardware-Unabhängigkeit

- **Status:** Angenommen (offen, Stand 21.10.: Zutritt im echten Betrieb, Vorschlag
  [ADR-016](adr-016-schluesselsafe-mit-pin.md))
- **Datum:** 03.10.2026 (Teamabsprache laut SESSIONS.md; in CLAUDE.md seit 04.10.)
- **Story:** INT-10, INT-15, INT-17 (Zugangsart pro Raum); INT-35, INT-36, INT-37
- **Entschieden von:** Team

## Kontext

Die Projektidee wünscht automatische Türen, Licht, Lüftung und eine Anzeige am Raum (S. 2–3). Das
MCI hat digitale Räume und Altbauten mit normalen Türen, z. B. MCI IV (CLAUDE.md). Bewertet wird
„Umsetzbarkeit/Kosten“ (PDF S. 2); Hardware ist der Hauptkritikpunkt an Joan und Evoko (S. 6).

## Entscheidung

Das System funktioniert ohne jede Hardware. Der Admin setzt pro Raum `access_type`: **DIGITAL** (PIN
am vorhandenen Türsystem, im Projekt simuliert), **KEYBOX** (Schlüsselbox mit Zahlencode) oder
**OPEN** (unversperrt). Die Buchungslogik ist für alle gleich, nur Check-in-Quelle und Anzeigetext
unterscheiden sich; der Status steht in der App (Tablet optional, ADR-014).

## Kostenrechnung

Werte: **H** = 2.000–3.300 € Nachrüstung je Altbau-Tür (E-Öffner, Schloss/Leser, Montage,
Brandschutzabnahme; CLAUDE.md nach einer KI-Abschätzung vom 03.10., kein Angebot); **L** = Lizenz
des Türsystems je Tür und Jahr (**Annahme, mit Team klären**); **S** = Server ca. 30 €/Monat,
Software 0 € (CLAUDE.md; PDF S. 11: 20–40 €); **B** = 50–150 € je Schlüsselbox (CLAUDE.md);
**n** = 30 Räume (Beispiel in CLAUDE.md, echte Zahl offen), davon **k** mit Box und **t** mit Tablet
zu je **T** (**Annahme**); Personal: keine Quelle.

Für J Jahre: K_Tür = 12·S·J + n·H + n·L·J; K_Zugang = 12·S·J + k·B + t·T. Mit J = 1, L = 0
(Untergrenze), k = 30 (ungünstigster Fall) und t = 0:
K_Tür = 360 € + 30 · (2.000–3.300 €) = **60.360–99.360 €** plus 30 · L;
K_Zugang = 360 € + 30 · (50–150 €) = **1.860–4.860 €**. Unterschied im ersten Jahr mindestens
**55.500 €**.

## Alternativen

| Alternative                       | Warum nicht                                                          |
| --------------------------------- | -------------------------------------------------------------------- |
| Türhardware überall nachrüsten    | Rund 60.000–100.000 € plus Lizenz (oben); nicht am Tag 1 einsetzbar. |
| Nur Räume mit digitalem Türsystem | Altbauten wie MCI IV blieben draußen (CLAUDE.md, „Leitgedanke“).     |
| Display oder LED an jeder Tür     | Status am Raum, aber Geräte, Abo, Batterien, Ausfälle (PDF S. 4–5).  |

## Konsequenzen

- **Positiv:** Am Tag 1 in jedem Gebäude einsetzbar; Rollout = Räume eintragen, Link verschicken.
- **Negativ:** Keine Anwesenheitsprüfung (ADR-005). PIN und Boxcode lassen sich weitergeben; ob der
  Schlüssel zurückkommt, sieht das System nicht. Gerätesteuerung nur simuliert und nur bei DIGITAL.
- **Umgesetzt:** `V2__schema.sql` (`access_type`), `facility/AccessType.java`; der Boxcode liegt bis
  INT-35 **unverschlüsselt** in der DB (`config/PlaceholderSecretCipher.java`).
- **Offen:** INT-35 bis INT-37; Länge des Boxcodes; Türkosten vor dem Bericht belegen.

## Quellen

- [CLAUDE.md](../../CLAUDE.md) „Leitgedanke“, „Zugangsarten pro Raum“, „Getroffene Entscheidungen“;
  Projektidee S. 2–3; Analyse-PDF S. 2, 4–6, 11; [SESSIONS.md](../../SESSIONS.md) 2026-10-03
