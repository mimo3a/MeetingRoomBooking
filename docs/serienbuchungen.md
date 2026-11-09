# Serienbuchungen: Vertrag, Regeln und Plan (INT-93, INT-94)

Entwurf vom 08.11.2026 (Julian mit KI), Status „Vorgeschlagen“ wie
[ADR-020](adr/adr-020-serienbuchungen.md). Backend (INT-93) und Frontend (INT-94) bauen parallel
gegen diese Datei; was hier steht, gilt gleich für das Backend, beide Ersatz-Backends
(`frontend/e2e/fake-api/`, `frontend/src/test/`) und die Oberfläche. Die Regeln stehen zusätzlich
als gemeinsame Fälle in `backend/src/test/resources/booking/series-cases.json`, die das Backend und
beide Ersatz-Backends prüfen (wie `alternatives-cases.json` aus INT-25).

Wer etwas am Vertrag ändert, ändert es zuerst hier und in den Fällen, dann im Code. Nach der
Umsetzung ist Swagger (`/swagger-ui`) die lebende Doku; diese Datei bleibt als Entwurf mit
Begründung stehen. Vorgaben aus Linear sind als solche genannt, alles andere ist ein Vorschlag der
KI und steht unter „Achtung: Annahmen der KI“ in `TASKS.md` (INT-93, INT-94).

## 1. Begriffe

- **Serie:** ein Plan aus Raum, Person, erstem Termin (Beginn und Ende), Rhythmus und Enddatum, dazu
  die gebuchten Termine. Tabelle `booking_series`.
- **Termin:** ein Tag des Plans. **Gebucht** heißt: eine ganz normale Buchung mit
  `booking.series_id`. **Übersprungen** heißt: beim Anlegen nicht frei, es gibt keine Zeile in
  `booking`; der Termin ergibt sich aus dem Plan.
- **Nummer:** Stelle des Termins im Plan, ab 1 („Termin 3 von 16“). Übersprungene zählen mit.
- **Entschiedener Termin:** gebucht und mit Status `RELEASED` (kein Check-in), `CHECKED_IN` oder
  `COMPLETED`, oder mit Check-in und danach storniert (`checked_in_at` gesetzt). `CANCELLED` ohne
  Check-in und übersprungene sind nicht entschieden.

## 2. Regeln

### 2.1 Wer darf was

| Wer                     | Vorschau, Anlegen   | Serie lesen, Termine stornieren | Einzelnen Termin stornieren |
| ----------------------- | ------------------- | ------------------------------- | --------------------------- |
| USER, ADMIN             | ja (für sich)       | eigene                          | eigene (`DELETE /bookings`) |
| ADMIN                   | –                   | jede Serie                      | jeden Termin                |
| STUDENT                 | 403 (Linear INT-93) | eigene (falls Rolle geändert)   | eigene                      |
| Konto inaktiv, gelöscht | 401                 | 401                             | 401                         |

Die Rolle kommt wie beim Buchen aus der Datenbank, nicht aus dem Token (`BookingService.create`).
Eine Person, die später zur Studentin wird (INT-14), behält ihre Serie, kann sie lesen und
stornieren, aber keine neue anlegen (wie das Student-Flag: bestehende Buchungen bleiben gültig).
Admins legen Serien nur für sich selbst an; eine Serie für eine andere Person gibt es nicht.

### 2.2 Der Plan

- Rhythmus (Linear): `WEEKLY` (jede Woche) oder `BIWEEKLY` (alle 2 Wochen), am Wochentag des ersten
  Termins.
- Erster Termin: `start` und `end` aus der Anfrage. Alle Termine haben dieselbe **Wanduhrzeit in
  Wien** und dieselbe Dauer: Termin k beginnt am Tag `ersterTag + k × 7 × Schritt` (Schritt 1
  bzw. 2) um die Uhrzeit des ersten Termins in Europe/Vienna, Ende = Beginn + (end − start). Über
  die Zeitumstellung bleibt 10:00 also 10:00 (Herbst: 08:00Z, danach 09:00Z; Frühling umgekehrt).
  Eine Uhrzeit, die es an dem Tag doppelt gibt, gilt die frühere; eine, die es nicht gibt (02:30 am
  letzten Sonntag im März), rückt um die Umstellung vor, wie `ZonedDateTime.of` und
  `time.cjs`/`zone.ts`. Solche Termine scheitern ohnehin an der Öffnungszeit.
- `until` (Enddatum) ist ein Kalendertag in Wien, **einschließlich**: Ein Termin an diesem Tag
  gehört dazu.
- „Höchstens 16 Wochen ab dem ersten Termin“ (Linear, Parameter `booking.series-max-weeks`, Standard
  16): Die 16 Wochen sind 112 Tage, der erste Tag zählt mit. Das Enddatum liegt also spätestens am
  Tag `ersterTag + 7 × seriesMaxWeeks − 1` (bei einem Dienstag der Montag 16 Wochen später).
  Wöchentlich sind das höchstens 16 Termine, alle 2 Wochen höchstens 8.
- Eine Serie hat mindestens 2 Termine (Vorschlag: ein Termin ist eine normale Buchung).
- Die Tage rechnen mit dem Wiener Kalendertag, nie mit dem UTC-Tag (00:30 in Wien ist 23:30Z am
  Vortag; Fall in `series-cases.json`).

### 2.3 Prüfung der Anfrage (400, die ganze Serie)

Reihenfolge wie in `BookingController`/`BookingService.create`; jeweils der erste Verstoß, als 400
mit `errors` am Feld (`InvalidFieldException`):

1. Bean Validation des Bodys, alle Felder auf einmal: `roomId` „Raum fehlt.“, `start` „Beginn
   fehlt.“, `end` „Ende fehlt.“, `rhythm` „Rhythmus fehlt.“, `until` „Enddatum fehlt.“. Unlesbares
   JSON, ein unbekannter Rhythmus oder ein unlesbares Datum: 400 „Failed to read request“ ohne
   `errors` (Spring, wie bei `POST /bookings`).
2. Header `X-Simulated-Location` wie bei `POST /bookings` (`SimulatedLocation.parse`, 400 an
   `errors["X-Simulated-Location"]`; fehlt er, gilt `remote`).
3. Form des ersten Termins (`BookingRules.shapeViolation`): `end` „Ende muss nach dem Beginn
   liegen.“, `start` „Beginn muss auf einer vollen Viertelstunde liegen.“, `end` „Eine Buchung
   dauert höchstens 240 Minuten.“ Danach nur für Serien: `end` „Ende muss auf einer vollen Minute
   liegen.“ (ohne Sekunden und Bruchteile; die Serie speichert die Dauer in Minuten, sonst stimmten
   der gespeicherte Plan und die gebuchten Termine nicht überein; ergänzt in der Prüfung am 08.11.,
   `POST /bookings` bleibt, wie es ist).
4. `start` „Der erste Termin liegt in der Vergangenheit.“, wenn `start` vor jetzt liegt (gleich
   jetzt ist erlaubt).
5. `start` „Höchstens 30 Tage im Voraus buchbar.“, wenn der **erste** Termin weiter als
   `booking.max-advance-days` voraus liegt (derselbe Text wie `BookingRules.timesViolation`). Nur
   die folgenden Termine dürfen darüber hinaus (Linear: „Serien dürfen damit über
   booking.max-advance-days hinausgehen“; Vorschlag: der erste nicht).
6. `until` „Das Enddatum liegt vor dem ersten Termin.“
7. `until` „Eine Serie läuft höchstens 16 Wochen ab dem ersten Termin, also bis spätestens
   Montag, 1. März 2027.“ Der Tag ist das späteste Enddatum aus 2.2, im Backend mit dem Muster
   `EEEE, d. MMMM yyyy` und Locale `de-AT` („Jänner“), in den Ersatz-Backends mit
   `Intl.DateTimeFormat('de-AT')` und `weekday: 'long'`, `day: 'numeric'`, `month: 'long'`,
   `year: 'numeric'` (gleiche Ausgabe, geprüft mit Java 21 und Node 22).
8. `until` „Bis zu diesem Enddatum gibt es nur einen Termin. Eine Serie hat mindestens zwei.“
9. Konto aktiv (sonst 401 „Konto nicht gefunden.“), Rolle STUDENT: 403 „Serienbuchungen sind für
   Studierende nicht möglich.“
10. Raum aktiv in aktivem Gebäude: sonst 404 „Raum {id} existiert nicht.“ (wie `POST /bookings`).

Die Schritte 3 bis 8 laufen ohne Datenbank und stehen in den gemeinsamen Fällen.

### 2.4 Prüfung je Termin (Status und Grund)

Jeder Termin des Plans bekommt einen Status. Geprüft wird in der Reihenfolge von
`BookingService.create` (erste zutreffende Regel gewinnt), mit denselben Texten wie dort:

| Schritt | Regel                                                                                           | `status`       | `reason`        | `message` (genau so)                                                                                        |
| ------- | ----------------------------------------------------------------------------------------------- | -------------- | --------------- | ----------------------------------------------------------------------------------------------------------- |
| 1       | Mindestvorlauf vom Standort (`LeadTime.allows`); greift nur beim ersten Termin                  | `NOT_POSSIBLE` | `LEAD_TIME`     | `LeadTime.message(now, start)`, z. B. „Nicht im MCI-Netz frühestens ab 10:30 buchbar (60 Minuten Vorlauf).“ |
| 2a      | Keine Öffnungszeit am Wochentag (Raum vor Gebäude)                                              | `NOT_POSSIBLE` | `CLOSED`        | „Der Raum ist an diesem Tag geschlossen.“                                                                   |
| 2b      | Nicht ganz in der Öffnungszeit (`BookingRules.withinOpeningHours`)                              | `NOT_POSSIBLE` | `OPENING_HOURS` | `BookingRules.openingHoursMessage`, z. B. „Der Raum ist an diesem Tag von 07:00 bis 18:00 Uhr geöffnet.“    |
| 3       | Paralleles Limit pro Zeitpunkt (`BookingRules.underLimit` mit den aktiven Buchungen der Person) | `NOT_POSSIBLE` | `LIMIT_REACHED` | `BookingRules.limitMessage()`: „In diesem Zeitraum sind höchstens 2 Buchungen gleichzeitig möglich.“        |
| 4       | Raum gehalten (CHECKED_IN oder RESERVED mit laufender Frist, Überschneidung wie der Constraint) | `TAKEN`        | `ROOM_TAKEN`    | „Der Raum ist in diesem Zeitraum bereits gebucht.“                                                          |
| –       | sonst                                                                                           | `FREE`         | –               | –                                                                                                           |

- Linear nennt die drei Werte „frei/belegt/unzulässig“, INT-94 „frei / belegt / nicht möglich“. Die
  Oberfläche sagt „Frei“, „Belegt“, „Nicht möglich“.
- `LIMIT_REACHED` ist „nicht möglich“, nicht „belegt“: Der Raum wäre frei, die Person hat zu dieser
  Zeit schon genug Buchungen. Wie bei `POST /bookings` geht das Limit vor „belegt“.
- Das Limit zählt die aktiven Buchungen der Person zum Zeitpunkt des Termins, beim Anlegen auch die
  schon angelegten Termine derselben Serie (sie liegen eine Woche auseinander und überschneiden sich
  nie; die Abfrage ist trotzdem dieselbe wie bei `POST /bookings`).
- Öffnungszeit, Raum und Student-Flag sind für alle Termine gleich (gleicher Wochentag, ein Raum).
  Das Student-Flag (`BookingRules.mayBook`) gilt je Termin, greift aber nie, weil Students vorher
  403 bekommen; es gibt dafür keinen Grund.
- Die 30 Tage gelten je Termin nicht (Schritt 5 in 2.3 prüft nur den ersten).
- Abgelaufene Reservierungen (RESERVED mit `checkin_deadline <= now`) halten den Raum nicht, wie in
  der Statusberechnung; beim Anlegen gibt das Backend sie vorher frei
  (`BookingReleaseService.releaseExpiredOverlapping`, wie `POST /bookings`).

