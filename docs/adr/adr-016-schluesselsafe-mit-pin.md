# ADR-016: Zutritt über Schlüsselsafe mit PIN

- **Status:** Angenommen (28.10.2026): ein PIN pro Raum, vom Admin gepflegt (siehe „Entscheidung“)
- **Datum:** 21.10.2026 (Vorschlag von Julian, SESSIONS.md), angenommen 28.10.2026
- **Story:** INT-35 (Zugangsinfo je Zugangsart); berührt INT-24, INT-26, INT-27
- **Entschieden von:** Josef (INT-35, 28.10.2026); vorgeschlagen von Julian

## Kontext

ADR-004 legt KEYBOX fest: Schlüsselbox mit Zahlencode, Code in der App bei der Buchung. Gespeichert
ist ein Code pro Raum (`room.keybox_pin_encrypted`, `V2__schema.sql`); Josefs `GET /bookings/me`
(INT-26) liefert ihn, solange die Buchung aktiv ist. `POST /bookings` (INT-24) antwortet bewusst
ohne Zutrittsinfo: Wie der Zutritt im echten Betrieb funktioniert, muss das Team laut Julian
(21.10.) noch durchdenken.

## Vorschlag

Vor dem jeweiligen Raum hängt ein Schlüsselsafe mit PIN (bei DIGITAL wohl unnötig, Einschätzung);
nur die buchende Person sieht den PIN in der App (CLAUDE.md, „Getroffene Entscheidungen“). Das ist
KEYBOX aus ADR-004, mit dem Safe direkt am Raum statt an einem Abholort. Offen ist, wie lange ein
PIN gilt:

- **Ein PIN pro Raum:** Ein mechanischer Safe reicht (50–150 €, CLAUDE.md), kein Strom und kein Netz
  am Raum; so steht es schon im Schema und in INT-26. Aber wer einmal gebucht hat, kennt den PIN
  weiter; der Admin muss ihn regelmäßig am Safe und in der App ändern (Einschätzung).
- **Ein PIN pro Buchung:** Er gilt nur für die Buchung, Weitergeben schadet weniger. Braucht aber
  einen elektronischen Safe mit zeitlich begrenzten Codes (Einschätzung: teurer, Batterien, Bindung
  an einen Anbieter; keine Preise geprüft) und den PIN an der Buchung wie `door_pin_encrypted` bei
  DIGITAL.

## Entscheidung (28.10.2026, Josef, INT-35)

**Ein PIN pro Raum.** Eine komplett analoge Schlüsselbox lässt sich nicht pro Buchung umstellen, sonst
müsste zwischen zwei Buchungen jemand vorbeikommen. Der Admin hinterlegt in der Raumverwaltung den
Code, der gerade an der Box eingestellt ist (genau 4 Ziffern). Stellt er die Box von Zeit zu Zeit um,
trägt er den neuen Code dort ein. Das System erzeugt bei KEYBOX keinen Code und kann ihn nicht ungültig
machen; es zeigt ihn nur der buchenden Person, solange ihre Buchung aktiv ist. Ein PIN pro Buchung
bleibt der Zugangsart DIGITAL vorbehalten (Türsystem, `DoorSystemGateway`). Gespeichert wird der
Boxcode mit AES-256-GCM verschlüsselt (CLAUDE.md, „Getroffene Entscheidungen“).

## Alternativen

| Alternative               | Warum (noch) nicht                                                               |
| ------------------------- | -------------------------------------------------------------------------------- |
| Türsystem an jeder Tür    | Rund 60.000–100.000 € für 30 Türen plus Lizenz (ADR-004).                        |
| Zentrale Schlüsselausgabe | Wege und Öffnungszeiten der Ausgabe (Einschätzung); geht schon per Abholhinweis. |
| Raum unversperrt (OPEN)   | Gibt es schon; für Räume mit Technik vermutlich nicht gewünscht (Einschätzung).  |

## Konsequenzen

- **Positiv:** Keine Türhardware, also auch in Altbauten wie MCI IV möglich (CLAUDE.md,
  „Leitgedanke“); der Zutritt bleibt an die Buchung gebunden.
- **Negativ:** Ein PIN lässt sich weitergeben, und ob der Schlüssel zurückkommt, sieht das System
  nicht (ADR-004). Safes montieren, PINs pflegen; ein PIN pro Buchung bringt doch Hardware ins
  Spiel.
- **Umgesetzt (INT-35):** Boxcode pro Raum (`room.keybox_pin_encrypted`, AES-GCM), gepflegt im
  Raumformular der Verwaltung, ausgegeben in `GET /bookings/me` und `GET /bookings/{id}`
  (`booking/BookingListService.java`), solange die Buchung aktiv ist; `POST /bookings` bleibt ohne Zutritt.
- **Offen:** Ob vor jedem Raum ein Safe hängt, entscheidet das MCI pro Raum (Zugangsart KEYBOX). Wann
  der Admin den Code wechselt, regelt das System nicht (Vorschlag fürs Manual: regelmäßig und nach
  Verdacht auf Weitergabe).

## Quellen

- Julian, Sitzung 21.10.2026 ([SESSIONS.md](../../SESSIONS.md), Eintrag 2026-10-21 · Julian ·
  INT-54); [ADR-004](adr-004-zugangsarten-hardwareunabhaengig.md)
- [CLAUDE.md](../../CLAUDE.md) „Leitgedanke“, „Zugangsarten pro Raum“, „Datenmodell“, „Getroffene
  Entscheidungen“, „Funktionsumfang“; Code: `backend/src/main/resources/db/migration/V2__schema.sql`
