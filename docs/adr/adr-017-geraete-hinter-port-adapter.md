# ADR-017: Geräte hinter Port/Adapter mit Soll- und Ist-Zustand

- **Status:** Angenommen (08.12.2026, zur Abgabe bestätigt, siehe „Quellen“)
- **Datum:** 26.10.2026
- **Story:** INT-37 (Umsetzung), INT-89 (KNX-Adapter)
- **Entschieden von:** vorgeschlagen von Oleksandr (Entwurf am 26.10. überarbeitet und bestätigt)

## Kontext

Laut CLAUDE.md steuert das System Tür, Licht und Lüftung nach dem Raumstatus, aber ohne eigene Hardware
(ADR-004): in DIGITAL-Räumen simuliert, später über einen echten Adapter. Für die Präsentation soll eine
Lampe über KNX schalten (INT-89): ein Raspberry Pi nimmt `POST /api/send` an und meldet den Zustand über
`GET /api/state`; eine Antwort kann bis zu 15 s dauern (Review des Entwurfs, 26.10.). Nur ein Raum und nur das Licht
hängen an KNX. Buchungsereignisse (`CheckedIn`, `BookingCompleted`, `BookingCancelled`) gibt es seit
INT-26/INT-31; eine Buchung, die einfach abläuft, löst keines aus (Freigabe-Job INT-30 fehlt noch).

## Entscheidung

Port `RoomDeviceController` (`unlockDoor`, `lockDoor`, `setLight`, `setVentilation`, `readState` als
`Optional`) im Package `devices`. `RoutingDeviceController` leitet einzelne Geräte einzelner Räume über
`DeviceRoute`-Beans an echte Adapter, alles andere an `SimulatedDeviceAdapter`. Die Tabelle
`room_device_state` hält pro Raum und Gerät Soll-Zustand, zuletzt bestätigt gesendeten Wert und
gemeldeten Zustand. Ereignisse wirken erst nach dem Commit und auf einem eigenen Thread; ein Abgleich-Job
(30 s, ShedLock) bestimmt den Soll-Zustand aus der Buchungslage, beendet den Lüftungsnachlauf
(`devices.ventilation-follow-up-minutes`) und sendet nur, was noch nicht bestätigt ist. Wiederholt wird
nur nach Fehler oder Timeout; ein abweichend gemeldeter Zustand wird angezeigt und geloggt, nicht erzwungen.

## Alternativen

| Alternative                                 | Warum nicht                                                                                   |
| ------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Adapter synchron im Check-in aufrufen       | Bis zu 15 s Wartezeit und eine blockierte DB-Verbindung pro Check-in.          |
| Bei jedem Job-Lauf den Soll-Zustand senden  | Alle 30 s ein POST an den Pi und ein Telegramm auf dem KNX-Bus, ohne dass sich etwas ändert.   |
| Zustand nur aus dem Ereignislog ableiten    | Keine Migration, aber Nachlauf und Wiederholung bräuchten aufwendige Abfragen (Einschätzung).  |
| Globaler Schalter `simulation` oder `knx`   | Nur ein Gerät eines Raums ist echt; der Rest muss gleichzeitig simuliert bleiben.              |
| Gemeldeten Zustand erzwingen (nachsenden)   | Ein Taster am Aktor oder ein Stand ohne Strom würde endlos überschrieben (Oleksandr, 26.10.).  |

## Konsequenzen

- **Positiv:** Buchungslogik kennt keine Hardware; ein Nuki- oder Salto-Adapter wäre eine `DeviceRoute`
  mit eigener `RoomDeviceController`-Klasse, z. B. „Tür aller Räume in MCI I über Nuki“. Fällt ein Gerät
  aus, holt der Job den Befehl nach; ein Neustart verliert nichts, weil der Soll-Zustand in der DB steht.
- **Negativ:** Bis zu 30 s Verzögerung, wenn eine Buchung ohne Ereignis endet; ein Thread für alle
  Geräte reicht für die Demo, bei vielen echten Räumen bräuchte es einen Thread pro Adapter (Einschätzung).
- **Umgesetzt:** `backend/src/main/java/at/mci/meetingroombooking/devices/` (`RoomDeviceController`,
  `RoutingDeviceController`, `SimulatedDeviceAdapter`, `DeviceService`, `DeviceReconcileJob`),
  `db/migration/V3__room_device_state.sql`, Endpunkte `GET /api/v1/rooms/{id}/devices`,
  `POST /api/v1/rooms/{id}/devices/ventilation`, `GET /api/v1/admin/devices/events`. Nachtrag 26.10.
  (INT-89): `KnxLightAdapter` als `DeviceRoute` für das Licht von `devices.knx.room-id`, `KnxStartupCheck`;
  der Abgleich steht höchstens einmal in der Warteschlange, abweichende Rückmeldungen werden neu gelesen.
- **Offen:** Test mit dem echten Pi (INT-92); `DoorSystemGateway` und Tür-Simulator (INT-35, INT-36);
  Ereignis `BookingReleased` aus INT-30 (der Job deckt die Freigabe bis dahin ab).

## Quellen

- Zustimmung: am 08.12.2026 zur Abgabe von Maksym bestätigt, das Team im Gruppenchat informiert;
  [SESSIONS.md](../../SESSIONS.md) 2026-12-08 · Maksym · INT-54
- [CLAUDE.md](../../CLAUDE.md), „Architektur“, „Zugangsarten pro Raum“, „Getroffene Entscheidungen“
  (KNX-Demo, Geräte: Soll-/Ist-Zustand)
- [ADR-004](adr-004-zugangsarten-hardwareunabhaengig.md); [TASKS.md](../../TASKS.md), INT-37 und INT-89
- Linear [INT-37](https://linear.app/integratives-gesamtprojekt/issue/INT-37),
  [INT-89](https://linear.app/integratives-gesamtprojekt/issue/INT-89)