### 2.5 Alternativvorschläge je Termin

- Nur für `TAKEN` (`ROOM_TAKEN`) und `NOT_POSSIBLE` mit `LIMIT_REACHED`, wie die 409 von
  `POST /bookings` (INT-25). Für `LEAD_TIME`, `CLOSED`, `OPENING_HOURS` keine.
- Dieselbe Auswahl wie INT-25 (`AlternativeSelection`, Form `BookingAlternatives` mit `sameRoom`,
  `otherRooms`, `largerRooms`), aber **höchstens 1 je Gruppe** statt 3, damit die Vorschau klein
  bleibt (16 Termine × 3 statt × 9). Bei `LIMIT_REACHED` sind `otherRooms` und `largerRooms` leer.
- Die 30 Tage gelten für diese Vorschläge nicht: Sie liegen am Tag des Termins und damit im
  Serienfenster. Alle anderen Regeln wie in INT-25 (Öffnungszeit, aktive Räume, Student-Flag,
  Limit, Mindestvorlauf vom Standort mit der Gehzeit des jeweiligen Raums).
- Nur in der Vorschau, nicht in der Antwort des Anlegens und nicht in der 409. Scheitert die Suche,
  fehlt `alternatives` an diesem Termin (wie die 409 von `POST /bookings`); die Vorschau scheitert
  deshalb nicht.
- Die Vorschläge sind ein Hinweis: Das Anlegen bucht sie nicht, sie gehören nicht zur Serie. Wer
  einen will, bucht ihn einzeln über den normalen Dialog (Vorschlag, siehe Annahmen).

### 2.6 Anlegen

- Das Backend prüft beim Anlegen alles neu (2.3, 2.4) und bucht **genau die Termine, die jetzt
  frei sind**. Ein Termin, der zwischen Vorschau und Anlegen belegt wurde, wird übersprungen und in
  `skipped` genannt; die Serie scheitert daran nie (Linear). Wurde einer frei, wird er gebucht.
- Ist beim Anlegen kein Termin frei: 409 `SERIES_NOTHING_FREE`, es entsteht keine Serie.
- **Eine Transaktion** für die ganze Serie, in dieser Reihenfolge (Person → Raum wie überall, Bug
  INT-95):
  1. `users.findByIdForUpdate(userId)` (Sperre auf der Person, wartet auf gleichzeitige Buchungen
     derselben Person),
  2. `RoomBookingLock.lock(roomId)` (einmal, ein Raum für alle Termine),
  3. `rooms.findAccessTypeById(roomId)` nach der Sperre (INT-96: entscheidet, ob jeder Termin einen
     eigenen Tür-PIN bekommt),
  4. Zeile in `booking_series` (Status `ACTIVE`),
  5. je Termin: Prüfung 2.4 gegen den Stand in der Transaktion (Limit mit `findActiveSlotsOfUser`,
     belegt mit einer Abfrage der Buchungen, die den Raum halten),
     `releaseExpiredOverlapping` wie `create`, bei `FREE` neue `Booking` mit `series`,
     `checkin_deadline` = Beginn + `checkin-window-minutes`, bei DIGITAL `DoorPins.assign`,
     `saveAndFlush`, Ereignis `BookingCreated` (Türsystem, Status, Geräte wie bei jeder Buchung),
  6. kein Termin gebucht: Rollback, 409.
- Unter der Sperre von Person und Raum legt niemand sonst eine Buchung in diesem Raum an
  (`BookingService.create`, Serien und der Wechsel der Zugangsart nehmen dieselbe Sperre). Die
  Prüfung „belegt“ vor dem Einfügen ist deshalb sicher; der Exclusion Constraint bleibt das Netz.
  Verletzt ein Termin ihn trotzdem (eine Buchung an der Sperre vorbei), scheitert das Anlegen ganz
  mit 409 `ROOM_TAKEN` ohne Vorschläge, und nichts ist gespeichert; nach der Verletzung ist die
  Transaktion in PostgreSQL ohnehin abgebrochen. Keine Savepoints je Termin: Nach einer Ausnahme
  beim `flush` ist die Hibernate-Sitzung laut Doku nicht mehr verlässlich.
- **Doppelklick, zweiter Versuch:** Die Oberfläche sendet nur einmal (Sperre wie im Buchungsdialog).
  Kommt eine zweite gleiche Anfrage trotzdem an, wartet sie an der Sperre der Person, sieht danach
  jeden Termin als belegt (die eigenen) und bekommt 409 `SERIES_NOTHING_FREE`; es entsteht keine
  zweite Serie. Ein Idempotenz-Schlüssel ist nicht nötig (Vorschlag).
- Die Sperre hält für bis zu 16 Einfügungen; gemessen werden soll die Dauer mit den Demo-Daten im
  Integrationstest (Erwartung: deutlich unter einer Sekunde).

### 2.7 Stornieren und Status der Serie

- **Nur diesen Termin:** wie bisher `DELETE /api/v1/bookings/{id}` (INT-26, unverändert; Admin darf
  jeden). Die Serie bleibt `ACTIVE`.
- **Diesen und alle folgenden:** `DELETE /api/v1/booking-series/{id}?from={Beginn des Termins}`.
  Storniert wird jeder Termin der Serie, der jetzt aktiv ist (`Booking.isActiveAt(now)`: RESERVED
  mit laufender Frist oder CHECKED_IN, vor dem Ende) und dessen Beginn nicht vor `from` liegt
  (`start >= from`). `from` ist ein beliebiger Zeitpunkt; die App schickt den Beginn des gewählten
  Termins.
- **Ganze Serie:** dasselbe ohne `from` (jeder aktive Termin, auch ein laufender, wie INT-26 es
  für einzelne Buchungen erlaubt). Vergangene und schon beendete bleiben, wie sie sind.
- Jeder stornierte Termin: Status `CANCELLED` (Tür-PIN ungültig), Ereignis `BookingCancelled` mit
  `cancelledBy = null` (siehe 2.9), Reihenfolge der Sperren: erst die Serie (`FOR UPDATE`), dann
  jeder Termin (`findByIdForUpdate`) nach Beginn.
- Danach: Ist kein Termin der Serie mehr aktiv und hat dieser Aufruf mindestens einen storniert,
  wird die Serie `CANCELLED` mit `ended_at = now`. Sonst bleibt der Status. Das gilt nur für eine
  `ACTIVE`-Serie: Storniert `DELETE` bei einer `AUTO_CANCELLED`-Serie noch den Termin, der beim
  Auto-Storno schon lief, bleibt sie `AUTO_CANCELLED` (Umsetzung INT-93).
- Nichts mehr zu stornieren: 200 mit leerer Liste (idempotent, ein zweiter Klick ist kein Fehler).
- Status der Serie: `ACTIVE` → `CANCELLED` (Person oder Verwaltung) oder `AUTO_CANCELLED`
  (Freigabe-Job). Zurück nach `ACTIVE` geht es nie. Eine `ACTIVE`-Serie ohne aktive Termine ist
  einfach zu Ende (`remaining = 0`), dafür gibt es keinen eigenen Status.
- Deaktiviert ein Admin das Konto (INT-14, `BookingService.cancelAllActiveOf`), werden die Termine
  dort einzeln storniert; die Serie bleibt `ACTIVE` mit `remaining = 0` (Merge-Hinweis 8).

### 2.8 Auto-Storno nach 2 verpassten Check-ins (Ghost-Schutz)

- Linear: „Nach 2 verpassten Check-ins in Folge (zwei Termine der Serie RELEASED) storniert der
  Freigabe-Job die restlichen Termine und benachrichtigt die Person.“
- **Wann:** In `BookingReleaseService.run()` nach dem Freigeben und Abschließen, vor
  `roomStates.syncAll` (Notiz von Josef bei INT-93). So zählen auch Termine, die beim Buchen
  desselben Zeitraums freigegeben wurden (`releaseExpiredOverlapping`).
- **Die Folge:** die entschiedenen Termine der Serie (1.), nach Beginn sortiert. Sind die letzten
  beiden `RELEASED`, greift der Schutz. Ein Termin mit Check-in (`CHECKED_IN`, `COMPLETED`, auch
  vorzeitig ausgecheckt) unterbricht die Folge, auch wenn er nach dem Check-in storniert wurde
  (`CANCELLED` mit `checked_in_at`, etwa von der Verwaltung während er lief): Die Person war da,
  „zwei verpasste Check-ins in Folge“ (Linear) stimmt dann nicht (ergänzt in der Prüfung am 08.11.).
  Stornierte Termine ohne Check-in und übersprungene zählen nicht und unterbrechen nicht
  (Vorschlag, siehe Annahmen).
- **Was:** alle Termine der Serie mit Status `RESERVED`, deren Beginn nach jetzt liegt (noch nicht
  begonnen): `CANCELLED`, Ereignis `BookingCancelled` mit `cancelledBy = null`. Die Serie wird
  `AUTO_CANCELLED`, `ended_at = now`, Ereignis `BookingSeriesCancelled` (Hinweis an die Person).
- Gibt es keinen solchen Termin mehr (die Serie ist vorbei), passiert nichts; die Serie bleibt
  `ACTIVE`.
- Kandidaten als eine native Abfrage (am 08.11. gegen PostgreSQL 17 mit V1 bis V6 und dem Entwurf
  von V9 geprüft: findet „freigegeben, freigegeben“ und „freigegeben, storniert, freigegeben“, nicht
  „freigegeben, abgeschlossen, freigegeben“, nicht „freigegeben, mit Check-in storniert,
  freigegeben“ (seit der Prüfung) und keine Serie ohne künftigen Termin; nutzt
  `uq_booking_series_start`):

  ```sql
  SELECT s.id FROM booking_series s
  WHERE s.status = 'ACTIVE'
    AND EXISTS (SELECT 1 FROM booking f
                WHERE f.series_id = s.id AND f.status = 'RESERVED' AND f.start_ts > :now)
    AND (SELECT count(*) FILTER (WHERE d.status = 'RELEASED')
         FROM (SELECT b.status FROM booking b
               WHERE b.series_id = s.id
                 AND (b.status IN ('RELEASED', 'CHECKED_IN', 'COMPLETED') OR b.checked_in_at IS NOT NULL)
               ORDER BY b.start_ts DESC LIMIT 2) d) = 2
  ORDER BY s.id
  ```

- **Idempotent:** Kandidaten sind nur Serien mit Status `ACTIVE` (eine Abfrage, nur IDs); jede in
  eigener Transaktion (wie die Freigabe): Serie sperren (`FOR UPDATE`), Status und Folge neu
  prüfen, dann die Termine sperren und ändern. Ein zweiter Lauf, eine zweite Instanz (ShedLock) oder
  ein gleichzeitiges Stornieren findet die Serie nicht mehr `ACTIVE` und tut nichts. Ein Fehler bei
  einer Serie hält die anderen nicht auf.
- `BookingReleaseService.Result` bekommt `seriesCancelled` (Zahl der so stornierten Serien) mit
  einem zweiten Konstruktor `Result(released, completed, stateEvents)` für die bestehenden Tests;
  die Log-Zeile nennt die Zahl.

### 2.9 Benachrichtigungen

- Neue Art `SERIES_CANCELLED` in `NotificationKind` (ohne Marker-Spalte wie `ACCESS_CHANGED`: jede
  Stornierung einer Serie löst genau ein Ereignis aus, in der Transaktion, die den Status bzw. die
  Termine geändert hat). Neuer Wert im `CHECK` von `notification.kind` (V9). `booking_id` bleibt
  leer, `url` ist `/buchungen?ansicht=vergangen`, Push-Tag `series-{id}`, Zustellfrist wie die
  anderen Hinweise (1 Stunde).
- **Auto-Storno:** Titel „Serie storniert“, Text „Zweimal hintereinander kein Check-in: Deine Serie
  in {Raum} ({Rhythmus}, {von}–{bis}) ist ab {Tag} storniert, {n} Termine sind wieder frei.“ Beispiel:
  „Zweimal hintereinander kein Check-in: Deine Serie in I-0.12 Besprechung (dienstags,
  10:00–11:00) ist ab Dienstag, 24. November storniert, 12 Termine sind wieder frei.“ Bei einem
  Termin „1 Termin ist wieder frei.“
- **Verwaltung storniert eine fremde Serie** (`DELETE /booking-series/{id}` durch einen Admin, der
  nicht die Person ist, mindestens ein Termin storniert): Titel „Serie storniert“, Text „Die
  Verwaltung hat deine Serie in {Raum} ({Rhythmus}, {von}–{bis}) ab {Tag} storniert ({n}
  Termine).“, bei einem Termin „(1 Termin).“ (Umsetzung INT-93, wie „1 Termin ist wieder frei.“). Die
  eigene Stornierung bekommt keinen Hinweis (wie INT-33).
- {Rhythmus}: `WEEKLY` „dienstags“ (Wochentag als Adverb, klein: montags … sonntags), `BIWEEKLY`
  „jeden zweiten Dienstag“; {von}–{bis} die Uhrzeit des ersten Termins in Wien; {Tag} der Beginn
  des ersten stornierten Termins wie `NotificationTexts.day` („Dienstag, 24. November“).
- Einzelne Termine bekommen dabei keinen Hinweis „Die Verwaltung hat deine Buchung … storniert“:
  `BookingNotificationListener.on(BookingCancelled)` schickt ihn nur noch, wenn `cancelledBy`
  gesetzt und nicht die Person ist. `cancelledBy = null` heißt ab jetzt: Teil einer Stornierung der
  Serie (Auto-Storno oder `DELETE /booking-series`); den einen Hinweis schickt dann
  `BookingSeriesCancelled`. Heute gibt es kein `BookingCancelled` mit `null` (Notiz von Josef bei
  INT-93), die Änderung trifft also nur Serien. Das Record `BookingCancelled` bleibt unverändert
  (INT-14 baut es mit sechs Werten).
- Neues Ereignis `BookingSeriesCancelled` mit `seriesId`, `userId` (Person der Serie),
  `cancelledBy` (`null` beim Auto-Storno, sonst wer storniert hat), `cancelled` (Zahl der
  stornierten Termine) und `firstStart` (Beginn des ersten stornierten). Nur veröffentlichen, wenn
  `cancelled > 0`.
- Die Glocke (INT-34, PR #44, nicht in dieser Basis) zeigt Titel und Text vom Server; nach dem
  Merge braucht `NotificationKind` im Frontend (`api/notifications.ts`) den Wert
  `SERIES_CANCELLED` (Merge-Hinweis 4).

### 2.10 Was unverändert bleibt

Jeder gebuchte Termin ist eine Buchung wie jede andere: Check-in (INT-31), Erinnerungen (INT-33),
Tür-PIN (INT-35), Freigabe (INT-30), Raumstatus, Timeline, Raumsuche, Türanzeige, Statistik (INT-39),
Admin-Liste (INT-26) und Kalenderexport (INT-41, ein Termin je Buchung, keine `RRULE`).
`POST /bookings` ändert sich nicht.

Folge davon (Prüfung am 08.11., bewusst so gelassen, Team entscheidet): Ändert die Verwaltung die
Zugangsart eines Raums (INT-96), bekommt jede aktive Buchung ihren Hinweis `ACCESS_CHANGED`, also
eine Serie mit 16 Terminen 16 gleiche Hinweise mit je einem Push. Das gilt heute schon für jede
Person mit mehreren Einzelbuchungen im Raum; Serien machen es nur häufiger. Ein Hinweis je Person
und Raum (statt je Buchung) wäre eine Änderung an INT-96 (CLAUDE.md „Offene Fragen“, INT-93 (7)).

## 3. API

Alle Pfade unter `/api/v1`, angemeldet (`SecurityConfig`: `anyRequest().authenticated()`, keine
neue Regel), Zeiten in UTC als ISO-Text wie Jackson `Instant` (ohne Millisekunden), `until` als
`JJJJ-MM-TT`. Fehler als Problem Details (RFC 9457) wie in `ApiExceptionHandler` und
`BookingExceptionHandler`. Neuer Controller `booking/BookingSeriesController`, Tag „Serien“.
Eigener Pfad wie in Linear statt `/bookings/series…`: Eine Serie ist eine eigene Ressource mit
eigener ID, und in beiden Ersatz-Backends finge die Route `/bookings/{id}` den Pfad ab, wenn sie
vorher steht (wie bei `alternatives` aus INT-25).

### 3.1 `POST /api/v1/booking-series/preview`

Vorschau ohne zu buchen. Header `X-Simulated-Location` wie bei `POST /bookings`.

Anfrage `BookingSeriesRequest` (auch für 3.2):

```json
{
  "roomId": 1,
  "start": "2026-11-10T09:00:00Z",
  "end": "2026-11-10T10:00:00Z",
  "rhythm": "WEEKLY",
  "until": "2026-12-01"
}
```

| Feld     | Typ                        | Pflicht | Bedeutung                                        |
| -------- | -------------------------- | ------- | ------------------------------------------------ |
| `roomId` | Zahl (Long)                | ja      | Raum                                             |
| `start`  | Zeitpunkt (UTC)            | ja      | Beginn des ersten Termins, auf der Viertelstunde |
| `end`    | Zeitpunkt (UTC)            | ja      | Ende des ersten Termins                          |
| `rhythm` | `"WEEKLY"` \| `"BIWEEKLY"` | ja      | jede Woche bzw. alle 2 Wochen                    |
| `until`  | Datum `JJJJ-MM-TT` (Wien)  | ja      | letzter möglicher Tag, einschließlich            |

Antwort 200 `BookingSeriesPreview`:

```json
{
  "roomId": 1,
  "roomName": "I-0.12 Besprechung",
  "rhythm": "WEEKLY",
  "until": "2026-12-01",
  "occurrences": [
    {
      "number": 1,
      "start": "2026-11-10T09:00:00Z",
      "end": "2026-11-10T10:00:00Z",
      "status": "FREE"
    },
    {
      "number": 2,
      "start": "2026-11-17T09:00:00Z",
      "end": "2026-11-17T10:00:00Z",
      "status": "TAKEN",
      "reason": "ROOM_TAKEN",
      "message": "Der Raum ist in diesem Zeitraum bereits gebucht.",
      "alternatives": {
        "sameRoom": [
          { "start": "2026-11-17T10:30:00Z", "end": "2026-11-17T11:30:00Z" }
        ],
        "otherRooms": [
          {
            "roomId": 2,
            "roomName": "I-0.15 Projektraum",
            "buildingName": "MCI I",
            "seats": 8,
            "walkMinutes": 3,
            "missingTags": [],
            "start": "2026-11-17T09:00:00Z",
            "end": "2026-11-17T10:00:00Z"
          }
        ],
        "largerRooms": []
      }
    },
    {
      "number": 3,
      "start": "2026-11-24T09:00:00Z",
      "end": "2026-11-24T10:00:00Z",
      "status": "FREE"
    },
    {
      "number": 4,
      "start": "2026-12-01T09:00:00Z",
      "end": "2026-12-01T10:00:00Z",
      "status": "NOT_POSSIBLE",
      "reason": "LIMIT_REACHED",
      "message": "In diesem Zeitraum sind höchstens 2 Buchungen gleichzeitig möglich.",
      "alternatives": { "sameRoom": [], "otherRooms": [], "largerRooms": [] }
    }
  ]
}
```

`SeriesOccurrencePreview` (ein Eintrag von `occurrences`, nach `number` sortiert):

| Feld           | Typ                                                                                     | Wann                                                                      |
| -------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `number`       | Zahl, ab 1                                                                              | immer                                                                     |
| `start`, `end` | Zeitpunkt (UTC)                                                                         | immer                                                                     |
| `status`       | `"FREE"` \| `"TAKEN"` \| `"NOT_POSSIBLE"`                                               | immer                                                                     |
| `reason`       | `"ROOM_TAKEN"` \| `"LIMIT_REACHED"` \| `"LEAD_TIME"` \| `"CLOSED"` \| `"OPENING_HOURS"` | nicht bei `FREE` (fehlt dann, `@JsonInclude(NON_NULL)`)                   |
| `message`      | Text                                                                                    | wie `reason`                                                              |
| `alternatives` | `BookingAlternatives` (INT-25), je Gruppe höchstens 1                                   | nur bei `ROOM_TAKEN` und `LIMIT_REACHED`; fehlt, wenn die Suche scheitert |

Status: 200; 400 nach 2.3 (Schritte 1 bis 8); 401; 403 (STUDENT); 404 (Raum).

### 3.2 `POST /api/v1/booking-series`

Legt die Serie an und bucht die freien Termine (2.6). Anfrage wie 3.1, Header wie 3.1.

Antwort 201 `BookingSeriesCreated`:

```json
{
  "series": {
    "id": 7,
    "roomId": 1,
    "roomName": "I-0.12 Besprechung",
    "buildingName": "MCI I",
    "userId": 2,
    "userName": "Lena Lehrende",
    "rhythm": "WEEKLY",
    "start": "2026-11-10T09:00:00Z",
    "end": "2026-11-10T10:00:00Z",
    "until": "2026-12-01",
    "status": "ACTIVE",
    "createdAt": "2026-11-09T08:51:12Z",
    "remaining": 2,
    "occurrences": [
      {
        "number": 1,
        "start": "2026-11-10T09:00:00Z",
        "end": "2026-11-10T10:00:00Z",
        "bookingId": 812,
        "status": "RESERVED"
      },
      {
        "number": 2,
        "start": "2026-11-17T09:00:00Z",
        "end": "2026-11-17T10:00:00Z",
        "bookingId": null,
        "status": null
      },
      {
        "number": 3,
        "start": "2026-11-24T09:00:00Z",
        "end": "2026-11-24T10:00:00Z",
        "bookingId": 813,
        "status": "RESERVED"
      },
      {
        "number": 4,
        "start": "2026-12-01T09:00:00Z",
        "end": "2026-12-01T10:00:00Z",
        "bookingId": null,
        "status": null
      }
    ]
  },
  "skipped": [
    {
      "number": 2,
      "start": "2026-11-17T09:00:00Z",
      "end": "2026-11-17T10:00:00Z",
      "status": "TAKEN",
      "reason": "ROOM_TAKEN",
      "message": "Der Raum ist in diesem Zeitraum bereits gebucht."
    },
    {
      "number": 4,
      "start": "2026-12-01T09:00:00Z",
      "end": "2026-12-01T10:00:00Z",
      "status": "NOT_POSSIBLE",
      "reason": "LIMIT_REACHED",
      "message": "In diesem Zeitraum sind höchstens 2 Buchungen gleichzeitig möglich."
    }
  ]
}
```

- `series`: `BookingSeriesResponse` wie 3.3.
- `skipped`: `SeriesOccurrencePreview` ohne `alternatives`, nach `number`, die beim Anlegen nicht
  frei waren (leer, wenn alle gebucht sind).
- Kein `Location`-Header (wie `POST /bookings`). Wie `POST /bookings` ohne Zutritt (PIN, Boxcode):
  den gibt es je Termin unter `GET /bookings/me` (Entscheidung INT-24/INT-35).

Status: 201; 400 nach 2.3; 401; 403; 404; 409 `SERIES_NOTHING_FREE` (kein Termin frei, nichts
gespeichert) mit `occurrences` (alle Termine wie in der Vorschau, ohne `alternatives`):

```json
{
  "type": "about:blank",
  "title": "Kein Termin frei",
  "status": 409,
  "detail": "Kein Termin der Serie ist frei. Es wurde nichts gebucht.",
  "instance": "/api/v1/booking-series",
  "code": "SERIES_NOTHING_FREE",
  "occurrences": [
    {
      "number": 1,
      "start": "2026-11-10T09:00:00Z",
      "end": "2026-11-10T10:00:00Z",
      "status": "TAKEN",
      "reason": "ROOM_TAKEN",
      "message": "Der Raum ist in diesem Zeitraum bereits gebucht."
    }
  ]
}
```

Nur theoretisch (Constraint trotz Sperre verletzt): 409 `ROOM_TAKEN` wie `POST /bookings`, ohne
`alternatives`, nichts gespeichert.

### 3.3 `GET /api/v1/booking-series/{id}`

Antwort 200 `BookingSeriesResponse`:

| Feld                 | Typ                                                  | Bedeutung                                            |
| -------------------- | ---------------------------------------------------- | ---------------------------------------------------- |
| `id`                 | Zahl                                                 | Serie                                                |
| `roomId`, `roomName` | Zahl, Text                                           | Raum der Serie                                       |
| `buildingName`       | Text                                                 | Gebäude des Raums                                    |
| `userId`, `userName` | Zahl bzw. Text, beide `null` nach der Anonymisierung | Person                                               |
| `rhythm`             | `"WEEKLY"` \| `"BIWEEKLY"`                           |                                                      |
| `start`, `end`       | Zeitpunkt (UTC)                                      | erster Termin laut Plan                              |
| `until`              | Datum                                                | Enddatum, einschließlich                             |
| `status`             | `"ACTIVE"` \| `"CANCELLED"` \| `"AUTO_CANCELLED"`    | 2.7                                                  |
| `createdAt`          | Zeitpunkt                                            |                                                      |
| `endedAt`            | Zeitpunkt, fehlt bei `ACTIVE` (`NON_NULL`)           | wann storniert bzw. automatisch storniert            |
| `remaining`          | Zahl                                                 | Termine, die jetzt aktiv sind (`Booking.isActiveAt`) |
| `occurrences`        | Liste `SeriesOccurrence`, nach `number`              | jeder Termin des Plans                               |

`SeriesOccurrence`: `number` (Zahl), `start`, `end` (der Buchung, nach vorzeitigem Auschecken also
das neue Ende; ohne Buchung der Plan), `bookingId` (Zahl oder `null`), `status` (gespeicherter
`BookingStatus` oder `null` ohne Buchung). Wie bei `GET /bookings/me` ist das der gespeicherte
Status: RESERVED mit abgelaufener Frist zeigt die Oberfläche als freigegeben.

Status: 200; 400 (`id` keine Zahl, Spring); 401; 403 „Nur die buchende Person und die Verwaltung
sehen diese Serie.“; 404 „Serie {id} existiert nicht.“

### 3.4 `DELETE /api/v1/booking-series/{id}?from=…`

Storniert nach 2.7. `from` optional, Zeitpunkt (UTC), wie `from` bei `GET /bookings/me` gelesen
(unlesbar: 400 von Spring wie dort).

Antwort 200 `BookingSeriesCancelResponse`:

```json
{
  "cancelledBookingIds": [813, 815, 816],
  "series": { "id": 7, "status": "ACTIVE", "remaining": 1 }
}
```

`series` ist die ganze `BookingSeriesResponse` nach dem Stornieren (wie 3.3, hier gekürzt).
`cancelledBookingIds` nach Beginn; leer, wenn nichts mehr zu stornieren war. Status: 200; 400;
401; 403 „Nur eigene Serien können storniert werden.“; 404 „Serie {id} existiert nicht.“ Kein 409.

### 3.5 Ergänzungen bestehender Antworten

| DTO (Endpunkte)                                                | Neues Feld                    | Inhalt                                                                                                                                                  |
| -------------------------------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BookingResponse` (`POST /bookings`, Check-in, Auschecken)     | `seriesId` (Zahl, `NON_NULL`) | Serie des Termins; fehlt bei Einzelbuchungen                                                                                                            |
| `MyBookingResponse` (`GET /bookings/me`, `GET /bookings/{id}`) | `series` (`NON_NULL`)         | `BookingSeriesRef`: `{ "id": 7, "rhythm": "WEEKLY", "number": 3, "count": 16, "status": "ACTIVE" }` (`number`/`count` aus dem Plan, `status` der Serie) |
| `AdminBookingResponse` (`GET /admin/bookings`)                 | `seriesId` (Zahl, `NON_NULL`) | wie `BookingResponse`                                                                                                                                   |
| `NotificationResponse.kind` (`GET /notifications`)             | neuer Wert `SERIES_CANCELLED` | 2.9; `bookingId` ist dabei `null`                                                                                                                       |

Die neuen Felder stehen jeweils als letzte Komponente im Record, damit bestehende Aufrufer nur am
Ende ergänzen.

### 3.6 Fehler auf einen Blick

| Status | Wann                                          | Body                                                                                                    |
| ------ | --------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| 400    | Regel der Anfrage (2.3), Header, `from`       | `{ "title": "Ungültige Eingabe", "detail": "Die Eingaben sind ungültig.", "errors": { "until": "…" } }` |
| 401    | kein oder ungültiges Token; Konto inaktiv     | ohne Body (Spring Security) bzw. Problem „Konto nicht gefunden.“                                        |
| 403    | STUDENT bei 3.1/3.2; fremde Serie bei 3.3/3.4 | Problem mit `detail` (Texte oben), `title` „Forbidden“                                                  |
| 404    | Raum (3.1/3.2), Serie (3.3/3.4)               | Problem mit `detail`                                                                                    |
| 409    | `SERIES_NOTHING_FREE` (3.2)                   | Problem mit `code` und `occurrences`                                                                    |

## 4. Datenmodell: `V9__booking_series.sql`

V7 ist INT-41 (`calendar_feed`), V8 ist INT-14 (`session_version`), beide auf anderen Branches;
Flyway läuft ohne `outOfOrder`. Deshalb **V9**, und INT-41 und INT-14 müssen vor INT-93 auf `main`.
Vorschlag aus Linear mit drei Abweichungen: `until_date` statt `until` (Typ im Namen, kein
Schlüsselwort), `ended_at` für den Zeitpunkt des Stornierens, Status mit `AUTO_CANCELLED`. Geändert
in der Prüfung am 08.11. (V9 ist noch nicht auf `main`): Der Entwurf hatte zusätzlich
`ck_booking_series_active_user` (eine `ACTIVE`-Serie braucht eine Person). Eine Serie, die von selbst
zu Ende geht, bleibt aber `ACTIVE` (2.7); mit dem Constraint ließe sie sich nach 12 Monaten nicht
anonymisieren, und die anonymisierten Termine zeigten über `series_id` weiter auf die Person. Die
Person beim Anlegen sichert der Dienst.

```sql
-- Serienbuchungen (INT-93, ADR-020): Plan einer Serie; jeder gebuchte Termin ist eine normale Zeile in booking
-- mit series_id, der Doppelbuchungsschutz (ex_booking_no_overlap) bleibt unverändert. Übersprungene Termine
-- (beim Anlegen nicht frei) haben keine Zeile, sie ergeben sich aus first_start, rhythm und until_date.
-- V7 (INT-41) und V8 (INT-14) kommen aus anderen Branches.
CREATE TABLE booking_series (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    room_id          BIGINT      NOT NULL REFERENCES room (id) ON DELETE RESTRICT,
    -- wie booking.user_id: wird bei der Anonymisierung nach 12 Monaten auf NULL gesetzt, in jedem Status (eine Serie,
    -- die von selbst zu Ende geht, bleibt ACTIVE); eine Person beim Anlegen sichert der Dienst
    user_id          BIGINT      REFERENCES app_user (id) ON DELETE RESTRICT,
    rhythm           VARCHAR(10) NOT NULL CHECK (rhythm IN ('WEEKLY', 'BIWEEKLY')),
    -- Beginn des ersten Termins; alle Termine haben seine Wanduhrzeit in Europe/Vienna
    first_start      TIMESTAMPTZ NOT NULL,
    duration_minutes INTEGER     NOT NULL CHECK (duration_minutes > 0),
    -- letzter möglicher Tag (Wiener Kalendertag, einschließlich)
    until_date       DATE        NOT NULL,
    status           VARCHAR(16) NOT NULL DEFAULT 'ACTIVE'
        CHECK (status IN ('ACTIVE', 'CANCELLED', 'AUTO_CANCELLED')),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    ended_at         TIMESTAMPTZ,
    CONSTRAINT ck_booking_series_ended CHECK ((status = 'ACTIVE') = (ended_at IS NULL))
);

ALTER TABLE booking
    ADD COLUMN series_id BIGINT REFERENCES booking_series (id) ON DELETE RESTRICT;

-- Ein Termin einer Serie gibt es höchstens einmal; zugleich der Index für die Termine einer Serie
CREATE UNIQUE INDEX uq_booking_series_start ON booking (series_id, start_ts) WHERE series_id IS NOT NULL;

-- Hinweis „Serie storniert“ (Auto-Storno oder Verwaltung), ohne Marker-Spalte wie ACCESS_CHANGED (V6)
ALTER TABLE notification DROP CONSTRAINT notification_kind_check;

ALTER TABLE notification
    ADD CONSTRAINT notification_kind_check CHECK (
        kind IN ('REMINDER_START', 'REMINDER_DEADLINE', 'RELEASED', 'ENDED', 'CANCELLED', 'ACCESS_CHANGED',
                 'SERIES_CANCELLED'));
```

- Dass Raum und Person einer Terminbuchung die der Serie sind, sichert der Service (kein
  zusammengesetzter Fremdschlüssel; Vorschlag).
- Keine weiteren Indizes an `booking_series`: wenige Zeilen, jeder Zugriff über die ID; die Termine
  einer Serie findet `uq_booking_series_start`.
- Geprüft am 08.11. gegen PostgreSQL 17 (eigener Cluster, V1 bis V6 und dieser Entwurf): Die
  Migration läuft durch; abgelehnt werden `CANCELLED` ohne `ended_at`, ein unbekannter Rhythmus,
  ~~eine aktive Serie ohne Person~~ (Constraint in der Prüfung entfernt, siehe oben; jetzt prüft
  `SchemaIntegrationTest`, dass Termine und Serie in jedem Status anonymisiert werden können),
  derselbe Termin zweimal (auch storniert), eine Überschneidung (Constraint unverändert) und das
  Löschen einer Serie mit Terminen; `SERIES_CANCELLED` und die alten Arten gehen in `notification`.
  Nicht geprüft: mit V7 und V8 davor, Testcontainers mit 16.
- Anonymisierung (INT-48, noch nicht gebaut): `booking_series.user_id` zusammen mit den Terminen auf
  `NULL` setzen (z. B. wenn `until_date` älter als 12 Monate ist), sonst führt `series_id` von den
  anonymisierten Buchungen zur Person zurück.
- Entity `booking/BookingSeries` (`@Enumerated(STRING)` für `SeriesRhythm` und `SeriesStatus`,
  `LAZY` auf Raum und Person). An `Booking` neu das Feld `series` (`@ManyToOne(fetch = LAZY)`,
  Spalte `series_id`) mit Getter und paketinternem Setzer; der Konstruktor von `Booking` bleibt
  (der Seeder und die Tests bauen Buchungen damit).
- Listen laden die Serie mit: `"series"` in den `@EntityGraph` von `BookingRepository.findAll` (beide)
  und `findWithRoomById`; `number`/`count` rechnet `SeriesPlan` aus `first_start`, `rhythm` und
  `until_date`, ohne weitere Abfrage.
- CLAUDE.md „Datenmodell – Grundzüge“: Zeile **BookingSeries** nach **Booking** ergänzen, dort
  `series_id`; Parameter `booking.series-max-weeks` steht schon in „Konfigurationsparameter“.

## 5. Plan Backend (INT-93)

Vorhandenes zuerst, keine zweite Regelquelle: `BookingRules`, `LeadTime`, `TimeSlot`,
`AlternativeSelection`, `RoomBookingLock`, `DoorPins`, `BookingReleaseService` bleiben die einzigen
Stellen ihrer Regel.

- `BookingProperties`: neue letzte Komponente `@Positive int seriesMaxWeeks`
  (`booking.series-max-weeks`, steht seit diesem Entwurf in `application.yml`); die vier Tests, die
  `new BookingProperties(…)` bauen, bekommen `16` dazu (`AlternativeSelectionTest` aus den `rules`
  der Fälle). README-Tabelle der Parameter ergänzen (Kriterium 5).
- `SeriesRhythm` (`WEEKLY(1)`, `BIWEEKLY(2)` Wochen), `SeriesStatus`, `OccurrenceStatus`,
  `OccurrenceReason`.
- `SeriesPlan` (ohne Spring, ohne Datenbank): Termine aus erstem Termin, Rhythmus, Enddatum (2.2);
  `lastAllowedDay(firstDay, maxWeeks)`; `numberOf(start)`, `count()`.
- `SeriesRules` (ohne Spring, ohne Datenbank): Prüfung der Anfrage 2.3 Schritte 3 bis 8 als
  `BookingRules.Violation`; Status je Termin 2.4 aus Stammdaten des Raums, Öffnungszeit des
  Wochentags, den Buchungen, die den Raum halten, und den aktiven der Person, mit `BookingRules`
  und `LeadTime`. `SeriesRulesTest` läuft die gemeinsamen Fälle (`series-cases.json`).
- `AlternativeSelection`: Höchstzahl je Gruppe und ob die 30 Tage gelten, als Parameter (zweiter
  Konstruktor oder Feld im `Request`); INT-25 bleibt bei 3 und mit den 30 Tagen, die Fälle von
  `alternatives-cases.json` bleiben grün. Kandidaten je Termin über
  `AlternativesRepository.roomsOfBuilding(roomId, day, now)` (eine Abfrage je Termin mit
  Vorschlägen). Umgesetzt als `AlternativeSelection.forSeries(rules)` mit
  `SERIES_MAX_PER_GROUP = 1` und `BookingAlternativesService.forSeriesOccurrence` (eigene lesende
  Transaktion je Termin; die Termine selbst prüft die Vorschau vorher in einer lesenden Transaktion,
  so kostet eine scheiternde Suche nur die Vorschläge dieses Termins).
- `BookingSeriesService`: `preview`, `create` (2.6), `get`, `cancel` (2.7), `cancelAfterNoShows(now)`
  (2.8). Die Belegung des Wunschraums und die aktiven Buchungen der Person für den ganzen Zeitraum
  der Serie je eine Abfrage (nicht 16), neue Abfragen in `BookingSeriesRepository` (JPQL auf
  `Booking` ist dort erlaubt), damit `BookingRepository` am Ende nicht mit INT-14 kollidiert.
  Umgesetzt: Das Auto-Storno steht in eigenem Baustein `SeriesAutoCancel.run(now)` statt in
  `BookingSeriesService`, weil der Dienst den Freigabe-Job braucht (`releaseExpiredOverlapping`) und
  der Job sonst den Dienst (Kreis). Die Öffnungszeit des Wochentags wählt `RoomOpeningHours` für
  `BookingService` und die Serien.
- Öffnungszeit des Wochentags: dieselbe Auswahl wie `BookingService.checkOpeningHours` (Raum vor
  Gebäude). Vorschlag: in eine paketinterne Hilfe auslagern, die beide nutzen, ohne Verhalten zu
  ändern (`BookingIntegrationTest` bleibt grün).
- `BookingSeriesController` mit Swagger wie `BookingController` (Beschreibungen, Pflichtfelder,
  Header, Antworten 200/201/400/401/403/404/409, `SeriesConflictProblem` als Schema der 409);
  `BookingExceptionHandler` (oder ein eigener Handler im Paket) schreibt die 409 mit `code` und
  `occurrences`.
- `BookingReleaseService.run()` ruft `cancelAfterNoShows(now)` (2.8); `Result` mit viertem Wert.
- `notification`: `NotificationKind.SERIES_CANCELLED(null)`, Texte in `NotificationTexts`,
  `BookingNotifier.notifySeriesCancelled(…)` (eigene Transaktion wie `notify`), Listener für
  `BookingSeriesCancelled`, Bedingung bei `BookingCancelled` (2.9).
- DTOs nach 3.: `BookingSeriesRequest`, `BookingSeriesPreview`, `SeriesOccurrencePreview`,
  `BookingSeriesResponse`, `SeriesOccurrence`, `BookingSeriesCreated`, `BookingSeriesCancelResponse`,
  `BookingSeriesRef`; Ergänzungen 3.5 in `BookingResponse`, `MyBookingResponse`,
  `AdminBookingResponse`, `BookingListService`.

Tests (Kriterien aus Linear INT-93):

| Kriterium                                              | Test                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 Migration, Entity, Service, Controller, OpenAPI      | `SchemaIntegrationTest` (V9: Constraints, Unique-Index), `BookingApiDocsTest` (Pfade, Schemas, Pflichtfelder), `BookingSeriesControllerTest` (`@WebMvcTest`, ohne Docker)                                                                                                                                                               |
| 2 Student erhält 403                                   | `BookingSeriesIntegrationTest` (Vorschau und Anlegen als Student, gültige Anfrage) und im `@WebMvcTest` mit gemocktem Service                                                                                                                                                                                                           |
| 3 Vorschau und Anlegen mit teilweise belegten Terminen | `BookingSeriesIntegrationTest`: Vorschau mit belegtem und Limit-Termin samt Vorschlägen (≤ 1 je Gruppe), Anlegen bucht die freien, Termin zwischen Vorschau und Anlegen belegt → übersprungen, nichts frei → 409 ohne Serie, zweites gleiches Anlegen → 409, Zeitumstellung, PIN je Termin bei DIGITAL, `GET /bookings/me` mit `series` |
| 4 Auto-Storno nach 2 No-Shows                          | `SeriesAutoCancelIntegrationTest`: zwei Freigaben in Folge → künftige `CANCELLED`, Serie `AUTO_CANCELLED`, genau ein `SERIES_CANCELLED`; Check-in dazwischen unterbricht (auch wenn der Termin danach storniert wurde); stornierter Termin ohne Check-in dazwischen zählt nicht; zweiter Lauf ändert nichts; Freigabe beim Buchen zählt |
| 5 Parameter                                            | `application.yml` (steht), README, CLAUDE.md (steht); `rules.backend.test.mjs` im Frontend liest ihn                                                                                                                                                                                                                                    |

Dazu ohne Datenbank: `SeriesPlanTest`, `SeriesRulesTest` (gemeinsame Fälle), Texte der Hinweise
(`NotificationTexts`), Stornieren der Serie (eigene/fremde/Admin, `from`, idempotent, Status) im
Integrationstest. Ohne Docker gegen PostgreSQL 17 nach dem Rezept aus INT-25 (Kopie des Backends
ohne Container-Bean), im Bericht als „PostgreSQL 17 lokal, nicht Testcontainers mit 16“ nennen.
Nach dem Merge von INT-14 brauchen `@WebMvcTest`-Klassen `AccountTokenValidator` im `@Import` und
`@MockitoBean AccountLookup` (Merge-Hinweis 3).

## 6. Plan Frontend (INT-94)

Neue Dateien statt großer Änderungen in viel geänderten Dateien (`BookingDone`, `server.cjs`,
`fakeApi.ts` ändern fünf andere Branches).

- `api/series.ts`: Typen aus 3. (`SeriesRhythm`, `SeriesRequest`, `SeriesOccurrencePreview`,
  `SeriesPreview`, `SeriesOccurrence`, `BookingSeries`, `SeriesCreated`, `SeriesCancelResult`,
  `BookingSeriesRef`), `previewSeries`, `createSeries`, `fetchSeries`, `cancelSeries(id, from?)`,
  Prüfung der Form wie `isBookingAlternatives`, `seriesNothingFree(error)` für die 409, Schlüssel
  `['bookings', 'series-preview', …]` (unter `bookingKeys.all`, damit `refreshAfterBookingChange`
  sie neu lädt). In `api/bookings.ts` nur die Felder aus 3.5 (`Booking.seriesId?`,
  `MyBooking.series?`, `AdminBooking.seriesId?`).
- `booking/rules.ts`: `BOOKING_RULES.seriesMaxWeeks: 16`; `rules.backend.test.mjs` prüft ihn gegen
  `application.yml` (`series-max-weeks`).
- `booking/series.ts` (ohne React): Plan wie 2.2 mit `lib/zone.ts`, spätestes Enddatum,
  Vorschlag für „Bis“, Zahl der Termine, Wörter („jede Woche“, „alle 2 Wochen“, „dienstags“,
  „jeden zweiten Dienstag“), Sätze der Live-Regionen. Mit Tests in beiden Zeitzonen-Projekten.

### 6.1 Buchungsdialog: „Wiederholen“ (nur USER und ADMIN)

- Im Teil „Zeit“ des `BookingForm`, nach „Dauer“ und vor „Standort (Simulation)“, eigene
  Komponente `booking/SeriesFields.tsx`. Nur wenn die Rolle der angemeldeten Person nicht
  `STUDENT` ist; für Students fehlt der Teil ganz (Kriterium 1, nicht nur ausgegraut).
- „Wiederholen“ wie „Dauer“: Beschriftung und `role="group"` mit `ToggleButton compact`:
  **Einmal** (Standard), **Jede Woche**, **Alle 2 Wochen**.
- Bei Jede Woche / Alle 2 Wochen ein Datumsfeld **Bis** (`TextField type="date"`): `min` = Tag des
  zweiten Termins, `max` = spätestes Enddatum (erster Tag + 111 Tage). Vorbelegt mit dem Tag des
  letzten möglichen Termins (wöchentlich erster Tag + 105 Tage, alle 2 Wochen + 98 Tage); ändert die
  Person das Datum des ersten Termins, rückt „Bis“ mit, solange sie es nicht selbst geändert hat.
  Hinweis am Feld (`aria-describedby`): „16 Termine, dienstags 10:00 bis 11:00. Höchstens 16 Wochen
  ab dem ersten Termin.“ bzw. „8 Termine, jeden zweiten Dienstag 10:00 bis 11:00. …“. Fehler am
  Feld mit den Texten aus 2.3 (aus der 400 oder schon im Dialog geprüft, gleicher Wortlaut). Kommt
  der Fehler an „Bis“ vom Server (Vorschau oder Anlegen), fällt der Hinweis weg und nur sein Satz
  steht am Feld: Der Server kann andere Grenzen haben (`BOOKING_SERIES_MAX_WEEKS` 12 statt 16), und
  „Höchstens 16 Wochen …“ neben „höchstens 12 Wochen …“ widerspräche sich (Abschluss von INT-94,
  08.11.).
- Bekannte Grenze (Gegenprüfung, 08.11.): Die Oberfläche kennt nur 16 Wochen
  (`BOOKING_RULES.seriesMaxWeeks` in `booking/rules.ts`, ein Spiegel wie die anderen Regeln dort;
  die API liefert die Grenze nicht). Steht `BOOKING_SERIES_MAX_WEEKS` auf weniger, etwa 12, ist
  „Bis“ bei jeder neuen Serie mit dem Tag nach 16 Wochen vorbelegt, und die Terminliste beginnt mit
  dem Fehler des Servers an „Bis“. Wählt man dann einen Tag innerhalb der 12 Wochen, steht wieder der
  eigene Hinweis „… Höchstens 16 Wochen ab dem ersten Termin.“ am Feld, für diesen Server falsch.
  Nachgestellt in `BookingSheet.test.tsx` („nennt bei einer anderen Grenze des Servers …“, Vorschau
  mit „höchstens 12 Wochen“); gegen das echte Backend mit 12 Wochen hat es die Gegenprüfung
  gemessen. Ob der Wert von 16 abweichen darf oder die API die Grenze liefern soll, klärt das Team
  (CLAUDE.md „Offene Fragen“, INT-93/INT-94, Frage 9).
- Darunter in `ink-2`: „Checkst du an zwei Terminen hintereinander nicht ein, storniert die App die
  übrigen Termine der Serie.“
- Mit „Wiederholen“ ersetzt die Terminliste die Vorschau des einen Termins (Zeile „Deine Auswahl …
  Frei/Belegt“, Limit-Hinweis und „Andere Möglichkeiten“ fallen weg): Der erste Termin steht in der
  Liste. Formfehler an Datum, Beginn und Ende bleiben am Feld und verhindern das Senden; Vorlauf,
  Öffnungszeit, Limit und „belegt“ beim ersten Termin verhindern es nicht (die Liste sagt es).

### 6.2 Terminliste (Vorschau)

- Eigene Komponente `booking/SeriesPreview.tsx`. Abfrage `POST /booking-series/preview` (den
  Standort-Header setzt `apiFetch` wie bei jeder Anfrage), entprellt wie die Alternativen
  (`ALTERNATIVES_DEBOUNCE_MS`, 300 ms), Schlüssel mit Raum, Beginn, Ende, Rhythmus, Enddatum und
  Standort, neu alle 15 s wie die Belegung.
- Überschrift `h3` „Termine“, darunter ein Satz „16 Termine: 14 frei, 1 belegt, 1 nicht möglich.“,
  dann eine geordnete Liste (`ol`, `aria-labelledby` auf die Überschrift). Kein eigener
  Scrollbereich: das Sheet scrollt als Ganzes (kein Bereich, den man erst fokussieren muss).
- Je Eintrag: Tag („Di., 17. Nov.“, mit Jahr, wenn es nicht das laufende ist, wie `bookingDay`),
  Zeit „10:00 bis 11:00“ (Schildstimme klein) und der Status mit Zeichen **und** Wort (WCAG 1.4.1):
  „Frei“ (Ring, `text-free`), „Belegt“ (gefüllt, `text-occupied`), „Nicht möglich“ (Zeichen `Ban`
  aus lucide, `ink-2`, halbfett). Darunter bei Belegt und Nicht möglich `message` vom Server und,
  wenn es Vorschläge gibt, „Stattdessen frei: 11:00 bis 12:00 hier · I-0.15 Projektraum zur selben
  Zeit · I-0.20 Seminarraum (größer, ohne Whiteboard)“; nur als Text, nicht wählbar (2.5). Der
  Raumcode darin ist ein eigenes Element ohne Umbruch (`whitespace-nowrap`), sonst trennt der
  Browser am Bindestrich („IV-“ am Zeilenende, gemessen bei 1280 px).
- Am Handy (ab 320 px) Tag und Zeit in einer Zeile, Status darunter; bei 200 % Schrift bricht alles
  um, nichts scrollt seitlich. Im Kontrastmodus tragen Zeichen und Wort die Bedeutung.
- Lädt: „Termine werden geprüft“ und Platzhalter in der Form der Zeilen. Fehler:
  `Notice` „Die Termine lassen sich gerade nicht prüfen. {loadErrorText}“ mit „Erneut prüfen“,
  ohne `role="alert"`; den Satz sagt die höfliche Region des Formulars (unten). Ohne Liste läuft
  nach einem Fehler kein Abruf im Takt (sonst verschwände der Hinweis samt Fokus alle 15 s und
  käme neu); neu geprüft wird mit „Erneut prüfen“ oder einer Eingabe. „Erneut prüfen“ setzt den
  Fokus vorher auf die Überschrift „Termine“, weil der Hinweis beim neuen Versuch verschwindet.
  Eine 400 der Vorschau mit Feld (`until`, `start`, `end`, etwa „Der erste Termin liegt in der
  Vergangenheit.“, wenn die Uhr des Geräts nachgeht) steht am Feld wie ein Fehler, den der Dialog
  selbst erkennt; die Liste fällt dann weg (ergänzt in der Prüfung von INT-94 am 08.11.).
- Live-Region: Die eine höfliche Region des Formulars (`liveText`) sagt im Serienmodus statt der
  Vorschau des einen Termins einmal je neuem Ergebnis „Vorschau der Serie: 16 Termine, 14 frei,
  1 belegt, 1 nicht möglich.“ (nicht bei jedem gleichen Neuladen), einen Fehler als „Die Termine
  lassen sich gerade nicht prüfen. {loadErrorText}“, eine 400 mit Feld als „{Feld}: {Text}“.
- Tastatur: Tab erreicht „Wiederholen“, „Bis“, danach wie bisher Standort und die Fußzeile; die
  Liste ist Text in Lesereihenfolge (Screenreader: Überschrift „Termine“, Liste mit n Einträgen).
  Kriterium 2 heißt hier: alles mit der Tastatur erreichbar und vollständig vorgelesen.

### 6.3 Bestätigen und Ergebnis

- Die Hauptaktion heißt im Serienmodus „{n} Termine buchen“ (n = frei; „1 Termin buchen“),
  `loadingLabel` „Termine werden gebucht“. Ohne geladene Vorschau „Termine buchen“, ein Klick sagt
  „Die Termine werden noch geprüft.“, bis das nächste Ergebnis der Liste die Ansage ablöst; ist die
  Liste gescheitert, „Die Termine lassen sich gerade nicht prüfen. Mit „Erneut prüfen“ versuchst du
  es noch einmal.“ mit Fokus auf „Termine“ (bei einer 400 mit Feld der Satz des Feldes und der
  Fokus dorthin). Mit 0 freien heißt die Hauptaktion ebenfalls „Termine buchen“ (nicht „0 Termine
  buchen“), ein Klick sagt „Kein Termin ist frei. Wähle eine andere Zeit
  oder einen anderen Raum.“ Sperre gegen Doppelklick wie in `BookingSheet` (`sending`). Keine
  zweite Rückfrage: Die Liste ist die Bestätigung (drei Schritte Raum → Zeit → Bestätigen).
- Erfolg: Das Sheet zeigt `booking/SeriesDone.tsx` (statt `BookingDone`, das fünf andere Branches
  ändern), Titel „Serie gebucht“: „14 Termine gebucht“, Raum, Rhythmus und Zeit („I-0.12
  Besprechung, dienstags 10:00 bis 11:00, vom Di., 10. Nov. bis Di., 23. Feb. 2027“), bei
  übersprungenen eine Liste „Nicht gebucht“ mit Tag und `message`; „Den Zutritt für jeden Termin
  siehst du unter „Meine Buchungen“.“ und der Check-in-Satz mit dem Hinweis auf das Auto-Storno.
  Fußzeile „Zu meinen Buchungen“ (`/buchungen?ansicht=kommend`) und „Fertig“ (Fokus).
- Live-Region des Sheets (wie „Buchung bestätigt …“): „Serie gebucht: 14 Termine in I-0.12
  Besprechung, dienstags 10:00 bis 11:00. Nicht gebucht: 2 Termine, Di., 17. Nov. und Di., 1. Dez.“
  Ohne übersprungene endet der Satz nach der Zeit.
- Fehler: 400 an das Feld (`until` an „Bis“) mit „Buchen hat nicht geklappt. Bis: …“; 403 und 404
  als `Notice` mit dem Text des Servers bzw. dem Satz von `BookingForm`; 409 `SERIES_NOTHING_FREE`:
  Liste aus `occurrences` übernehmen (Cache der Vorschau), „Buchen hat nicht geklappt: Kein Termin
  der Serie ist mehr frei.“ (auch sichtbar als `Notice`), Fokus auf die Überschrift „Termine“;
  keine Antwort oder 5xx: „Ob die
  Serie angelegt ist, ist offen. Sieh unter „Meine Buchungen“ nach, bevor du es noch einmal
  versuchst.“ (kein automatisches Nachsehen wie bei `bookRoom`; Vorschlag).

### 6.4 Meine Buchungen

- `booking/SeriesBadge.tsx`: kleines Schild wie `SimulationBadge` (Rahmen `line-strong`, 13 px
  halbfett `ink-2`, Radius 4 px) mit Zeichen `Repeat` und „Serie“, daneben in `ink-2` „jede Woche,
  Termin 3 von 16“ bzw. „alle 2 Wochen, Termin 3 von 8“. In `MyBookingRow` als eigene Zeile in
  `MetaLine` (die ändert kein anderer Branch), in `CurrentBookingCard` unter Gebäude und Gehzeit.
- Jeder Termin einer automatisch stornierten Serie (`series.status = AUTO_CANCELLED`, in jedem
  Status des Termins) sagt in der Zeile der Serie zusätzlich „Serie storniert: zweimal kein
  Check-in“, als eigener Absatz unter der Zeile (sonst liest der Screenreader „… Termin 4 von 4
  Serie storniert …“ in einem Zug). Geändert in der Prüfung von INT-93 am 08.11. (vorher nur bei
  Termin `CANCELLED`): Die
  API sagt nicht, welcher Termin das Auto-Storno storniert hat und welchen die Person oder die
  Verwaltung vorher (ein vorher von Hand stornierter sähe gleich aus). Der Satz beschreibt deshalb
  die Serie, nicht den Grund für den einzelnen Termin. Eine Markierung je Termin im Backend wäre
  möglich, falls das Team sie will (TASKS.md INT-93).
- Hinweis auf das Auto-Storno (Linear INT-94): im Reiter „Kommend“ über der Liste, sobald eine
  kommende Buchung zu einer Serie gehört, `Notice`: „Bei Serien gilt: Checkst du an zwei Terminen
  hintereinander nicht ein, storniert die App die übrigen Termine, damit der Raum für andere frei
  wird.“ Den Kommentar dazu in der Funktion, nicht im Kopf von `MyBookingsPage` (den ändert
  INT-41). „hintereinander“ hat dort einen weichen Trennstrich (U+00AD) an der Fuge
  „hinter-einander“: Bei 320 px und 200 % Schrift passt das Wort im Hinweis nicht in eine Zeile
  und brach sonst mitten im Wort um („hinterein|ander“, nach dem Merge mit INT-46
  „hintereinande|r“; gemessen nach dem Probe-Merge 4, Seiten- und Browser-Schrift). Im Dialog und
  im Ergebnis passt es (dort kein Trennstrich).
- Stornieren eines Serientermins: `BookingActionDialog` mit Wahl (`Radio` in `fieldset`, `legend`
  „Was stornierst du?“), Titel „Termin stornieren?“, Beschreibung wie bisher
  (`bookingSummary`) und „Der Termin gehört zu einer Serie.“ (in der Prüfung von INT-94 am 08.11.
  statt „Er gehört …“, das sich wie der Raum las):
  - **Nur diesen Termin** (vorgewählt), Hinweis „Die anderen Termine der Serie bleiben.“ →
    `DELETE /bookings/{id}`;
  - **Diesen und alle folgenden**, Hinweis „{k} Termine, der letzte am {Tag}.“ →
    `DELETE /booking-series/{seriesId}?from={start}`; k zählt die geladenen eigenen Buchungen
    derselben Serie, die aktiv sind und nicht vor diesem beginnen. Bei k = 1 gibt es die Wahl
    nicht (normaler Dialog).
  - Danach „Das lässt sich nicht rückgängig machen.“, Aktionen „Behalten“ / „Stornieren“
    (`danger`, `loadingLabel` „Wird storniert“). Der Fokus landet beim Öffnen auf der gewählten
    Wahl (erstes Bedienelement, harmlos), danach wie bisher zurück.
  - Erfolg: Toast „Termin storniert“ bzw. „{k} Termine storniert“ mit „I-0.12 Besprechung ab
    Di., 17. Nov.“; jede ID aus `cancelledBookingIds` per `patchCachedBooking` als `CANCELLED`,
    dann `refreshAfterBookingChange`. Leere Liste: Toast „Nichts mehr zu stornieren“ mit „Die
    Termine sind schon storniert, beendet oder freigegeben.“ 403/404 wie bisher.
- Admin-Liste „Alle Buchungen“ (INT-28): unverändert (Kriterien nennen sie nicht); `seriesId` kommt
  mit, Stornieren dort bleibt ein Termin. Admins sehen eigene Serien unter „Meine Buchungen“ wie
  alle.

### 6.5 Doku und Tests

- `docs/design/README.md`: Zeilen für `SeriesBadge`, `SeriesPreview`, `SeriesDone`, Ergänzung bei
  `BookingSheet` und `BookingActionDialog`, „Wo liegt was“.
- Manual, **kurz** (das Manual liegt auf dem gemergten Stand über 20 Seiten): in
  `docs/manual/nutzer.md` ein Abschnitt nach „Wenn die Zeit schon gebucht ist“, höchstens dieser
  Umfang, ohne Bild:

  > **Jede Woche denselben Raum (Serie)**
  >
  > Mitarbeitende und Admins buchen einen Raum jede Woche oder alle 2 Wochen zur selben Zeit,
  > höchstens 16 Wochen lang. Wähle im Fenster **Raum buchen** unter **Wiederholen** **Jede Woche**
  > oder **Alle 2 Wochen** und unter **Bis** den letzten Tag. Darunter steht jeder Termin mit
  > **Frei**, **Belegt** oder **Nicht möglich** und dem Grund. **… Termine buchen** bucht die freien.
  > Unter **Meine Buchungen** tragen die Termine das Schild **Serie**; beim Stornieren wählst du
  > **Nur diesen Termin** oder **Diesen und alle folgenden**. Checkst du zweimal hintereinander nicht
  > ein, storniert die App die übrigen Termine.

  In `docs/manual/studierende.md` unter „Was du nicht siehst“ ein Satz: „Serienbuchungen (jede
  Woche derselbe Raum) gibt es nur für Mitarbeitende.“

- Vitest: `api/series.test.ts`, `booking/series.test.ts`, `BookingSheet.test.tsx` (Student ohne
  „Wiederholen“, Liste mit Zeichen und Wort, Live-Sätze, Senden, 400 an „Bis“, 409, Ergebnis),
  `MyBookingsPage.test.tsx` (Schild, Hinweis, Dialog mit Wahl, beide Aufrufe), Drift-Test
  `booking/series.backend.test.mjs` (Abschnitt 7).
- Playwright `e2e/series.spec.ts` mit axe: (1) Lena bucht vier Wochen, ein Termin belegt (vorher
  per `POST /__fake/bookings` für eine andere Person): Liste mit 3 × Frei, 1 × Belegt samt
  Vorschlag, nur mit der Tastatur bis „3 Termine buchen“, Ergebnis und Live-Satz, „Meine
  Buchungen“ mit Schild und „Termin 1 von 4“; (2) Sara (Student) sieht „Wiederholen“ nicht; (3)
  „Diesen und alle folgenden“ storniert 2 Termine; (4) Liste bei 320 px und 200 % Schrift ohne
  seitliches Scrollen; axe bei offenem Dialog, Liste, Ergebnis und Stornodialog. Uhr wie
  `e2e/support/clock.ts` auf einen Werktag.

## 7. Plan Ersatz-Backends

Beide bilden 2. und 3. genau nach (Reihenfolge der Prüfungen, Texte, Status, Felder). Was es im
Ersatz nicht gibt: den Freigabe-Job im Takt, also auch kein Auto-Storno (wie bisher nur die
Freigabe beim Buchen), und Push.

- **`frontend/e2e/fake-api/series.cjs`** (`dev:fake`, E2E), Form wie `alternatives.cjs`:
  `createSeries(ctx)` liefert `{ routes, withBody, seriesRef(booking), bookingSeriesId(booking) }`.
  `ctx` aus `createFakeApi`: `db`, `now`, `iso`, `Problem`, `invalidField`, `ok`, `created`, `RULES`
  (dort `seriesMaxWeeks: 16` ergänzen), `roomById`, `buildingOf`, `hoursFor`, `isActiveRoom`,
  `isStudent`, `simulatedLocation`, `locationHeader`, `newDoorPin`, `bookingConflict`,
  `selectAlternatives` aus `alternatives.cjs` (`BOOKING_TITLES` in `server.cjs` bekommt
  `SERIES_NOTHING_FREE: 'Kein Termin frei'`). Serien liegen in `db().series` (beim ersten Zugriff
  angelegt, `reset` verwirft sie mit `db`), IDs aus `db().nextId` (`series` neu), Termine als
  normale Einträge in `db().bookings` mit `seriesId`. Routen: `POST /api/v1/booking-series/preview`,
  `POST /api/v1/booking-series`, `GET` und `DELETE /api/v1/booking-series/{id}`; beide `POST` in
  `withBody`.
- **Einhängen in `server.cjs`**, so wenig wie möglich und neben den Zeilen von INT-25: `require` nach
  `booking-rules.cjs`, `createSeries({…})` direkt nach `createAlternatives({…})`, `...series.routes`
  nach `...alternatives.routes`, `...series.withBody` nach `...alternatives.withBody`; in
  `bookingResponse`, `myBookingResponse` und `adminBookingResponse` je ein Spread
  (`...series.bookingSeriesId(booking)` bzw. `...series.seriesRef(booking)`, leer ohne Serie);
  Einzelbuchungen brauchen kein Feld `seriesId` (fehlt = keine Serie). `fakeServerModules.test.mjs`
  (INT-41) prüft nach dem Merge, dass `...series.withBody` dasteht.
- Die Meldung zum Vorlauf baut heute `checkLeadTime` in `server.cjs`; Vorschlag: als
  `leadMessage(…)` nach `booking-rules.cjs` ziehen, damit `series.cjs` dieselbe nutzt
  (`rules.backend.test.mjs` prüft die Texte weiter).
- **`frontend/src/test/fakeSeriesApi.ts`** (Vitest), Form wie `fakeCalendarApi.ts` aus INT-41:
  `createFakeSeriesApi({ bookingApi })` mit `handle` für `/booking-series…`, arbeitet auf
  `bookingApi.bookings` (`FakeBooking` bekommt `seriesId?: number`), nutzt die Regelfunktionen aus
  `fakeApi.ts` (dafür nur `export` davor: `timesViolation`, `leadMinutes`, `openingViolation`,
  `maxConcurrent`, `leadTimeMessage`, `selectAlternatives`) und die belegten Blöcke aus
  `timelineBookings` wie `create`. In `fakeApi.ts`: `myBooking`/`bookingResponse`/`adminBooking`
  um `series` bzw. `seriesId`; `installFakeApi` bekommt `series?: FakeHandler` und den
  Standard-Ersatz. Einhängen **vor** dem 404 am Ende von `installFakeApi` (hinter
  Gebäuden/Tags/Räumen), nicht neben `calendar` (INT-41) oder `notifications` (INT-34).
- Beide exportieren die reine Auswertung (`evaluateSeries(input, rules)` mit der Form der Fälle:
  `now`, `location`, `request`, `room`, `busy`, `own`): **`frontend/src/booking/series.backend.test.mjs`**
  lässt beide auf `backend/src/test/resources/booking/series-cases.json` los (wie
  `alternatives.backend.test.mjs`) und prüft, dass `RULES.seriesMaxWeeks` in `server.cjs` und
  `BOOKING_RULES` 16 sind.
- Seit der Prüfung von INT-93 (08.11.) hat die Datei 18 Fälle: neu „Form: Ende nicht auf einer
  vollen Minute …“ (`end` „Ende muss auf einer vollen Minute liegen.“, 2.3 Schritt 3). Beide
  Ersatz-Backends brauchen die Regel direkt nach der Form des ersten Termins (vor „in der
  Vergangenheit“), sonst wird der Drift-Test von INT-94 nach dem Merge an diesem Fall rot. Der Dialog
  schickt nur Viertelstunden und ist nicht betroffen.

## 8. Merge-Hinweise

1. Reihenfolge laut Plan: #41 INT-97, #42 INT-36, #43 INT-38, #44 INT-34, #45 INT-40, INT-41, INT-29,
   INT-25, INT-14, INT-91, INT-46, danach INT-93 und INT-94 (enthält INT-93). **V9 erst nach V7
   (INT-41) und V8 (INT-14)**: Flyway läuft ohne `outOfOrder`; käme V9 vor V8 auf eine Datenbank,
   bräche V8 beim nächsten Start ab.
2. ADR-018 (INT-41) und ADR-019 (INT-14) stehen auf deren Branches; die Zeile von ADR-020 in
   `docs/adr/README.md` gibt beim Merge einen kleinen Konflikt (alle drei hängen an ADR-017 an):
   Reihenfolge 018, 019, 020. Im Probe-Merge (Punkt 12) der einzige Textkonflikt von INT-93 (in
   der Kette aller Branches dazu `CLAUDE.md`, Punkt 13). Danach den Absatz „ADR-020
   (Serienbuchungen, INT-93/INT-94) ist ein Entwurf …“ unter der Tabelle kürzen: Die Sätze ab „Die
   Nummern 018 und 019 sind schon vergeben, aber auf anderen Branches“ bis „… kommt dann unter
   ihre.“ stimmen nach dem Merge nicht mehr und fallen weg, der erste Satz bleibt. Git meldet dort
   keinen Konflikt, der Absatz kommt unverändert mit.
3. Nach INT-14: `@WebMvcTest(BookingSeriesController.class)` braucht `AccountTokenValidator` im
   `@Import` und `@MockitoBean AccountLookup` wie `BookingControllerLocationTest` dort. Das gilt
   für `BookingSeriesControllerTest` und `BookingSeriesApiDocsTest`; ohne beides scheitern im
   Probe-Merge alle 12 bzw. 7 Tests am Kontext („No qualifying bean of type
   'AccountTokenValidator'“), mit beidem sind sie grün.
4. Nach #44 (INT-34): `SERIES_CANCELLED` in `NotificationKind` von `api/notifications.ts` und in
   der Liste `KINDS` des Ersatz-Backends `e2e/fake-api/push.cjs` (sonst lehnt die Steuerung
   `POST /__fake/notifications` die Art mit 400 ab); im Kommentar oben in `push.cjs` steht, welche
   Arten der Ersatz nicht selbst erzeugt, dort `SERIES_CANCELLED` dazuschreiben (er hat kein
   Auto-Storno). Sonst zählt niemand Arten auf (nachgesehen in bc566e2 und 18bad9b):
   `fakeNotificationApi.ts` nicht, und die Glocke zeigt Titel und Text vom Server. Ein Test, der
   `NotificationKind.java` mit der Union in `api/notifications.ts` und mit `KINDS` vergleicht (wie
   `series.backend.test.mjs` die Fälle), geht erst auf `main` nach dem Merge, weil es beide Dateien
   auf INT-93 und INT-94 nicht gibt (Vorschlag, nicht umgesetzt).
5. INT-41: Der Kalenderexport zeigt jeden Termin als eigene Buchung (kein `RRULE`), stornierte
   Termine wie andere stornierte. Nichts zu ändern.
6. INT-36: Der Toast „PIN … an Tür-System übergeben“ hängt an `BookingDone`; nach einer Serie
   kommt er nicht (Vorschlag: die PINs stehen je Termin unter „Meine Buchungen“).
7. Ersatz-Backends: `server.cjs` und `fakeApi.ts` ändern fast alle offenen Branches; mit
   `git merge-tree --write-tree` gegen jeden Branch der Liste prüfen, Konflikte dort sind an den
   Stellen aus Abschnitt 7 zu erwarten.
8. Konto deaktivieren (INT-14) bei einer Serie, nachgestellt im Probe-Merge (Punkt 12) gegen eine
   eigene PostgreSQL 17 mit einer Serie von Lena über vier Dienstage, Termin 2 vorher belegt (drei
   Termine gebucht). `POST /admin/users/{id}/deactivate` storniert die drei Termine einzeln
   (`cancelAllActiveOf`, `cancelledBy` ist der Admin) und schreibt drei Hinweise `CANCELLED`
   „Buchung storniert“, etwa „Die Verwaltung hat deine Buchung I-0.12 Besprechung am Dienstag, 17.
   November, 10:00–11:00 storniert.“ (Link `/buchungen?ansicht=vergangen`), keinen
   `SERIES_CANCELLED`. Die Serie bleibt `ACTIVE` ohne `ended_at`, und zwar auf Dauer (siehe
   unten), obwohl kein Termin mehr aktiv ist. Ob sie beim Deaktivieren `CANCELLED` werden soll
   (mit `ended_at`, und ob dann ein Hinweis `SERIES_CANCELLED` statt der vielen kommt), entscheidet
   das Team (CLAUDE.md „Offene Fragen“ (6)). Was API und Oberfläche danach zeigen:
   - `GET /booking-series/{id}` geht nur noch für die Verwaltung (die Person bekommt mit dem alten
     Token 401, der Login gibt 401): `status` `ACTIVE`, kein `endedAt`, `remaining` 0, die drei
     gebuchten Termine `CANCELLED`, der übersprungene mit `bookingId` und `status` `null`,
     `userId` und `userName` weiter gesetzt.
   - `DELETE /booking-series/{id}` der Verwaltung: 200 mit `cancelledBookingIds: []`, die Serie
     bleibt `ACTIVE`, kein weiterer Hinweis. Der Freigabe-Job danach: `seriesCancelled` 0, die
     Serie bleibt `ACTIVE` (kein künftiger Termin mehr).
   - Nach `POST /admin/users/{id}/activate` und neuem Login: `GET /bookings/me` liefert die drei
     Termine `CANCELLED` mit `series` (`status` `ACTIVE`, `number` 1, 3 und 4, `count` 4);
     `GET /booking-series/{id}` wie oben; `DELETE` der Person ebenfalls 200 mit leerer Liste,
     die Serie bleibt `ACTIVE`.
   - „Meine Buchungen“ (Oberfläche von INT-94; dieselbe Lage im Vitest-Ersatz nachgestellt, nicht
     im Browser): die Termine stehen unter „Vergangen“ mit „Storniert“ und „Serie jede Woche,
     Termin k von n“, ohne „Serie storniert: zweimal kein Check-in“ (das steht nur bei
     `AUTO_CANCELLED`); „Kommend“ ist leer und zeigt den Hinweis auf das Auto-Storno nicht.
9. `SESSIONS.md` hat `merge=union`, und `TASKS.md` führt Git in der Kette aller Branches selbst
   zusammen (Punkt 13; nachgeprüft mit den End-Tips am 08.11. nach dem Probe-Merge 4). Von Hand
   zusammenführen muss man beim Merge von INT-93 nur `CLAUDE.md` („Offene Fragen“ hängen alle
   Branches unten an) und `docs/adr/README.md` (Punkt 2); die Konflikte von INT-94 stehen in
   TASKS.md bei INT-94 („Achtung (Merge, Gegenprüfung)“).
10. INT-94 nach der Prüfung von INT-93 (08.11.): `series.cjs` und `fakeSeriesApi.ts` brauchen die
    Regel „Ende muss auf einer vollen Minute liegen.“ (Abschnitt 7, Fall 18 in `series-cases.json`),
    und `SeriesLine` zeigt „Serie storniert: zweimal kein Check-in“ bei jedem Termin einer
    `AUTO_CANCELLED`-Serie, nicht nur bei `CANCELLED` (6.4). Sonst ändert die Prüfung am Vertrag
    nichts: Status, Felder und Texte der Antworten bleiben, nur die Fehler 400 bis 404 sind in
    Swagger jetzt als `SeriesProblem` beschrieben.
11. Nach INT-41 (kommt vor INT-93 auf `main`) kompiliert das Backend nicht mehr, obwohl
    `git merge-tree` keinen Konflikt meldet (es sieht nur Text): `CalendarControllerTest.java` von
    INT-41 ruft im Test `icsMappingsDoNotTakeOverTheJsonEndpoints` (um Zeile 208, auch nach allen
    Branches davor: `test-compile` meldet `CalendarControllerTest.java:[208,34]`; erst mit den
    Ergänzungen, die INT-14 in TASKS.md für diese Klasse nennt, nach INT-25
    `@MockitoBean BookingAlternativesService` und nach INT-14 `AccountTokenValidator` und
    `AccountLookup`, steht der Aufruf um Zeile 215 wie im Probe-Merge 3 und 4)
    `new MyBookingResponse(…)` mit 12 Argumenten auf, INT-93 hängt als 13. Komponente `series` an.
    Dort nach `new MyBookingResponse.Access(AccessType.DIGITAL, null, null)` noch `, null`
    anhängen. Gilt genauso für INT-94 (enthält INT-93).
12. Probe-Merge vom 08.11. (Abschluss von INT-93; `git clone --shared` im Scratch-Verzeichnis,
    nicht im Repo): INT-25 (dac3e78), darauf INT-41 (4000ee5) und INT-14 (18bad9b), dann INT-93.
    Beim Merge von INT-93 nur ein Textkonflikt, `docs/adr/README.md` (Punkt 2); `TASKS.md`,
    `CLAUDE.md` und `SESSIONS.md` ohne Konflikt (gegen die übrigen Branches der Liste nicht in
    diesem Probe-Merge). `./mvnw -o -q test-compile` scheitert nur an Punkt 11 und ist mit `, null`
    grün; danach ohne Punkt 3 die zwei Klassen dort rot, mit Punkt 3 alle Serien-Tests ohne
    Datenbank grün (69 Tests in 8 Klassen, mit `UserDeactivationCancelTest` von INT-14).
    `CalendarControllerTest` (14) ist grün mit `, null` und den Ergänzungen, die INT-14 in TASKS.md
    für diese Klasse nennt (die gehören nicht zu INT-93). Gegen eine eigene PostgreSQL 17 (nicht
    Testcontainers mit 16), je Klasse eine leere Datenbank: Flyway V1 bis V9 der Reihe nach, grün
    `BookingSeriesIntegrationTest` (17 und die Nachstellung von Punkt 8),
    `SeriesAutoCancelIntegrationTest` (8), `SchemaIntegrationTest` (16), `UserAdminIntegrationTest`
    (11, INT-14) und `NotificationIntegrationTest` (18). Die Merges von INT-41 und INT-14 auf
    INT-25 haben eigene Konflikte (am 08.11. in Runde 8 mit `git merge-tree --write-tree`
    nachgezählt): INT-41 nur `server.cjs`; INT-14 danach README, `BookingControllerLocationTest`,
    `docs/adr/README.md` (die Zeilen von ADR-018 und ADR-019, beide unter ADR-017: beide behalten,
    018 vor 019), `docs/design/README.md`, `docs/manual/README.md`, `server.cjs` und
    `useDebouncedValue.ts`; in der Probe nur grob zusammengeführt, das Frontend dort nicht geprüft.
13. Kette aller Branches der Liste (08.11., Runde 8, im Scratch mit `git merge-tree --write-tree`
    und `git commit-tree`, nicht gebaut): Ausgangspunkt ist der Probe-Merge 3 eines anderen Laufs
    bis INT-46 (1ec23a5, mit dessen Integrationsfixes), darauf die neueren Stände von INT-36
    (4e32d5e, Konflikt nur in `SESSIONS.md`) und INT-46 (88128c7, `BookingForm.tsx` so aufgelöst,
    wie es dessen TASKS.md beschreibt), dann INT-93 (2804175, Baum wie der Abschluss davor):
    Konflikte nur in `docs/adr/README.md` (Punkt 2) und `CLAUDE.md` („Offene Fragen“: INT-91 und
    INT-93 hängen beide unten an, beide behalten, Punkt 9); `SESSIONS.md` hat `merge=union`.
    `test-compile` braucht dort nur Punkt 11 (im Probe-Merge 3 an `CalendarControllerTest.java:215`,
    in der Kette mit den End-Tips an `[208,34]`, siehe dort); Punkt 3 braucht erst der Testlauf
    (ohne ihn scheitern alle 19 Tests der zwei Klassen am Spring-Kontext, 12 und 7). Im Probe-Merge 3
    (Baum mit INT-93 6e2258a, Code bis auf eine Javadoc gleich) liefen
    laut dessen Protokoll alle 27 Klassen mit Datenbank gegen eine eigene PostgreSQL 17 (nicht
    Testcontainers mit 16), Flyway V1 bis V9 der Reihe nach; `BookingSeriesIntegrationTest` 17,
    `SeriesAutoCancelIntegrationTest` 8 und `SchemaIntegrationTest` 16 grün, rot nur ein Test in
    `DoorSimulatorIntegrationTest` (INT-36, nicht von hier). Mit den End-Tips der Liste (08.11.,
    Gegenprüfung und Probe-Merge 4, INT-14 6b8056a, INT-46 2359095, INT-93 7c89341, vorher 339ab07,
    Baum gleich) dieselben zwei Konflikte; dort sind die Punkte 2, 3, 4 und 11 nötig und reichen
    (laut Protokoll des Probe-Merge 4, eines anderen Laufs: `test-compile` rot → grün, 19 Fehler →
    grün, gegen PostgreSQL 17 `BookingSeriesIntegrationTest` 17 und
    `SeriesAutoCancelIntegrationTest` 8 grün, V1 bis V9 auf 27 frischen Datenbanken).
14. INT-94 in derselben Kette (08.11., Gegenprüfung von INT-94, nach INT-93 7c89341, vorher
    339ab07): drei Textkonflikte, bei INT-93 keiner davon. `README.md`, Absatz „Was er kann“ zum
    Ersatz-Backend: die Fassung von `main` nehmen (Türsystem-Simulator und Geräte seit
    INT-36/INT-38, Statistik seit INT-40) und den Satz zu den Serien nach „… Anlegen und Vorschläge
    nutzen dieselben)“ einsetzen; „Den Türsystem-Simulator hat er nicht“ fällt weg.
    `docs/design/README.md`: alle fünf Stand-Absätze von INT-14 (07.11., 07.11. abends, 08.11.
    Abschluss, 08.11. morgens, 08.11. vormittags; so steht es in INT-14 6b8056a, korrigiert nach dem
    Probe-Merge 4, vorher stand hier „die drei“) in deren Reihenfolge vor dem von INT-94 (08.11.).
    `BookingSheet.tsx` mit INT-46: `wrap` mit Kommentar von dort und `to` von hier behalten; `wrap`
    an „{n} Termine buchen“ braucht es nicht (im Probe-Merge 4 bricht die Schaltfläche bei 320 px
    und 200 % sauber um). Das Manual hat im zusammengeführten Stand 22 Seiten, ohne den Abschnitt
    zu Serien 21 (CLAUDE.md „Offene Fragen“, INT-93/INT-94, Frage 10; mit den End-Tips
    nachgemessen). Nach INT-46 kann dessen Liste der Wörter mit weichem Trennstrich in
    `docs/design/README.md` („Große Schrift am Handy“) auch „hinter-einander“ im Hinweis zu Serien
    nennen (6.4). Einzelheiten in TASKS.md bei INT-94, „Achtung (Merge, Gegenprüfung)“ und
    „Achtung (Merge, nach dem Probe-Merge 4)“.
